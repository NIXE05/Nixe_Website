import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { L_GLOW, box, glowMat } from "./kit";
import { LX, LZ1, YL } from "./lobby";

/**
 * The back office, off the lobby behind the front desk, where the night audit
 * runs at 2 am (2026-11-14, the user's "go through the rooms"): the screen is
 * lit, the clock on the wall says 02:00, and nobody is there. Through its
 * window the city goes from night to dawn (`set`), like a time-lapse, before
 * the camera goes out to the lobby; the clock on the wall runs on with it, to first light.
 *
 * Its door is in the lobby's back wall, right of the walnut fins (`DOOR`:
 * lobby.ts leaves that part of the wall open). Its four lights are the light
 * pool's while the camera is in it (CorridorScene).
 */
export const OFFICE = { x0: 2.6, x1: LX, z0: LZ1 - 0.2, z1: LZ1 - 4.4, h: 3.0 } as const;
export const OFFICE_DOOR = { x: [5.2, 6.2] as const, h: 2.3 };

export type Office = {
  group: THREE.Group;
  /** Where its lights are: the desk lamp, the ceiling, the screen's glow, the window. */
  spots: THREE.Vector3[];
  /** The desk's screen, for the audit's light to leave from, and its material (the audit's own picture goes on it). */
  screen: THREE.Mesh;
  screenMat: THREE.MeshBasicMaterial;
  lampAt: THREE.Vector3;
  /** Where the window is: dawn's flare opens out of it. */
  windowAt: THREE.Vector3;
  /** How far the night has turned to morning in the window (0–1). */
  set: (dawn: number) => void;
  holds: (p: THREE.Vector3) => boolean;
  dispose: () => void;
};

type Mats = { walnut: THREE.Material; fabric: THREE.Material; carpet: THREE.Material; brass: THREE.Material; metal: THREE.Material; glass: THREE.Material; ceiling: THREE.Material };

/** The wall clock's face, in amber on black: drawn again only when the time it shows changes. */
function clockFace(): { tex: THREE.CanvasTexture; show: (time: string) => void } {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 200;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let shown = "";
  const show = (time: string) => {
    if (time === shown) return;
    shown = time;
    g.fillStyle = "#0a0806";
    g.fillRect(0, 0, 512, 200);
    g.fillStyle = "#ff9a2e";
    g.font = `700 150px "JetBrains Mono", ui-monospace, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(time, 256, 106);
    tex.needsUpdate = true;
  };
  show("02:00");
  return { tex, show };
}

export function buildOffice(m: Mats, city: { night: THREE.Texture; dawn: THREE.Texture }): Office {
  const { x0, x1, z0, z1, h } = OFFICE;
  const W = x1 - x0;
  const D = z0 - z1;
  const xc = (x0 + x1) / 2;
  const zc = (z0 + z1) / 2;
  const y = YL;
  const g = new THREE.Group();
  const own: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T) => (own.push(t), t);
  const wall = keep(new THREE.MeshStandardMaterial({ color: 0x3b3027, roughness: 0.9 }));
  const chairMat = keep(new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    g.add(mesh);
    own.push(geo);
    return mesh;
  };
  const plane = (w: number, hh: number) => new THREE.PlaneGeometry(w, hh);

  /* The shell. The lobby's back wall is its near side, with the door in it. */
  add(plane(W, D).rotateX(-Math.PI / 2).translate(xc, y + 0.001, zc), m.carpet, false);
  add(plane(W, D).rotateX(Math.PI / 2).translate(xc, y + h, zc), m.ceiling, false);
  add(plane(D, h).rotateY(Math.PI / 2).translate(x0, y + h / 2, zc), wall, false);
  add(plane(D, h).rotateY(-Math.PI / 2).translate(x1 - 0.001, y + h / 2, zc), wall, false);
  // The far wall, round a wide window.
  const wx = [x0 + 0.7, x1 - 0.7];
  const wy = [0.85, 2.45];
  add(
    mergeGeometries([
      plane(W, wy[0]).translate(xc, y + wy[0] / 2, z1),
      plane(W, h - wy[1]).translate(xc, y + (h + wy[1]) / 2, z1),
      plane(wx[0] - x0, wy[1] - wy[0]).translate((x0 + wx[0]) / 2, y + (wy[0] + wy[1]) / 2, z1),
      plane(x1 - wx[1], wy[1] - wy[0]).translate((x1 + wx[1]) / 2, y + (wy[0] + wy[1]) / 2, z1),
    ]),
    wall,
    false,
  );
  const ww = wx[1] - wx[0];
  const wh = wy[1] - wy[0];
  const nightMat = keep(new THREE.MeshBasicMaterial({ map: city.night, toneMapped: false, fog: false }));
  const dawnMat = keep(new THREE.MeshBasicMaterial({ map: city.dawn, toneMapped: false, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  for (const [mat, dz] of [[nightMat, 0.04], [dawnMat, 0.02]] as const) {
    const pane = new THREE.Mesh(plane(ww, wh).translate(xc, y + (wy[0] + wy[1]) / 2, z1 - dz), mat);
    pane.layers.set(L_GLOW);
    g.add(pane);
    own.push(pane.geometry);
  }
  add(box(ww + 0.08, 0.05, 0.12).translate(xc, y + wy[0], z1 + 0.04), m.walnut);
  add(box(0.04, wh, 0.05).translate(xc, y + (wy[0] + wy[1]) / 2, z1 + 0.01), m.brass);

  /* The desk, facing the door: its screen lit, its chair empty. */
  const dx = xc - 0.2;
  const dz = zc - 0.25;
  add(box(1.8, 0.05, 0.85).translate(dx, y + 0.74, dz), m.walnut);
  for (const sx of [-0.85, 0.85]) add(box(0.05, 0.74, 0.8).translate(dx + sx, y + 0.37, dz), m.walnut);
  add(box(1.6, 0.4, 0.03).translate(dx, y + 0.5, dz - 0.38), m.walnut);
  add(new THREE.CylinderGeometry(0.06, 0.09, 0.04, 20).translate(dx, y + 0.79, dz - 0.24), m.metal);
  add(box(0.04, 0.32, 0.04).translate(dx, y + 0.95, dz - 0.24), m.metal);
  add(new RoundedBoxGeometry(0.66, 0.42, 0.03, 2, 0.01).translate(dx, y + 1.16, dz - 0.19), m.glass);
  const blank = keep(new THREE.DataTexture(new Uint8Array([10, 10, 12, 255]), 1, 1));
  blank.needsUpdate = true;
  const screenMat = keep(new THREE.MeshBasicMaterial({ color: 0x0a0a0c, toneMapped: false, map: blank }));
  const screen = new THREE.Mesh(plane(0.62, 0.38), screenMat);
  screen.position.set(dx, y + 1.16, dz - 0.172);
  screen.layers.set(L_GLOW);
  g.add(screen);
  own.push(screen.geometry);
  add(box(0.48, 0.015, 0.16).translate(dx, y + 0.775, dz + 0.12), m.glass);
  // The chair, pushed back from the desk, its back to the door: nobody in it.
  const cz = dz + 0.85;
  add(new RoundedBoxGeometry(0.52, 0.1, 0.5, 2, 0.04).translate(dx + 0.15, y + 0.48, cz), chairMat);
  add(new RoundedBoxGeometry(0.5, 0.62, 0.08, 2, 0.04).translate(dx + 0.15, y + 0.86, cz + 0.24), chairMat);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 10).translate(dx + 0.15, y + 0.22, cz), m.metal);
  // The desk lamp, its warm pool on the papers; and the papers.
  add(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 20).translate(dx + 0.7, y + 0.775, dz + 0.05), m.brass);
  add(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 10).translate(dx + 0.7, y + 0.97, dz + 0.05), m.brass);
  const lampMat = keep(glowMat(new THREE.Color(0xffc489).multiplyScalar(1.4)));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.15, 24, 1, true), lampMat);
  shade.position.set(dx + 0.7, y + 1.2, dz + 0.05);
  shade.layers.set(L_GLOW);
  g.add(shade);
  own.push(shade.geometry);
  add(box(0.3, 0.008, 0.42).translate(dx - 0.55, y + 0.77, dz + 0.1).rotateY(0), m.fabric);

  /* The wall clock over the credenza, its face standing just clear of its glass. */
  const clock = clockFace();
  keep(clock.tex);
  const clockMat = keep(new THREE.MeshBasicMaterial({ map: clock.tex, toneMapped: false }));
  const face = new THREE.Mesh(plane(0.62, 0.24).rotateY(Math.PI / 2).translate(x0 + 0.036, y + 1.65, zc + 0.3), clockMat);
  face.layers.set(L_GLOW);
  g.add(face);
  own.push(face.geometry);
  add(box(0.04, 0.3, 0.7).translate(x0 + 0.01, y + 1.65, zc + 0.3), m.glass);
  // A walnut credenza under it, binders on it.
  add(box(0.5, 0.75, 2.2).translate(x0 + 0.27, y + 0.375, zc + 0.3), m.walnut);
  for (let i = 0; i < 7; i++) add(box(0.26, 0.3, 0.07).translate(x0 + 0.27, y + 0.9, zc - 0.5 + i * 0.1), i % 3 === 0 ? m.brass : m.fabric);

  const lampAt = new THREE.Vector3(dx + 0.7, y + 1.15, dz + 0.05);
  const spots = [lampAt.clone().add(new THREE.Vector3(0, 0.1, 0.25)), new THREE.Vector3(xc, y + h - 0.3, zc + 0.6), new THREE.Vector3(dx, y + 1.2, dz + 0.4), new THREE.Vector3(xc, y + 1.7, z1 + 0.5)];
  const windowAt = new THREE.Vector3(xc, y + (wy[0] + wy[1]) / 2, z1);
  const set = (dawn: number) => {
    dawnMat.opacity = dawn;
    // 02:00 at the audit, on in tens of minutes to 06:10 at first light (story.ts CAPTIONS).
    const min = 120 + Math.round(dawn * 25) * 10;
    clock.show(`${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
  };
  const holds = (p: THREE.Vector3) => p.y < YL + h && p.y > YL && p.x > x0 && p.x < x1 && p.z < z0 + 0.25 && p.z > z1;
  return { group: g, spots, screen, screenMat, lampAt, windowAt, set, holds, dispose: () => own.forEach((o) => o.dispose()) };
}
