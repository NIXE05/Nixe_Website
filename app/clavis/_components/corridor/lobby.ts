import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { DESK_H, DESK_Z, LH, LIFT_WALL, LIFT_Z, LX, LZ0, LZ1, YL } from "./dims";
import { L_AIR, L_GLOW, L_SEE, WARM, airMat, box, glowMat, pause, type Fitting } from "./kit";
import * as T from "./textures";

export { DESK_H, DESK_Z, LH, LIFT_WALL, LIFT_Z, LX, LZ0, LZ1, YL };

/**
 * The hotel's lobby, on the ground floor below the corridor: where the night
 * starts and ends. Guests come in through glass doors off the street, check
 * in at the front desk (a passport on the scanner, the hotel's own key-card
 * encoder beside it, a slim monitor running Clavis), and take the lift.
 *
 * The desk is the set piece: a backlit onyx face under a stone top, pendant
 * globes over it, and behind it a wall of walnut fins glowing from behind with
 * the hotel's name in brass. Everything is illustrative ("Clavis Hotel").
 */

export type Mats = {
  walnut: THREE.Material;
  door: THREE.Material;
  fabric: THREE.Material;
  bronze: THREE.Material;
  brass: THREE.Material;
  glass: THREE.Material;
  metal: THREE.Material;
};

export type Lift = {
  /** 0 shut, 1 open. */
  open: (k: number) => void;
  /** The digit over the doors, outside and in. */
  setFloor: (n: string) => void;
  /** Where a light goes to light the cab. */
  cab: THREE.Vector3;
  dispose: () => void;
};

const digits: Record<string, THREE.Texture> = {};
const digitTex = (n: string) => (digits[n] ??= T.digit(n));

/**
 * A lift in a wall at `x` (the wall's face), centred at `z`, its floor at `y`.
 * It opens toward +x: the cab is behind the wall, at lower x.
 */
export function buildLift(scene: THREE.Object3D, at: { x: number; z: number; y: number; wall: number }, m: Mats): Lift {
  const W = 1.1;
  const H = 2.4;
  const DEPTH = 1.6;
  const g = new THREE.Group();
  g.position.set(at.x, at.y, at.z);
  scene.add(g);
  const frame = new THREE.Mesh(
    mergeGeometries([
      box(0.06, H + 0.08, 0.07).translate(0.012, (H + 0.08) / 2, W / 2 + 0.035),
      box(0.06, H + 0.08, 0.07).translate(0.012, (H + 0.08) / 2, -W / 2 - 0.035),
      box(0.06, 0.08, W + 0.14).translate(0.012, H + 0.04, 0),
      // The reveals back through the wall to the cab.
      box(at.wall, H, 0.012).translate(-at.wall / 2, H / 2, W / 2 - 0.006),
      box(at.wall, H, 0.012).translate(-at.wall / 2, H / 2, -W / 2 + 0.006),
      box(at.wall, 0.012, W).translate(-at.wall / 2, H - 0.006, 0),
    ]),
    m.bronze,
  );
  g.add(frame);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x8f7c62, metalness: 1, roughness: 0.32 });
  const left = new THREE.Mesh(box(0.03, H - 0.01, W / 2 - 0.006), doorMat);
  const right = new THREE.Mesh(box(0.03, H - 0.01, W / 2 - 0.006), doorMat);
  left.position.set(-0.03, H / 2, -W / 4);
  right.position.set(-0.03, H / 2, W / 4);
  g.add(left, right);
  // Indicators: over the doors outside, and inside the cab over its doors.
  const outMat = new THREE.MeshBasicMaterial({ map: digitTex("0"), toneMapped: false });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), outMat);
  outside.rotation.y = Math.PI / 2;
  outside.position.set(0.02, H + 0.24, 0);
  outside.layers.set(L_GLOW);
  const inMat = new THREE.MeshBasicMaterial({ map: digitTex("0"), toneMapped: false });
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), inMat);
  inside.rotation.y = -Math.PI / 2;
  inside.position.set(-at.wall - 0.02, H - 0.16, 0);
  inside.layers.set(L_GLOW);
  g.add(outside, inside);
  // A call button.
  const btnMat = glowMat(WARM.clone().multiplyScalar(0.9));
  const btn = new THREE.Mesh(new THREE.CircleGeometry(0.016, 18), btnMat);
  btn.rotation.y = Math.PI / 2;
  btn.position.set(0.02, 1.1, W / 2 + 0.22);
  btn.layers.set(L_GLOW);
  const plate = new THREE.Mesh(box(0.01, 0.16, 0.08), m.bronze);
  plate.position.set(0.006, 1.1, W / 2 + 0.22);
  g.add(btn, plate);
  // The cab: brushed metal, a walnut back, a brass rail, a lit ceiling.
  const cab = new THREE.Group();
  cab.position.set(-at.wall, 0, 0);
  g.add(cab);
  const side = new THREE.MeshStandardMaterial({ color: 0x9c9fa4, metalness: 0.7, roughness: 0.32, side: THREE.DoubleSide });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.5), m.walnut);
  back.rotation.y = Math.PI / 2;
  back.position.set(-DEPTH, 1.25, 0);
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, 2.5), side);
  s1.position.set(-DEPTH / 2, 1.25, -0.8);
  const s2 = s1.clone();
  s2.position.z = 0.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, 1.6), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-DEPTH / 2, 0.002, 0);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH, 1.6), new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.6 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(-DEPTH / 2, 2.5, 0);
  const lightMat = glowMat(WARM.clone().multiplyScalar(1.8));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), lightMat);
  panel.rotation.x = Math.PI / 2;
  panel.position.set(-DEPTH / 2, 2.495, 0);
  panel.layers.set(L_GLOW);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.3, 14), m.brass);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(-DEPTH + 0.07, 0.95, 0);
  cab.add(back, s1, s2, floor, ceil, panel, rail);
  const cabCentre = new THREE.Vector3(at.x - at.wall - DEPTH / 2, at.y + 2.1, at.z);
  return {
    open(k) {
      const o = Math.min(1, Math.max(0, k)) * (W / 2 - 0.02);
      left.position.z = -W / 4 - o;
      right.position.z = W / 4 + o;
    },
    setFloor(n) {
      const t = digitTex(n);
      if (outMat.map !== t) {
        outMat.map = t;
        inMat.map = t;
        outMat.needsUpdate = inMat.needsUpdate = true;
      }
    },
    cab: cabCentre,
    dispose() {
      doorMat.dispose();
      side.dispose();
      btnMat.dispose();
      lightMat.dispose();
    },
  };
}

export type Lobby = {
  fittings: Fitting[];
  /** The light along the feature wall behind the fins: its offset moves the brighter band. */
  sweep: THREE.Texture;
  /** The desk's monitor: its screen, which the camera dives into at dawn. */
  monitor: THREE.Mesh;
  monitorMat: THREE.MeshBasicMaterial;
  /** The guest's passport on the scanner, and the scanner's light. */
  passport: THREE.Mesh;
  passportTex: THREE.Texture;
  scan: THREE.Mesh;
  scanMat: THREE.MeshBasicMaterial;
  lift: Lift;
  /** The glass doors off the street: 0 shut, 1 open. */
  doors: (k: number) => void;
  /** The street outside, night and dawn. */
  outsideDawn: THREE.MeshBasicMaterial;
  outsideDawnMesh: THREE.Mesh;
  /** Where the lobby's lights go when the camera is down here. */
  lights: THREE.Vector3[];
  dispose: () => void;
};

/** Textures the third floor already drew: the city at night and at dawn, and a wash of light. */
export type Shared = { night: THREE.Texture; dawn: THREE.Texture; wash: THREE.Texture };

export async function buildLobby(scene: THREE.Object3D, m: Mats, shared: Shared, brand: string): Promise<Lobby> {
  const disposables: { dispose: () => void }[] = [];
  const keep = <D extends { dispose: () => void }>(d: D) => (disposables.push(d), d);
  const fittings: Fitting[] = [];
  const W = LX * 2;
  const L = LZ0 - LZ1;
  const zc = (LZ0 + LZ1) / 2;

  /* Floor, ceiling, and the light lines across it. */
  const tFloor = keep(T.terrazzo());
  tFloor.repeat.set(W / 3.2, L / 3.2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), keep(new THREE.MeshStandardMaterial({ map: tFloor, roughness: 0.68 })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, YL, zc);
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, L), keep(new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.9 })));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, YL + LH, zc);
  scene.add(floor, ceiling);
  for (const x of [-3.4, 0, 3.4]) {
    for (let z = LZ0 - 1.2; z > LZ1 + 1; z -= 3) {
      const mat = keep(glowMat(WARM));
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2.7), mat);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(x, YL + LH - 0.004, z - 1.35);
      strip.layers.set(L_GLOW);
      scene.add(strip);
      fittings.push({ z: z - 1.35, mat, base: WARM.clone().multiplyScalar(1.5), area: "lobby" });
    }
  }

  /* Walls: walnut on the lift side, fabric elsewhere; the glass front. */
  const walls: THREE.BufferGeometry[] = [];
  const panels: THREE.BufferGeometry[] = [];
  const liftZ = [LIFT_Z, 0.4];
  {
    // The left wall, around two lift openings.
    let z0 = LZ0;
    for (const z of [...liftZ].sort((a, b) => b - a)) {
      const l = z0 - (z + 0.55);
      if (l > 0) panels.push(box(LIFT_WALL, LH, l, 1.4).translate(-LX - LIFT_WALL / 2, YL + LH / 2, z0 - l / 2));
      panels.push(box(LIFT_WALL, LH - 2.4, 1.1, 1.4).translate(-LX - LIFT_WALL / 2, YL + 2.4 + (LH - 2.4) / 2, z));
      z0 = z - 0.55;
    }
    panels.push(box(LIFT_WALL, LH, z0 - LZ1, 1.4).translate(-LX - LIFT_WALL / 2, YL + LH / 2, (z0 + LZ1) / 2));
  }
  walls.push(box(0.2, LH, L, 1).translate(LX + 0.1, YL + LH / 2, zc)); // right
  // The back wall, with the back office's door in it right of the walnut fins (office.ts OFFICE_DOOR).
  const [dx0, dx1] = [5.2, 6.2];
  const DH = 2.3;
  walls.push(box(dx0 + LX, LH, 0.2, 1).translate((dx0 - LX) / 2, YL + LH / 2, LZ1 - 0.1));
  walls.push(box(LX - dx1, LH, 0.2, 1).translate((dx1 + LX) / 2, YL + LH / 2, LZ1 - 0.1));
  walls.push(box(dx1 - dx0, LH - DH, 0.2, 1).translate((dx0 + dx1) / 2, YL + DH + (LH - DH) / 2, LZ1 - 0.1));
  const wallMesh = new THREE.Mesh(mergeGeometries(walls), m.fabric);
  const panelMesh = new THREE.Mesh(mergeGeometries(panels), m.walnut);
  wallMesh.receiveShadow = panelMesh.receiveShadow = true;
  scene.add(wallMesh, panelMesh);

  // The glass front: bronze mullions, glass, and sliding doors in the middle.
  // The glass is seen but never stands in the way of light (L_SEE).
  const mull: THREE.BufferGeometry[] = [];
  for (let x = -LX; x <= LX + 0.01; x += 1.75) {
    if (Math.abs(x) < 1.0) continue; // the doorway
    mull.push(box(0.06, LH, 0.1).translate(x, YL + LH / 2, LZ0));
  }
  mull.push(box(W, 0.08, 0.12).translate(0, YL + 2.7, LZ0), box(W, 0.1, 0.12).translate(0, YL + LH - 0.05, LZ0));
  scene.add(new THREE.Mesh(mergeGeometries(mull), m.bronze));
  const glaze = (x: number, y0: number, w: number) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, YL + LH - 0.1 - y0), m.glass);
    pane.position.set(x, (y0 + YL + LH - 0.1) / 2, LZ0);
    pane.layers.set(L_SEE);
    scene.add(pane);
  };
  for (let x = -LX + 0.875; x < LX; x += 1.75) {
    if (Math.abs(x) < 1.0) continue; // the doors
    glaze(x, YL, 1.7);
  }
  // Fixed glass where the doors slide, behind their tracks, and a transom over them.
  for (const s of [-1, 1]) glaze((s * (0.87 + 1.775)) / 2, YL, 1.775 - 0.87);
  glaze(0, YL + 2.74, 1.74);
  const doorL = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.62), m.glass);
  doorL.layers.set(L_SEE);
  const doorR = doorL.clone();
  const doorFrame = keep(new THREE.MeshStandardMaterial({ color: 0x8a6a45, metalness: 1, roughness: 0.3 }));
  const edgeL = new THREE.Mesh(box(0.04, 2.66, 0.05), doorFrame);
  const edgeR = edgeL.clone();
  scene.add(doorL, doorR, edgeL, edgeR);
  const doors = (k: number) => {
    const o = Math.min(1, Math.max(0, k)) * 0.9;
    doorL.position.set(-0.44 - o, YL + 1.31, LZ0 + 0.06);
    doorR.position.set(0.44 + o, YL + 1.31, LZ0 + 0.06);
    edgeL.position.set(-0.02 - o, YL + 1.33, LZ0 + 0.06);
    edgeR.position.set(0.02 + o, YL + 1.33, LZ0 + 0.06);
  };
  doors(0);
  // The street outside: the pavement, and the city beyond.
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(W + 10, 14), keep(new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.8 })));
  pave.rotation.x = -Math.PI / 2;
  pave.position.set(0, YL - 0.01, LZ0 + 7);
  scene.add(pave);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), keep(new THREE.MeshBasicMaterial({ map: shared.night, toneMapped: false, fog: false })));
  outside.position.set(0, YL + 9, LZ0 + 26);
  outside.rotation.y = Math.PI;
  outside.layers.set(L_GLOW);
  const outsideDawn = keep(new THREE.MeshBasicMaterial({ map: shared.dawn, toneMapped: false, fog: false, transparent: true, opacity: 0 }));
  const outsideD = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), outsideDawn);
  outsideD.position.set(0, YL + 9, LZ0 + 25.9);
  outsideD.rotation.y = Math.PI;
  outsideD.layers.set(L_GLOW);
  scene.add(outside, outsideD);

  /* The feature wall behind the desk: walnut fins, glowing from behind, the name in brass. */
  const glowBack = keep(glowMat(new THREE.Color(0xff9a3c)));
  // A slow band of brighter light moves along the wall behind the fins (CorridorScene moves `sweep`).
  const sweep = keep(T.wallSweep());
  glowBack.map = sweep;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9.2, LH - 0.2), glowBack);
  back.position.set(0, YL + (LH - 0.2) / 2, DESK_Z - 2.75);
  back.layers.set(L_GLOW);
  scene.add(back);
  // The sweep's even part is three quarters of full: the base is raised to match, so the wall is as bright as before between sweeps.
  fittings.push({ z: DESK_Z - 2.75, mat: glowBack, base: new THREE.Color(0xff9a3c).multiplyScalar(0.4), area: "lobby" });
  const fins: THREE.BufferGeometry[] = [];
  for (let x = -4.5; x <= 4.5; x += 0.1) fins.push(box(0.07, LH - 0.2, 0.22, 1.2).translate(x, YL + (LH - 0.2) / 2, DESK_Z - 2.6));
  const finMesh = new THREE.Mesh(mergeGeometries(fins), m.walnut);
  finMesh.castShadow = finMesh.receiveShadow = true;
  scene.add(finMesh);
  await pause();
  const signTex = keep(T.sign(brand));
  const signMat = keep(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(0.75, 0.75, 0.75) }));
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.65), signMat);
  signMesh.position.set(0, YL + 3.35, DESK_Z - 2.42);
  signMesh.layers.set(L_GLOW);
  scene.add(signMesh);

  /* The front desk: a backlit onyx face, a stone top, walnut behind. */
  const DW = 6;
  const DD = 0.85;
  const onyxTex = keep(T.onyx());
  onyxTex.repeat.set(2.2, 1);
  const onyxMat = keep(new THREE.MeshBasicMaterial({ map: onyxTex, toneMapped: false }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(DW, DESK_H - 0.1), onyxMat);
  face.position.set(0, YL + (DESK_H - 0.1) / 2 + 0.04, DESK_Z + DD / 2 + 0.003);
  face.layers.set(L_GLOW);
  fittings.push({ z: DESK_Z + 0.5, mat: onyxMat, base: new THREE.Color(1, 1, 1).multiplyScalar(0.3), area: "lobby" });
  const body = new THREE.Mesh(box(DW, DESK_H, DD, 1), m.walnut);
  body.position.set(0, YL + DESK_H / 2, DESK_Z);
  const stone = keep(new THREE.MeshStandardMaterial({ color: 0x24211e, roughness: 0.18 }));
  const top = new THREE.Mesh(new RoundedBoxGeometry(DW + 0.24, 0.05, DD + 0.16, 2, 0.012), stone);
  top.position.set(0, YL + DESK_H + 0.025, DESK_Z);
  const plinth = new THREE.Mesh(box(DW - 0.1, 0.06, DD - 0.1), m.bronze);
  plinth.position.set(0, YL + 0.03, DESK_Z);
  scene.add(face, body, top, plinth);
  for (const o of [body, top]) o.castShadow = o.receiveShadow = true;
  const TOP = YL + DESK_H + 0.05;

  // The monitor, turned a little toward the lobby.
  const mon = new THREE.Group();
  mon.position.set(-1.35, TOP, DESK_Z - 0.12);
  mon.rotation.y = 0.32;
  scene.add(mon);
  const black = keep(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.3, metalness: 0.4 }));
  const standBase = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.012, 0.17, 2, 0.004), black);
  standBase.position.y = 0.006;
  const neck = new THREE.Mesh(box(0.035, 0.25, 0.02), black);
  neck.position.set(0, 0.14, -0.04);
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(0.63, 0.4, 0.022, 2, 0.008), black);
  bezel.position.set(0, 0.42, -0.02);
  // A placeholder map, so the dashboard arriving later swaps a texture rather than the shader.
  const blank = keep(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1));
  blank.colorSpace = THREE.SRGBColorSpace;
  blank.needsUpdate = true;
  const monitorMat = keep(new THREE.MeshBasicMaterial({ color: 0x0a0a0c, toneMapped: false, map: blank }));
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.375), monitorMat);
  monitor.position.set(0, 0.42, -0.007);
  mon.add(standBase, neck, bezel, monitor);

  // The passport scanner, the guest's passport open on it, and its light.
  const scanner = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.03, 0.15, 2, 0.006), black);
  scanner.position.set(0.55, TOP + 0.015, DESK_Z + 0.08);
  scanner.rotation.y = -0.18;
  scene.add(scanner);
  await pause();
  const passportTex = keep(T.passport(brand));
  const passport = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.088), keep(new THREE.MeshStandardMaterial({ map: passportTex, roughness: 0.7 })));
  passport.rotation.set(-Math.PI / 2, 0, -0.18);
  passport.position.set(0.55, TOP + 0.031, DESK_Z + 0.08);
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.09), keep(new THREE.MeshStandardMaterial({ color: 0x5a1820, roughness: 0.6 })));
  cover.rotation.set(-Math.PI / 2, 0, -0.18);
  cover.position.set(0.55 - 0.127 * Math.cos(0.18), TOP + 0.0305, DESK_Z + 0.08 - 0.127 * Math.sin(0.18));
  scene.add(passport, cover);
  const scanMat = keep(glowMat(new THREE.Color(0x7fe0ff)));
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.09), scanMat);
  scan.rotation.set(-Math.PI / 2, 0, -0.18);
  scan.position.set(0.55, TOP + 0.033, DESK_Z + 0.08);
  scan.layers.set(L_GLOW);
  scan.visible = false;
  scene.add(scan);

  // The hotel's key-card encoder (its own lock system), a card on it.
  const enc = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.045, 0.15, 2, 0.008), black);
  enc.position.set(1.3, TOP + 0.022, DESK_Z + 0.02);
  const encLed = keep(glowMat(new THREE.Color(0x34d27b)));
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.005, 12), encLed);
  led.rotation.x = -Math.PI / 2;
  led.position.set(1.33, TOP + 0.046, DESK_Z + 0.07);
  led.layers.set(L_GLOW);
  const cardTex = keep(T.keyCard(brand));
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.0856, 0.054), keep(new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.4 })));
  card.rotation.set(-Math.PI / 2, 0, 0.3);
  card.position.set(1.3, TOP + 0.0455, DESK_Z - 0.01);
  scene.add(enc, led, card);

  // An orchid in a white vase.
  const vasePts = [0.0001, 0.05, 0.06, 0.055, 0.04, 0.045].map((r, i) => new THREE.Vector2(r, i * 0.04));
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 28), keep(new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.3 })));
  vase.position.set(2.45, TOP, DESK_Z - 0.05);
  scene.add(vase);
  const petal = keep(new THREE.MeshStandardMaterial({ color: 0xf6f1f4, roughness: 0.6 }));
  const stemMat = keep(new THREE.MeshStandardMaterial({ color: 0x3d4a2a, roughness: 0.7 }));
  for (let i = 0; i < 3; i++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.42, 6), stemMat);
    stem.position.set(2.45 + (i - 1) * 0.03, TOP + 0.4, DESK_Z - 0.05 + (i - 1) * 0.02);
    stem.rotation.z = (i - 1) * 0.12;
    scene.add(stem);
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), petal);
      b.scale.set(1, 0.6, 1);
      b.position.set(2.45 + (i - 1) * 0.06 + k * 0.025, TOP + 0.5 + k * 0.03 + i * 0.02, DESK_Z - 0.05);
      scene.add(b);
    }
  }

  /* Pendant globes over the desk. */
  const cable = keep(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }));
  for (const x of [-1.9, 0, 1.9]) {
    const mat = keep(glowMat(WARM));
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 18), mat);
    globe.position.set(x, YL + 2.95, DESK_Z + 0.25);
    globe.layers.set(L_GLOW);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, LH - 3.12, 6), cable);
    wire.position.set(x, YL + 3.12 + (LH - 3.12) / 2, DESK_Z + 0.25);
    scene.add(globe, wire);
    fittings.push({ z: DESK_Z + 0.25, mat, base: WARM.clone().multiplyScalar(1.3), area: "lobby" });
  }

  /* The lounge: a rug, two chairs, a table, a painting with its light, a vase of branches. */
  await pause();
  const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8), keep(new THREE.MeshStandardMaterial({ map: keep(T.rug()), roughness: 0.95 })));
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.position.set(4.2, YL + 0.006, 1.8);
  scene.add(rugMesh);
  const fabricChair = keep(new THREE.MeshStandardMaterial({ color: 0x24363a, roughness: 0.92 }));
  for (const [x, z, ry] of [
    [3.2, 1.2, 0.5],
    [5.2, 1.2, -0.5],
  ] as const) {
    const chair = new THREE.Group();
    chair.position.set(x, YL, z);
    chair.rotation.y = ry;
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.42, 0.8, 3, 0.08), fabricChair);
    seat.position.y = 0.21;
    const backRest = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.5, 0.18, 3, 0.07), fabricChair);
    backRest.position.set(0, 0.6, -0.31);
    chair.add(seat, backRest);
    chair.traverse((c) => ((c as THREE.Mesh).isMesh ? ((c.castShadow = true), (c.receiveShadow = true)) : 0));
    scene.add(chair);
  }
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 40), stone);
  table.position.set(4.2, YL + 0.44, 2.4);
  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.42, 20), m.bronze);
  tableBase.position.set(4.2, YL + 0.21, 2.4);
  scene.add(table, tableBase);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), keep(new THREE.MeshStandardMaterial({ map: keep(T.painting()), roughness: 0.85 })));
  art.rotation.y = -Math.PI / 2;
  art.position.set(LX - 0.005, YL + 2.0, -1.2);
  scene.add(art);
  const pictureMat = keep(glowMat(WARM));
  const pictureLight = new THREE.Mesh(box(0.05, 0.03, 1.2), pictureMat);
  pictureLight.position.set(LX - 0.12, YL + 3.12, -1.2);
  pictureLight.layers.set(L_GLOW);
  const washMat = keep(airMat(shared.wash, 0));
  const artWash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.8), washMat);
  artWash.rotation.y = -Math.PI / 2;
  artWash.position.set(LX - 0.01, YL + 2.2, -1.2);
  artWash.layers.set(L_AIR);
  scene.add(pictureLight, artWash);
  fittings.push({ z: -1.2, mat: pictureMat, base: WARM.clone().multiplyScalar(1.6), air: washMat, airBase: 0.5, area: "lobby" });
  const tall = [0.0001, 0.18, 0.24, 0.2, 0.12, 0.13].map((r, i) => new THREE.Vector2(r, i * 0.16));
  const urn = new THREE.Mesh(new THREE.LatheGeometry(tall, 32), keep(new THREE.MeshStandardMaterial({ color: 0x2c2a27, roughness: 0.4 })));
  urn.position.set(5.9, YL, -4.6);
  scene.add(urn);
  const branch = keep(new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8 }));
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, 1.6 + (i % 3) * 0.3, 6), branch);
    b.position.set(5.9 + Math.sin(i * 1.7) * 0.12, YL + 1.5, -4.6 + Math.cos(i * 1.3) * 0.12);
    b.rotation.set(Math.sin(i * 2.1) * 0.35, 0, Math.cos(i * 1.9) * 0.35);
    scene.add(b);
  }

  /* Light washing the wall either side of the lifts. */
  const liftWash = shared.wash;
  for (const z of [LIFT_Z - 0.95, 0.4 + 0.95, (LIFT_Z + 0.4) / 2]) {
    const wm = keep(airMat(liftWash, 0));
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 3.2), wm);
    pl.rotation.y = Math.PI / 2;
    pl.position.set(-LX + 0.01, YL + 2.3, z);
    pl.layers.set(L_AIR);
    scene.add(pl);
    fittings.push({ z, mat: keep(glowMat(WARM)), base: WARM.clone(), air: wm, airBase: 0.5, area: "lobby" });
  }

  /* Downlights grazing the walnut between the desk and the lifts, so the walk from one to the other
     passes a lit wall: a row of scallops, each under its own light. */
  {
    const z0 = LIFT_Z - 0.75;
    const z1 = LZ1 + 0.5;
    const n = Math.round((z0 - z1) / 1.3);
    const graze = keep(T.wash());
    graze.wrapS = THREE.RepeatWrapping;
    graze.repeat.set(n, 1);
    const gm = keep(airMat(graze, 0));
    const run = new THREE.Mesh(new THREE.PlaneGeometry(z0 - z1, 3.0), gm);
    run.rotation.y = Math.PI / 2;
    run.position.set(-LX + 0.012, YL + LH - 1.55, (z0 + z1) / 2);
    run.layers.set(L_AIR);
    scene.add(run);
    const dm = keep(glowMat(WARM));
    const disc = new THREE.CircleGeometry(0.055, 20).rotateX(Math.PI / 2);
    const discs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) discs.push(disc.clone().translate(-LX + 0.4, YL + LH - 0.005, z0 - ((i + 0.5) * (z0 - z1)) / n));
    const discMesh = new THREE.Mesh(mergeGeometries(discs), dm);
    discMesh.layers.set(L_GLOW);
    scene.add(discMesh);
    disc.dispose();
    fittings.push({ z: (z0 + z1) / 2, mat: dm, base: WARM.clone().multiplyScalar(2.2), air: gm, airBase: 0.42, area: "lobby" });
  }

  /* The lift the guest takes, and its neighbour. */
  const lift = buildLift(scene, { x: -LX, z: liftZ[0], y: YL, wall: LIFT_WALL }, m);
  const other = buildLift(scene, { x: -LX, z: liftZ[1], y: YL, wall: LIFT_WALL }, m);
  other.setFloor("5");

  // Where the lobby's share of the lights goes. Four, on every device: each one more is paid by every lit pixel.
  const lights = [
    [0, YL + 3.6, DESK_Z + 2.4],
    [2.5, YL + 3.8, 1.5],
    [-4.5, YL + 3.6, -1.2],
    [0, YL + 3.8, 4.0],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));

  return {
    fittings,
    sweep,
    monitor,
    monitorMat,
    passport,
    passportTex,
    scan,
    scanMat,
    lift,
    doors,
    outsideDawn,
    outsideDawnMesh: outsideD,
    lights,
    dispose() {
      disposables.forEach((d) => d.dispose());
      lift.dispose();
      other.dispose();
      Object.values(digits).forEach((t) => t.dispose());
    },
  };
}
