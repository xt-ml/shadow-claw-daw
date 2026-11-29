import { resolvePianoRollKeyFromPoint } from "./resolve-piano-roll-key-from-point.js";

/**
 * @typedef {object} PianoRollAuditionPointerState
 * @property {number | null} pitch
 * @property {HTMLElement | null} keyEl
 * @property {HTMLElement} downKeyEl
 */

/**
 * @typedef {object} PianoRollKeyAuditionOptions
 * @property {Document | ShadowRoot | null | undefined} [root]
 * @property {() => string | null | undefined} [getTrackId]
 * @property {(trackId: string, pitch: number, velocity: number, duration: number) => void} [previewNote]
 */

/**
 * Binds pointer glissando, click, and keyboard audition handlers for piano roll key labels.
 *
 * @param {HTMLElement | null | undefined} gridArea
 * @param {PianoRollKeyAuditionOptions} [options]
 * @returns {void}
 */
export function setupPianoRollKeyAudition(
  gridArea,
  { root, getTrackId, previewNote } = {},
) {
  if (!gridArea) return;
  /** @type {Map<number, PianoRollAuditionPointerState>} */
  const activePointers = new Map();
  /** @type {HTMLElement | null} */
  let suppressClickKey = null;

  /**
   * @param {HTMLElement | null | undefined} keyEl
   * @param {boolean} pressed
   */
  const setKeyPressed = (keyEl, pressed) => {
    keyEl?.setAttribute?.("aria-pressed", pressed ? "true" : "false");
  };

  /** @param {HTMLElement | null} targetKeyEl */
  const isKeyHeldByAnyPointer = (targetKeyEl) => {
    if (!targetKeyEl) return false;
    for (const state of activePointers.values()) {
      if (state.keyEl === targetKeyEl) return true;
    }
    return false;
  };

  /** @param {number | null} pitch */
  const audition = (pitch) => {
    const trackId = getTrackId?.();
    if (!trackId || typeof pitch !== "number" || !Number.isFinite(pitch))
      return;
    previewNote?.(trackId, pitch, 0.85, 240);
  };

  /**
   * @param {PointerEvent} e
   * @param {{ isCancel?: boolean }} [opts]
   */
  const endPointer = (e, { isCancel = false } = {}) => {
    const state = activePointers.get(e.pointerId);
    if (!state) return;
    activePointers.delete(e.pointerId);
    if (state.keyEl && !isKeyHeldByAnyPointer(state.keyEl)) {
      setKeyPressed(state.keyEl, false);
    }
    if (
      (isCancel || state.keyEl !== state.downKeyEl) &&
      suppressClickKey === state.downKeyEl
    ) {
      suppressClickKey = null;
    }
  };

  gridArea.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const keyEl = /** @type {HTMLElement | null} */ (
      /** @type {Element | null} */ (e.target)?.closest?.(
        ".pr-key[data-pitch]",
      ) ?? null
    );
    if (!keyEl) return;
    const pitch = Number(keyEl.dataset.pitch);
    if (!Number.isFinite(pitch)) return;

    if (typeof keyEl.setPointerCapture === "function") {
      try {
        keyEl.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
    activePointers.set(e.pointerId, { pitch, keyEl, downKeyEl: keyEl });
    suppressClickKey = keyEl;
    setKeyPressed(keyEl, true);
    audition(pitch);
  });

  gridArea.addEventListener("pointermove", (e) => {
    const state = activePointers.get(e.pointerId);
    if (!state) return;
    if (
      e.pointerType === "mouse" &&
      typeof e.buttons === "number" &&
      e.buttons === 0
    ) {
      endPointer(e, { isCancel: true });
      return;
    }
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;

    const nextKey = resolvePianoRollKeyFromPoint(root, e.clientX, e.clientY);
    const rawPitch = nextKey ? Number(nextKey.dataset.pitch) : null;
    const newPitch =
      rawPitch !== null && Number.isFinite(rawPitch) ? rawPitch : null;
    const newKeyEl = newPitch !== null ? nextKey : null;
    if (newPitch === state.pitch && newKeyEl === state.keyEl) return;

    const prevKeyEl = state.keyEl;
    state.pitch = newPitch;
    state.keyEl = newKeyEl;
    if (
      prevKeyEl &&
      prevKeyEl !== newKeyEl &&
      !isKeyHeldByAnyPointer(prevKeyEl)
    ) {
      setKeyPressed(prevKeyEl, false);
    }
    if (newKeyEl) {
      setKeyPressed(newKeyEl, true);
      audition(newPitch);
    }
  });

  gridArea.addEventListener("pointerup", (e) =>
    endPointer(e, { isCancel: false }),
  );
  gridArea.addEventListener("pointercancel", (e) =>
    endPointer(e, { isCancel: true }),
  );
  gridArea.addEventListener("lostpointercapture", (ev) =>
    endPointer(/** @type {PointerEvent} */ (ev), { isCancel: true }),
  );

  gridArea.addEventListener("click", (e) => {
    const keyEl = /** @type {HTMLElement | null} */ (
      /** @type {Element | null} */ (e.target)?.closest?.(
        ".pr-key[data-pitch]",
      ) ?? null
    );
    if (!keyEl) return;
    if (suppressClickKey === keyEl) {
      suppressClickKey = null;
      return;
    }
    e.preventDefault?.();
    const pitch = Number(keyEl.dataset.pitch);
    audition(pitch);
  });

  gridArea.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const keyEl = /** @type {HTMLElement | null} */ (
      /** @type {Element | null} */ (e.target)?.closest?.(
        ".pr-key[data-pitch]",
      ) ?? null
    );
    if (!keyEl) return;
    e.preventDefault?.();
    const pitch = Number(keyEl.dataset.pitch);
    audition(pitch);
  });
}
