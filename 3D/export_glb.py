"""
Export tama.blend -> static/tama.glb with materials three.js can use.

Blender's glTF exporter only understands the Principled BSDF. This model uses
Metallic / Toon / Diffuse / Glass BSDFs and the pcb3d importer's custom nodes
(Mat4cad, Solder, PCB shader), which all export as an empty default material
(white, fully metallic -> renders black in three.js).

This script converts every material to a plain Principled BSDF with the same
colour / roughness / metalness, bakes the PCB layer textures (copper, mask,
silkscreen, paste) into one base-colour + metal/roughness texture, and exports.
The .blend file itself is NOT modified (nothing is saved).

Usually run through `npm run export:model` (3D/export.mjs), which also regenerates
src/routes/Tama.svelte. On its own (needs the pcb3d importer add-on, so use the
Blender that has it):
    ~/Applications/blender-5.1.2-linux-x64/blender -b 3D/tama.blend --python 3D/export_glb.py
"""

import os
import sys

import bpy
import numpy as np

# Output path: the argument after "--" if there is one (3D/export.mjs passes it).
OUT = (sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv
       else os.path.join(os.path.dirname(bpy.data.filepath), "..", "static", "tama.glb"))
PCB_TEX_SCALE = 0.5  # PCB texture resolution relative to the source layer images
MERGED_ANIMATION = "intro"  # clip name for all keyframed objects (see merge_loose_actions)
# The scene the page shows. The .blend has others (e.g. "Loading"), and it opens
# on whichever was active when saved: only this one is exported.
EXPORT_SCENE = "Scene"


# --- Helpers ---------------------------------------------------------------
def inp(node, name, default=None):
    s = node.inputs.get(name)
    if s is None or not hasattr(s, "default_value"):
        return default
    v = s.default_value
    return tuple(v) if hasattr(v, "__len__") else v


def surface_node(mat):
    out = next((n for n in mat.node_tree.nodes
                if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
    out = out or next((n for n in mat.node_tree.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if out is None or not out.inputs["Surface"].is_linked:
        return out, None
    return out, out.inputs["Surface"].links[0].from_node


def inner_principled(node):
    """Metallic/Roughness of the Principled BSDF inside a custom group node."""
    tree = getattr(node, "node_tree", None)
    p = tree and next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if p is None:
        return None, None
    return p.inputs["Metallic"].default_value, p.inputs["Roughness"].default_value


def to_principled(mat, color, roughness, metallic, emission=None):
    nt = mat.node_tree
    out, _ = surface_node(mat)
    if out is None:
        out = nt.nodes.new("ShaderNodeOutputMaterial")
    p = nt.nodes.new("ShaderNodeBsdfPrincipled")
    p.inputs["Base Color"].default_value = color
    p.inputs["Roughness"].default_value = roughness
    p.inputs["Metallic"].default_value = metallic
    if emission:
        p.inputs["Emission Color"].default_value = emission
        p.inputs["Emission Strength"].default_value = 1.0
    for s in ("Surface", "Displacement"):
        for l in list(out.inputs[s].links):
            nt.links.remove(l)
    nt.links.new(p.outputs["BSDF"], out.inputs["Surface"])
    return p


def convert(mat):
    out, n = surface_node(mat)
    if n is None or n.type == "BSDF_PRINCIPLED":
        return "kept"
    t = n.bl_idname
    if t == "ShaderNodeBsdfMetallic":
        to_principled(mat, inp(n, "Base Color"), inp(n, "Roughness", 0.3), 1.0)
    elif t in ("ShaderNodeBsdfDiffuse", "ShaderNodeBsdfToon"):
        to_principled(mat, inp(n, "Color"), 0.6, 0.0)
        if t == "ShaderNodeBsdfToon" and n.component == "DIFFUSE":
            # glTF has no toon shader: pass its settings along as "extras"
            # (three.js: material.userData.toon), for src/routes/toon.ts.
            mat["toon"] = {"size": inp(n, "Size"), "smooth": inp(n, "Smooth")}
    elif t == "ShaderNodeBsdfGlass":
        to_principled(mat, inp(n, "Color"), inp(n, "Roughness", 0.5), 0.0)
    elif t == "ShaderNodeBsdfMat4cad":
        metallic, rough = inner_principled(n)
        to_principled(mat, inp(n, "Color"), rough if rough is not None else 0.4,
                      metallic if metallic is not None else 0.0)
    elif t == "ShaderNodeBsdfSolder":
        to_principled(mat, inp(n, "Color"), inp(n, "Roughness", 0.25), 1.0)
    elif t == "ShaderNodePcbShader":
        convert_pcb(mat)
    else:
        # Unknown shader: fall back to the viewport display colour.
        to_principled(mat, tuple(mat.diffuse_color), mat.roughness, mat.metallic)
        return f"fallback ({t})"
    return t


# --- PCB --------------------------------------------------------------------
def linear_to_srgb(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def layer(nt, name):
    img = nt.nodes[name].image
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    return px[..., 0] > 0.5, px[..., 1] > 0.5, (w, h)  # front (R), back (G)


def convert_pcb(mat):
    nt = mat.node_tree
    nodes = nt.nodes

    base = inp(nodes["base_material"], "Color")[:3]
    mask_light = inp(nodes["solder_mask"], "Light Color")[:3]
    mask_dark = inp(nodes["solder_mask"], "Dark Color")[:3]
    copper = inp(nodes["exposed_copper"], "Color")[:3]
    copper_r = inp(nodes["exposed_copper"], "Roughness", 0.25)
    silk = inp(nodes["silkscreen"], "Color")[:3]
    silk_r = inp(nodes["silkscreen"], "Roughness", 0.4)
    solder = inp(nodes["solder"], "Color")[:3]
    solder_r = inp(nodes["solder"], "Roughness", 0.2)
    mask_r = inp(nodes["solder_mask"], "Roughness", 0.45)

    cu_f, cu_b, (w, h) = layer(nt, "cu")
    mk_f, mk_b, _ = layer(nt, "mask")
    sk_f, sk_b, _ = layer(nt, "silks")
    pa_f, pa_b, _ = layer(nt, "paste")

    def side(cu, mk, sk, pa):
        col = np.empty((h, w, 3), np.float32)
        rough = np.full((h, w), 0.4, np.float32)
        metal = np.zeros((h, w), np.float32)
        col[:] = base
        # Solder mask: lighter where it covers copper.
        dark_mask = np.array(mask_dark) * 0.5 + np.array(mask_light) * 0.5
        col[mk] = dark_mask
        col[mk & cu] = mask_light
        rough[mk] = mask_r
        exposed = cu & ~mk
        col[exposed] = copper
        rough[exposed] = copper_r
        metal[exposed] = 1.0
        pasted = exposed & pa
        col[pasted] = solder
        rough[pasted] = solder_r
        silk_px = sk & ~exposed
        col[silk_px] = silk
        rough[silk_px] = silk_r
        metal[silk_px] = 0.0
        return col, rough, metal

    # Front on the left half of an atlas, back on the right half.
    f = side(cu_f, mk_f, sk_f, pa_f)
    b = side(cu_b, mk_b, sk_b, pa_b)
    col = np.concatenate([f[0], b[0]], axis=1)
    rough = np.concatenate([f[1], b[1]], axis=1)
    metal = np.concatenate([f[2], b[2]], axis=1)
    H, W = col.shape[:2]

    def make_image(name, rgb, non_color):
        img = bpy.data.images.new(name, W, H, alpha=False)
        if non_color:
            img.colorspace_settings.name = "Non-Color"
        px = np.ones((H, W, 4), np.float32)
        px[..., :3] = rgb
        img.pixels.foreach_set(px.ravel())
        img.scale(int(W * PCB_TEX_SCALE), int(H * PCB_TEX_SCALE))
        img.pack()
        return img

    col_img = make_image("PCB_tama_color", linear_to_srgb(col), False)
    mr = np.stack([np.zeros_like(rough), rough, metal], axis=-1)  # glTF: G=rough, B=metal
    mr_img = make_image("PCB_tama_mr", mr, True)

    p = to_principled(mat, (1, 1, 1, 1), 0.4, 0.0)
    tc = nt.nodes.new("ShaderNodeTexImage")
    tc.image = col_img
    tm = nt.nodes.new("ShaderNodeTexImage")
    tm.image = mr_img
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tc.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(tm.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], p.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], p.inputs["Metallic"])

    # Squeeze the UVs into the atlas: bottom-facing faces -> right half.
    for obj in bpy.data.objects:
        if obj.type != "MESH" or not any(s.material == mat for s in obj.material_slots):
            continue
        me = obj.data
        uv = me.uv_layers.active.data
        for poly in me.polygons:
            back = poly.normal.z < -0.5
            for li in poly.loop_indices:
                u, v = uv[li].uv
                uv[li].uv = (u * 0.5 + (0.5 if back else 0.0), v)


# --- Animations --------------------------------------------------------------
def merge_loose_actions(name):
    """Combine every object's / shape key's active action into one glTF clip.

    Keyframing several objects in Blender gives each its own action
    ("TamaAction", "PCBAction", ...), which export as separate clips. Pushing
    them onto NLA tracks with the same name makes the exporter merge them into
    one clip called `name`. IDs that already use NLA tracks (the face moods:
    happy/neutral/sad/sleep/dollar) are left alone.
    """
    objects = bpy.data.scenes[EXPORT_SCENE].objects
    owners = list(objects)
    owners += [o.data.shape_keys for o in objects
               if o.type == "MESH" and o.data.shape_keys]
    merged = []
    for owner in owners:
        ad = owner.animation_data
        if not ad or not ad.action or len(ad.nla_tracks):
            continue
        action, slot = ad.action, ad.action_slot
        track = ad.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, int(action.frame_range[0]), action)
        if slot is not None:
            strip.action_slot = slot
        ad.action = None
        merged.append(f"{owner.name}:{action.name}")
    print(f"[tama] merged into '{name}': {merged}")


# --- Main -------------------------------------------------------------------
for m in bpy.data.materials:
    if m.use_nodes and m.node_tree and m.users:
        print(f"[tama] {m.name}: {convert(m)}")

merge_loose_actions(MERGED_ANIMATION)

scene = bpy.data.scenes[EXPORT_SCENE]
with bpy.context.temp_override(scene=scene, view_layer=scene.view_layers[0]):
    bpy.ops.export_scene.gltf(
        use_active_scene=True,  # just EXPORT_SCENE (made active above)
        filepath=os.path.abspath(OUT),
        export_format="GLB",
        export_draco_mesh_compression_enable=True,
        # Apply the subsurf/displace modifiers (solder joints, switches). This also
        # gives every object its own mesh, which keeps the node names three.js
        # generates (and Tama.svelte relies on) the same.
        export_apply=True,
        export_image_format="WEBP",
        export_animations=True,
        export_merge_animation="NLA_TRACK",  # one clip per NLA track name (see merge_loose_actions)
        # Point / spot / sun lights only: glTF has no area lights (those are skipped).
        # "COMPAT" = unitless strengths that look right in three.js without exposure
        # control; the default physical units (cd / lux) blow the model out to white.
        export_lights=True,
        export_import_convert_lighting_mode="COMPAT",
        # The scene camera: the page renders from its spot, with its lens.
        export_cameras=True,
        export_extras=True,  # custom properties: the toon settings (see convert)
    )
print(f"[tama] exported {os.path.abspath(OUT)}")
