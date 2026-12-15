import { MeshStandardMaterial, type Material } from "three";

/** The narrowest the edge between lit and dark gets, in radians, even if
 *  Smooth is 0 in Blender. A flat face is at one single angle to the light, so
 *  with a hard edge all of it flips between lit and dark at once, which
 *  flickers when the model moves a little. Lower = crisper, higher = calmer. */
const MIN_FADE = 0.1;

/**
 * Blender's Toon BSDF (Diffuse) for three.js.
 *
 * glTF can't hold a toon shader, so 3D/export_glb.py stores its Size and Smooth
 * in `userData.toon` of the material. This swaps how such a material reacts to
 * direct light for the formula Cycles uses: evenly lit up to `size` (1 = 90°
 * from the light), then fading to dark over `smooth` (at least MIN_FADE), with
 * no highlight. The environment map still lights it softly, as before.
 */
const SHADER = /* glsl */ `
#include <lights_physical_pars_fragment>

void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float lit = float( TOON_SIZE ) * PI_HALF;
  float dark = min( lit + float( TOON_SMOOTH ) * PI_HALF, PI_HALF );
  lit = min( lit, dark - float( TOON_MIN_FADE ) );
  float angle = acos( clamp( dot( geometryNormal, directLight.direction ), -1.0, 1.0 ) );
  float amount = 1.0 - smoothstep( lit, dark, angle );
  // The same light spread over a narrower cone is brighter (as in Cycles).
  float spread = PI2 * ( 1.0 - cos( dark ) );
  reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * amount / max( spread, 1e-4 );
}

#undef RE_Direct
#define RE_Direct RE_Direct_Toon
`;

/** Turns every material exported from a Toon BSDF into a toon material. */
export function applyToon(materials: Record<string, Material>) {
  for (const material of Object.values(materials)) {
    const toon = material.userData.toon as
      { size: number; smooth: number } | undefined;
    if (!toon || !(material instanceof MeshStandardMaterial)) continue;
    material.defines = {
      ...material.defines,
      TOON_SIZE: toon.size,
      TOON_SMOOTH: toon.smooth,
      TOON_MIN_FADE: MIN_FADE,
    };
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_physical_pars_fragment>",
        SHADER,
      );
    };
    material.needsUpdate = true;
  }
}
