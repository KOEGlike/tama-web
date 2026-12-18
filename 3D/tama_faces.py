"""
Tamagotchi faces -> Blender meshes + glTF animations (Blender 4.4+ / 5.x)

Builds the firmware's 16x16 face sprites as real meshes, so they export to glTF.
Each mood is one action (= one glTF animation) that shows its face and hides the
others by scaling them to 0:

    happy   neutral   sad   sleep   dollar

How to use:
  1. Open tama.blend -> Scripting workspace -> open this file -> Run Script (Alt+P).
  2. An empty "TamaFace" is created at the 3D cursor with the four face meshes
     under it. Move / rotate / scale / parent the EMPTY onto the OLED screen.
     (Don't transform the face meshes themselves: the animations key their scale.)
  3. Preview a mood in Blender: 3D View -> N sidebar -> "Tama" tab.
     To keep that panel after reopening the .blend, tick Text -> Register
     in the Text Editor and save.
  4. Export: File -> Export -> glTF 2.0 with the default animation settings
     (Animation mode "Actions", merge by action). The file gets the four
     animations, which you play with three.js / Threlte's AnimationMixer.
     The face picked in the Tama panel is the one shown when no animation plays.

Running the script again when "TamaFace" already exists only ADDS the faces in
FACES that are missing (keeping the empty's placement and everything else), and
gives existing faces the material FACE_MATERIALS asks for.
To rebuild from scratch, delete the "TamaFace" empty first.
"""

import bpy

# --- Settings ---------------------------------------------------------------
ROOT_NAME = "TamaFace"
SIZE = 1.0          # width/height of the whole 16x16 sprite in Blender units
FACING = "FRONT"    # "FRONT": upright, faces -Y (front view); "TOP": flat, faces +Z
COLOR = (1.0, 1.0, 1.0, 1.0)   # pixel colour (white like SSD1306_WHITE). Blue OLED: (0.6, 0.9, 1.0, 1.0)
EMISSION = 1.0      # glow strength, so the pixels look lit like a real OLED
# Faces with their own colour: mood -> (material name, linear RGBA). The others
# share "TamaFaceOLED" in COLOR. A material is only set up when it is created:
# to change a colour afterwards, edit the material in Blender.
FACE_MATERIALS = {
    "dollar": ("TamaFaceGold", (1.0, 0.54, 0.01, 1.0)),  # golden yellow, #FFC21A in sRGB
}
MARK = "tama_face"  # custom property marking data this script made

# --- Sprites (copied from the firmware) -------------------------------------
# Each row is 16 bits: first byte = left 8 pixels, MSB = leftmost pixel.
FACES = {
    "happy": [
        (0b00000000, 0b00000000),
        (0b00011111, 0b11111000),
        (0b00100000, 0b00000100),
        (0b01000000, 0b00000010),
        (0b01001100, 0b00110010),
        (0b01001100, 0b00110010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000100, 0b00100010),
        (0b01000011, 0b11000010),
        (0b01000000, 0b00000010),
        (0b00100000, 0b00000100),
        (0b00011111, 0b11111000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
    ],
    "neutral": [
        (0b00000000, 0b00000000),
        (0b00011111, 0b11111000),
        (0b00100000, 0b00000100),
        (0b01000000, 0b00000010),
        (0b01001100, 0b00110010),
        (0b01001100, 0b00110010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000111, 0b11100010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b00100000, 0b00000100),
        (0b00011111, 0b11111000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
    ],
    "sad": [
        (0b00000000, 0b00000000),
        (0b00011111, 0b11111000),
        (0b00100000, 0b00000100),
        (0b01000000, 0b00000010),
        (0b01001100, 0b00110010),
        (0b01001100, 0b00110010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000011, 0b11000010),
        (0b01000100, 0b00100010),
        (0b00100000, 0b00000100),
        (0b00011111, 0b11111000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
    ],
    "sleep": [
        (0b00000000, 0b00000000),
        (0b00011111, 0b11111000),
        (0b00100000, 0b00000100),
        (0b01000000, 0b00000010),
        (0b01001111, 0b01110010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b01000011, 0b11000010),
        (0b01000000, 0b00000010),
        (0b01000000, 0b00000010),
        (0b00100000, 0b00000100),
        (0b00011111, 0b11111000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
    ],
    "dollar": [
        (0b00000000, 0b00000000),
        (0b00000001, 0b10000000),
        (0b00000111, 0b11100000),
        (0b00001101, 0b10110000),
        (0b00001101, 0b10000000),
        (0b00001101, 0b10000000),
        (0b00000111, 0b11100000),
        (0b00000001, 0b10110000),
        (0b00000001, 0b10110000),
        (0b00001101, 0b10110000),
        (0b00000111, 0b11100000),
        (0b00000001, 0b10000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
        (0b00000000, 0b00000000),
    ],
}


def sprite_runs(rows):
    """Yield (x, y, length) for each horizontal run of lit pixels (y=0 is the top row)."""
    for y, (hi, lo) in enumerate(rows):
        bits = (hi << 8) | lo
        x = 0
        while x < 16:
            if bits & (1 << (15 - x)):
                start = x
                while x < 16 and bits & (1 << (15 - x)):
                    x += 1
                yield start, y, x - start
            else:
                x += 1


def to_3d(u, v):
    if FACING == "TOP":
        return (u, v, 0.0)
    return (u, 0.0, v)  # FRONT: X right, Z up, visible from front view (-Y)


def face_mesh(name, rows):
    """One quad per horizontal pixel run, centred on the origin."""
    px = SIZE / 16.0
    verts, quads = [], []
    for x, y, w in sprite_runs(rows):
        left, right = (x - 8) * px, (x + w - 8) * px
        top, bottom = (8 - y) * px, (8 - y - 1) * px
        i = len(verts)
        # Counter-clockwise as seen from the front, so the normal faces the viewer.
        verts += [to_3d(left, bottom), to_3d(right, bottom), to_3d(right, top), to_3d(left, top)]
        quads.append((i, i + 1, i + 2, i + 3))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], quads)
    mesh.update()
    mesh[MARK] = True
    return mesh


def make_material(name="TamaFaceOLED", color=COLOR, base=None):
    """`base`: base colour, default `color`. Black makes the pixels ignore the
    lights, so only the glow shows and the colour stays exact."""
    base = color if base is None else base
    mat = bpy.data.materials.new(name)
    mat[MARK] = True
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = base
    bsdf.inputs["Emission Color"].default_value = color
    bsdf.inputs["Emission Strength"].default_value = EMISSION
    bsdf.inputs["Roughness"].default_value = 1.0
    mat.diffuse_color = color  # viewport solid-mode colour
    return mat


def face_material(mood):
    """The mood's material (see FACE_MATERIALS), created if it doesn't exist yet."""
    if mood not in FACE_MATERIALS:
        return bpy.data.materials.get("TamaFaceOLED") or make_material()
    name, color = FACE_MATERIALS[mood]
    # Black base: the lights would add to a coloured base and shift its hue.
    return bpy.data.materials.get(name) or make_material(name, color, base=(0, 0, 0, 1))


def cleanup():
    """Remove everything a previous run made (and the old Grease Pencil version)."""
    old = bpy.data.objects.get(ROOT_NAME)
    if old is not None:
        for child in list(old.children):
            bpy.data.objects.remove(child, do_unlink=True)
        old_data = old.data
        bpy.data.objects.remove(old, do_unlink=True)
        if old_data is not None and old_data.users == 0 and isinstance(old_data, bpy.types.GreasePencil):
            bpy.data.grease_pencils.remove(old_data)
    for coll in (bpy.data.actions, bpy.data.meshes, bpy.data.materials):
        for block in list(coll):
            if block.get(MARK):
                coll.remove(block)
    gp_mat = bpy.data.materials.get("TamaFacePixel")  # from tama_faces_gp.py
    if gp_mat is not None and gp_mat.users == 0:
        bpy.data.materials.remove(gp_mat)


def key_face(action, obj, value):
    """Give `obj` a slot in the mood `action` that keys its scale to `value`,
    and an NLA track named after the mood that plays it."""
    strip = action.layers[0].strips[0]
    slot = action.slots.new(id_type="OBJECT", name=obj.name)
    bag = strip.channelbag(slot, ensure=True)
    for axis in range(3):
        fc = bag.fcurves.new("scale", index=axis)
        for frame in (1, 2):
            key = fc.keyframe_points.insert(frame, value)
            key.interpolation = "CONSTANT"

    anim = obj.animation_data or obj.animation_data_create()
    track = anim.nla_tracks.new()
    track.name = action.name
    nla_strip = track.strips.new(action.name, 1, action)
    nla_strip.action_slot = slot


def add_missing():
    """Add the moods in FACES that the existing TamaFace doesn't have yet,
    without touching the rest (the empty's placement, its intro keys, ...)."""
    root = bpy.data.objects[ROOT_NAME]
    old_objs = {o.name[len("Face_"):]: o for o in root.children if o.name.startswith("Face_")}
    for mood, obj in old_objs.items():
        mat = face_material(mood)
        if obj.data.materials[0] != mat:
            obj.data.materials[0] = mat
            print(f"Face_{mood} now uses {mat.name}")
    new_moods = [m for m in FACES if m not in old_objs]
    if not new_moods:
        print("No new faces to add")
        return
    sibling = next(iter(old_objs.values()))

    new_objs = {}
    for mood in new_moods:
        mesh = face_mesh(f"Face_{mood}", FACES[mood])
        mesh.materials.append(face_material(mood))
        obj = bpy.data.objects.new(f"Face_{mood}", mesh)
        obj.parent = root
        obj.matrix_parent_inverse = sibling.matrix_parent_inverse.copy()
        obj.scale = (0.0, 0.0, 0.0)
        for coll in sibling.users_collection:
            coll.objects.link(obj)
        new_objs[mood] = obj

    # Hide the new faces in the existing moods.
    for mood in old_objs:
        action = bpy.data.actions[mood]
        for obj in new_objs.values():
            key_face(action, obj, 0.0)

    # One new action per new mood, for every face.
    all_objs = {**old_objs, **new_objs}
    for mood in new_moods:
        action = bpy.data.actions.new(mood)
        action[MARK] = True
        action.use_fake_user = True
        action.layers.new("Layer").strips.new(type="KEYFRAME")
        for face_mood, obj in all_objs.items():
            key_face(action, obj, 1.0 if face_mood == mood else 0.0)

    # Keep the preview (the active action) the same for the new faces.
    preview = sibling.animation_data.action if sibling.animation_data else None
    if preview is not None:
        for obj in new_objs.values():
            obj.animation_data.action = preview
            obj.animation_data.action_slot = next(
                s for s in preview.slots if s.name_display == obj.name)
    print("Added faces: " + ", ".join(new_moods))


def build():
    cleanup()
    scene = bpy.context.scene
    mood_names = list(FACES.keys())

    root = bpy.data.objects.new(ROOT_NAME, None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = SIZE * 0.25
    root.location = scene.cursor.location
    scene.collection.objects.link(root)

    face_objs = {}
    for mood in mood_names:
        mesh = face_mesh(f"Face_{mood}", FACES[mood])
        mesh.materials.append(face_material(mood))
        obj = bpy.data.objects.new(f"Face_{mood}", mesh)
        obj.parent = root
        # Static state (no animation playing): only "happy" is visible.
        obj.scale = (1.0, 1.0, 1.0) if mood == "happy" else (0.0, 0.0, 0.0)
        scene.collection.objects.link(obj)
        face_objs[mood] = obj

    # One action per mood. Each has a slot for every face mesh and keys its scale:
    # 1 for the face of that mood, 0 for the others. Constant interpolation, so
    # the switch is instant, like the OLED.
    # Reverse order so "happy" ends up as the top NLA track.
    for mood in reversed(mood_names):
        action = bpy.data.actions.new(mood)
        action[MARK] = True
        action.use_fake_user = True
        action.layers.new("Layer").strips.new(type="KEYFRAME")

        for face_mood, obj in face_objs.items():
            key_face(action, obj, 1.0 if face_mood == mood else 0.0)

    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    root.select_set(True)
    bpy.context.view_layer.objects.active = root
    print(f"Created '{ROOT_NAME}' with animations: " + ", ".join(mood_names))


# --- Preview switcher: 3D View sidebar (N) -> "Tama" tab ---------------------
# Sets each face mesh's active action to the chosen mood. The active action sits
# on top of the NLA tracks, so this only changes what Blender shows; the export
# still gets all four animations.

def apply_preview(mood):
    root = bpy.data.objects.get(ROOT_NAME)
    action = bpy.data.actions.get(mood)
    if root is None or action is None:
        return
    for obj in root.children:
        anim = obj.animation_data or obj.animation_data_create()
        anim.action = action
        anim.action_slot = next(s for s in action.slots if s.name_display == obj.name)


def _on_preview_change(self, context):
    apply_preview(self.tama_face)


class TAMA_PT_faces(bpy.types.Panel):
    bl_label = "Tama Face"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Tama"

    def draw(self, context):
        self.layout.prop(context.scene, "tama_face", expand=True)


def register():
    if hasattr(bpy.types, "TAMA_PT_faces"):
        bpy.utils.unregister_class(bpy.types.TAMA_PT_faces)
    bpy.utils.register_class(TAMA_PT_faces)
    bpy.types.Scene.tama_face = bpy.props.EnumProperty(
        name="Face",
        items=[(m, m.capitalize(), "") for m in FACES],
        update=_on_preview_change,
    )


register()  # also runs on file load if the text block's "Register" option is on

if __name__ == "__main__":  # Run Script: build the faces, or add the missing ones
    if bpy.data.objects.get(ROOT_NAME) is None:
        build()
        bpy.context.scene.tama_face = "happy"
        apply_preview("happy")
    else:
        add_missing()
