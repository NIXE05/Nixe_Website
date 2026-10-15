/**
 * X-ray mode: the whole site flips into its own blueprint.
 *
 * Contract shared by the X-ray layer (components/xray/*, which owns the
 * trigger, the transition and the styles) and anything that must change
 * itself when the site is X-rayed (the 3D hero renders in pure wireframe).
 *
 *   - `html.xray` is present while X-ray is on.
 *   - `XRAY_EVENT` fires on window with `detail: { on: boolean }` on every change.
 */
export const XRAY_EVENT = "nixe:xray";

export type XrayDetail = { on: boolean };

export function isXray(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("xray");
}

/** Subscribe to X-ray changes. Returns an unsubscribe function. */
export function onXray(cb: (on: boolean) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<XrayDetail>).detail.on);
  window.addEventListener(XRAY_EVENT, handler);
  return () => window.removeEventListener(XRAY_EVENT, handler);
}
