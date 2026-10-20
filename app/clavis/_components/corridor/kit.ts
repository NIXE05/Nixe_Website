import * as THREE from "three";

/**
 * Shared pieces for the hotel's sets (CorridorScene.ts, lobby.ts): render
 * layers, a box with world-scale UVs, and the two kinds of light-giving
 * material.
 */

/* Render layers: what the glow pass sees. The hotel's own pass draws them all. */
export const L_SOLID = 0; // the hotel: drawn black in front of the lights
export const L_GLOW = 1; // what gives off light: fittings, signs, status lights, the window, light in flight
export const L_AIR = 2; // light thrown on surfaces (washes, pools): neither glowing nor in the way
export const L_BACK = 3; // the backdrop
export const L_SEE = 4; // seen, but never in the way of light: glass, the inside of 304 (its far walls, drawn from within)

export const WARM = new THREE.Color(0xffcf9e);

/** A box whose UVs are in metres ÷ `tile`, so one texture tiles evenly across boxes of any size. */
export function box(w: number, h: number, d: number, tile = 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  return g;
}

/** An emissive material whose colour the frame sets (a status light, a lock ring, a cove run). */
export const glowMat = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c.clone(), toneMapped: false, fog: false });

/** Light thrown on a surface: added, never occluding. */
export const airMat = (map: THREE.Texture, opacity: number) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });

/** Hand the main thread back between pieces of the build: the intro is animating while the hotel is drawn. */
export function pause(): Promise<void> {
  const sch = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return sch?.yield ? sch.yield() : new Promise((r) => setTimeout(r, 0));
}

/** A fitting whose light the frame sets: its material, its full colour, and the light it throws, if any. */
export type Fitting = { z: number; mat: THREE.MeshBasicMaterial; base: THREE.Color; air?: THREE.MeshBasicMaterial; airBase?: number; area: "corridor" | "lobby" };
