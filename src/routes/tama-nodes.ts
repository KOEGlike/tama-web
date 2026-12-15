/** Node names in tama.glb that the hand-written code relies on. They change
 *  if the objects are renamed in Blender. */

/** The three switches, SW1..SW3. Each has two meshes with the shape key
 *  "Key 1" (pressed). */
export const SWITCH_NODES = [
  "SW-TH_4P-L45-W45-P300-LS4001", // SW1
  "SW-TH_4P-L45-W45-P300-LS48", // SW2
  "SW-TH_4P-L45-W45-P300-LS4002", // SW3
];

/** What the model turns around when it looks at the cursor or is dragged.
 *  The PCB is in view at every point of the intro. */
export const PIVOT_NODE = "PCB";

/** The camera placed in Blender. ScrollCamera renders from its spot, with its
 *  lens. */
export const CAMERA_NODE = "Camera";
