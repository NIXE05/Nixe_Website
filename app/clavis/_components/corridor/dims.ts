/**
 * The hotel's measurements that the camera's path needs, kept apart from the meshes (lobby.ts, which
 * re-exports them) so the path can be read and tested without three.js (path.ts).
 */

export const YL = -11.85; // the lobby floor (the third floor's corridor is at 0; floors are 3.4 m apart)
export const LH = 4.6; // the lobby's height: its ceiling sits just under the first floor's slab
export const LX = 7; // half its width
export const LZ0 = 7; // the glass front
export const LZ1 = -13; // the back wall
export const DESK_Z = -8;
export const DESK_H = 1.08;
/** The lift wall is as thick as the corridor's, so the two cabs look the same from inside. */
export const LIFT_WALL = 0.14;
/** The lift the guest takes, in the lobby's left wall. */
export const LIFT_Z = -2.4;

/* The third floor. */
export const HW = 1.15; // half the corridor's width
export const CH = 2.7; // ceiling
export const ZF = -15.2; // far end: the window
export const DOOR_W = 1.0;
export const WALL_T = LIFT_WALL;
export const INSET = 0.07; // how far a door sits behind the wall's face
/** A room's corridor wall, on its room side: where a room's floor starts. */
export const RX = HW + WALL_T;
