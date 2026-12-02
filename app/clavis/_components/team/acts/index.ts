import * as THREE from "three";

/** The acts and their one WebGL renderer, loaded together when the stage nears (team/Crafts.tsx). */
export { arriving } from "./arriving.ts";
export { connected } from "./connected.ts";
export { decrypted } from "./decrypted.ts";
export { generated } from "./generated.ts";

export function glRenderer(canvas: HTMLCanvasElement) {
  try {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    r.setClearColor(0x000000, 0);
    return r;
  } catch {
    return null;
  }
}
