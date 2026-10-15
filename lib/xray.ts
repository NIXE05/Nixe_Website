/**
 * X-ray mode: the whole site flips into its own blueprint.
 *
 * Contract shared by the X-ray layer (components/xray/*, which owns the
 * trigger, the transition and the styles) and anything that must change
 * itself when the site is X-rayed (the 3D hero renders in pure wireframe).
 *
 *   - `html.xray` is present while X-ray is on.
 *   - `XRAY_EVENT` fires on window with `detail: { on: boolean }` on every change.
 *     `detail.origin` is where the wipe starts (viewport px), when there is one.
 *   - The class and the event change together, inside the transition's update,
 *     so a listener that redraws itself is already redrawn when the wipe opens.
 *   - `[data-xray-skip]` opts a subtree out of the X-ray restyling (filters,
 *     outlines, recolouring). For things that draw their own X-ray state.
 *   - `[data-xray-name="…"]` on a plate names its sheet in the title block
 *     (otherwise its SectionHead rail, then its id).
 *   - `[data-xray-dup]` hides an element while X-ray is on. Lens drawings are
 *     laid over their whole stage in X-ray; a note that only restates a size
 *     the measuring layer already draws can opt out with it.
 *
 * Only the X-ray layer should call `setXray`; everything else listens.
 */
export const XRAY_EVENT = "nixe:xray";
export const XRAY_CLASS = "xray";

export type XrayDetail = { on: boolean; origin?: { x: number; y: number } };

export function isXray(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains(XRAY_CLASS);
}

/** Subscribe to X-ray changes. Returns an unsubscribe function. */
export function onXray(cb: (on: boolean, detail: XrayDetail) => void): () => void {
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<XrayDetail>).detail;
    cb(detail.on, detail);
  };
  window.addEventListener(XRAY_EVENT, handler);
  return () => window.removeEventListener(XRAY_EVENT, handler);
}

/**
 * Flip the class and announce it. No transition here: the layer wraps this in
 * a View Transition when it can. A no-op when nothing changes.
 */
export function setXray(on: boolean, origin?: { x: number; y: number }): void {
  if (typeof document === "undefined") return;
  if (isXray() === on) return;
  document.documentElement.classList.toggle(XRAY_CLASS, on);
  window.dispatchEvent(
    new CustomEvent<XrayDetail>(XRAY_EVENT, { detail: { on, origin } }),
  );
}
