import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { L_GLOW, box, glowMat } from "./kit";

/**
 * A guest room behind one of the third floor's doors, furnished, for the
 * camera to walk into (2026-11-14, the user's "go through the rooms"). Built
 * in the corridor's own coordinates: `x0` is the corridor wall's room-side
 * face, the room runs `depth` from it to its window, and `width` across,
 * centred on `zc` (the door's middle).
 *
 * Its four lights are the light pool's while the camera is in the room
 * (CorridorScene), in the order the welcome turns them on: the entry's spot,
 * the two bedside lamps, the floor lamp by the window. The welcome is the
 * hotel's own room controls (a key card in the slot), never Clavis.
 */
export type RoomAt = { x0: number; zc: number; depth: number; width: number; ch: number };
export type RoomMats = { walnut: THREE.Material; fabric: THREE.Material; carpet: THREE.Material; brass: THREE.Material; linen: THREE.Material; glass: THREE.Material; ceiling: THREE.Material };

export type GuestRoom = {
  group: THREE.Group;
  /** Where its lights are, in the order the welcome turns them on. */
  spots: THREE.Vector3[];
  /** How lit each light is (0–1, in `spots` order), and how far the curtains have parted (0–1). */
  set: (levels: readonly number[], open: number) => void;
  /** Whether a point is in the room (or its doorway, looking in). */
  holds: (p: THREE.Vector3) => boolean;
  dispose: () => void;
};

const SHADE = new THREE.Color(0xffc489);

/** A pillow w × h × d: full in the middle, pinched thin to its seams, every edge soft. */
function pillow(w: number, h: number, d: number): THREE.BufferGeometry {
  // Flat along whichever of h and d is the thinnest: a sham stands up (thin in d), a pillow lies down (thin in h).
  const flatY = h < d;
  const geo = new THREE.BoxGeometry(1, 1, 1, 20, 8, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [u, v] = flatY ? [x, z] : [x, y];
    const k = Math.sqrt(Math.max(0, 1 - (2 * Math.abs(u)) ** 4)) * Math.sqrt(Math.max(0, 1 - (2 * Math.abs(v)) ** 4));
    const t = 0.12 + 0.88 * k;
    if (flatY) pos.setY(i, y * t);
    else pos.setZ(i, z * t);
  }
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  const soft = mergeVertices(geo);
  geo.dispose();
  soft.computeVertexNormals();
  return soft.scale(w, h, d);
}

export function buildRoom(at: RoomAt, m: RoomMats, city: THREE.Texture): GuestRoom {
  const { x0, zc, depth: D, width: W, ch } = at;
  const zl = zc - W / 2; // the wall the bed's head is against
  const zr = zc + W / 2;
  const xw = x0 + D; // the window wall
  const g = new THREE.Group();
  const own: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T) => (own.push(t), t);

  const wall = keep(new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 }));
  const velvet = keep(new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: 0.96 }));
  const throwMat = keep(new THREE.MeshStandardMaterial({ color: 0x6b5638, roughness: 0.88 }));
  const navy = keep(new THREE.MeshStandardMaterial({ color: 0x1b2438, roughness: 0.45, metalness: 0.2 }));
  const art = keep(new THREE.MeshStandardMaterial({ color: 0x2b2722, roughness: 0.85 }));

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    g.add(mesh);
    own.push(geo);
    return mesh;
  };
  const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h);

  /* The shell: floor, ceiling, the two side walls, the window wall round its glass. The corridor's wall is its fourth. */
  add(plane(D, W).rotateX(-Math.PI / 2).translate(x0 + D / 2, 0.001, zc), m.carpet, false);
  add(plane(D, W).rotateX(Math.PI / 2).translate(x0 + D / 2, ch - 0.001, zc), m.ceiling, false);
  add(plane(D, ch).translate(x0 + D / 2, ch / 2, zl), wall, false);
  add(plane(D, ch).rotateY(Math.PI).translate(x0 + D / 2, ch / 2, zr), wall, false);
  const SILL = 0.32;
  const HEAD = 2.42;
  add(
    mergeGeometries([
      plane(W, SILL).rotateY(-Math.PI / 2).translate(xw, SILL / 2, zc),
      plane(W, ch - HEAD).rotateY(-Math.PI / 2).translate(xw, (ch + HEAD) / 2, zc),
    ]),
    wall,
    false,
  );
  // The city beyond floor-to-ceiling glass, a slim bronze mullion in the middle.
  const cityMat = keep(new THREE.MeshBasicMaterial({ map: city, toneMapped: false, fog: false }));
  const view = new THREE.Mesh(plane(W - 0.04, HEAD - SILL).rotateY(-Math.PI / 2).translate(xw + 0.03, (SILL + HEAD) / 2, zc), cityMat);
  view.layers.set(L_GLOW);
  g.add(view);
  own.push(view.geometry);
  add(box(0.05, HEAD - SILL, 0.05).translate(xw - 0.02, (SILL + HEAD) / 2, zc), m.brass);
  add(box(0.06, 0.04, W).translate(xw - 0.03, SILL, zc), m.walnut);

  /* The bed, its head to the wall, made up as a good hotel makes it (2026-11-19: the owner found the old one, slabs
     and bricks with an orange plank across it, "cartoony"): an upholstered headboard in vertical channels on a walnut
     back, a low upholstered base set in under the mattress, a duvet that falls over the sides and the foot with the
     sheet turned down over it, soft pillows (two shams standing against the headboard, two lying), and a slim runner. */
  const bx = x0 + 3.0; // the bed's middle, along the room
  const BW = 1.8; // across (along x)
  const BL = 2.1; // long (along z, from the wall)
  const zh = zl + 0.1; // the mattress's head
  add(box(2.7, 1.3, 0.04).translate(bx, 0.65, zl + 0.02), m.walnut);
  for (let i = 0; i < 9; i++) add(new RoundedBoxGeometry(0.27, 1.12, 0.07, 2, 0.03).translate(bx - 1.2 + i * 0.3, 0.66, zl + 0.075), velvet);
  add(box(BW - 0.12, 0.2, BL - 0.12).translate(bx, 0.1, zh + BL / 2), velvet);
  add(new RoundedBoxGeometry(BW, 0.24, BL, 3, 0.04).translate(bx, 0.32, zh + BL / 2), m.linen);
  // The duvet from below the pillows to the foot, its edges falling 0.2 m down the sides and the foot.
  const dz0 = zh + 0.55;
  const DL = BL - 0.55 + 0.03;
  add(new RoundedBoxGeometry(BW + 0.06, 0.07, DL, 3, 0.03).translate(bx, 0.46, dz0 + DL / 2), m.linen);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.03, 0.24, DL, 2, 0.012).translate(bx + s * (BW / 2 + 0.03), 0.34, dz0 + DL / 2), m.linen);
  add(new RoundedBoxGeometry(BW + 0.09, 0.24, 0.03, 2, 0.012).translate(bx, 0.34, zh + BL + 0.03), m.linen);
  // The sheet turned down over its top edge.
  add(new THREE.CylinderGeometry(0.04, 0.04, BW + 0.07, 16).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(bx, 0.48, dz0 + 0.02), m.linen);
  for (const dx of [-0.43, 0.43]) {
    add(pillow(0.78, 0.5, 0.22).rotateX(-0.26).translate(bx + dx, 0.67, zh + 0.15), m.linen);
    add(pillow(0.72, 0.15, 0.44).rotateX(0.12).translate(bx + dx, 0.53, zh + 0.36), m.linen);
  }
  // A runner across the foot, a muted gold, falling a little over the end.
  add(box(BW + 0.1, 0.012, 0.46).translate(bx, 0.5, zh + BL - 0.3), throwMat);
  add(box(BW + 0.1, 0.1, 0.012).translate(bx, 0.45, zh + BL + 0.05), throwMat);
  // A rug under it, and a framed print over the headboard.
  add(box(2.8, 0.01, 2.6).translate(bx, 0.006, zl + 1.55), m.fabric, false);
  add(box(1.0, 0.62, 0.025).translate(bx, 1.82, zl + 0.015), m.brass);
  add(box(0.94, 0.56, 0.03).translate(bx, 1.82, zl + 0.02), art);

  /* A nightstand each side, each with its lamp: a brass stem under a glowing shade. */
  const shades: THREE.MeshBasicMaterial[] = [];
  const lamp = (x: number, y: number, z: number, r: number, h: number) => {
    const mat = keep(glowMat(SHADE.clone().multiplyScalar(0.05)));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h, 28, 1, true), mat);
    shade.position.set(x, y, z);
    shade.layers.set(L_GLOW);
    g.add(shade);
    own.push(shade.geometry);
    shades.push(mat);
  };
  const spots: THREE.Vector3[] = [new THREE.Vector3(x0 + 0.55, ch - 0.25, zc)];
  for (const dx of [-1.3, 1.3]) {
    const sx = bx + dx;
    add(box(0.5, 0.52, 0.42).translate(sx, 0.26, zl + 0.34), m.walnut);
    add(new THREE.CylinderGeometry(0.012, 0.05, 0.36, 12).translate(sx, 0.7, zl + 0.34), m.brass);
    lamp(sx, 0.98, zl + 0.34, 0.15, 0.22);
    spots.push(new THREE.Vector3(sx, 0.98, zl + 0.53));
  }

  /* By the window: an armchair, its floor lamp. */
  const ax = xw - 0.8;
  const az = zr - 0.75;
  add(new RoundedBoxGeometry(0.82, 0.42, 0.8, 3, 0.08).translate(ax, 0.21, az), velvet);
  add(new RoundedBoxGeometry(0.16, 0.5, 0.8, 3, 0.06).translate(ax + 0.34, 0.6, az), velvet);
  add(new RoundedBoxGeometry(0.82, 0.18, 0.14, 3, 0.05).translate(ax, 0.5, az + 0.33), velvet);
  add(new THREE.CylinderGeometry(0.016, 0.016, 1.45, 10).translate(ax - 0.62, 0.725, az + 0.3), m.brass);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24).translate(ax - 0.62, 0.01, az + 0.3), m.brass);
  lamp(ax - 0.62, 1.55, az + 0.3, 0.2, 0.3);
  spots.push(new THREE.Vector3(ax - 0.55, 1.5, az + 0.15));

  /* The desk on the far wall from the bed, the television over it, the guest's case on the rack by the door. */
  add(box(1.4, 0.05, 0.55).translate(x0 + 2.2, 0.74, zr - 0.3), m.walnut);
  for (const dx of [-0.66, 0.66]) add(box(0.04, 0.74, 0.5).translate(x0 + 2.2 + dx, 0.37, zr - 0.3), m.walnut);
  add(box(1.15, 0.65, 0.03).translate(x0 + 2.2, 1.55, zr - 0.02), m.glass);
  add(box(0.7, 0.04, 0.45).translate(x0 + 0.75, 0.42, zr - 0.28), m.walnut);
  add(new RoundedBoxGeometry(0.42, 0.62, 0.26, 3, 0.04).translate(x0 + 0.75, 0.75, zr - 0.3), navy);

  /* The curtains: two velvet panels that meet in the middle of the glass, and part to its edges. */
  const PW = W / 2;
  const panels = [-1, 1].map((side) => {
    const geo = new THREE.BoxGeometry(0.06, HEAD - 0.02, PW);
    const mesh = new THREE.Mesh(geo, velvet);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    own.push(geo);
    return { mesh, side };
  });

  const set = (levels: readonly number[], open: number) => {
    shades.forEach((mat, i) => mat.color.copy(SHADE).multiplyScalar(0.05 + 1.35 * (levels[i + 1] ?? 0)));
    // Open, each panel is gathered to a fifth of its width at its own edge of the glass.
    const k = 1 - 0.8 * open;
    for (const { mesh, side } of panels) {
      mesh.scale.set(1, 1, k);
      mesh.position.set(xw - 0.12, HEAD / 2 + 0.01, zc + side * (W / 2 - (PW * k) / 2));
    }
  };
  set([0, 0, 0, 0], 0);

  const holds = (p: THREE.Vector3) => p.y > -1 && p.x > x0 - 0.35 && p.x < xw && p.z > zl && p.z < zr;
  return { group: g, spots, set, holds, dispose: () => own.forEach((o) => o.dispose()) };
}
