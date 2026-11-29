import { calculateKnobValueFromPointer } from "./calculate-knob-value-from-pointer.js";
import { calculateKnobValueFromWheel } from "./calculate-knob-value-from-wheel.js";
import { mapValueToNormalized } from "./map-value-to-normalized.js";

/**
 * @typedef {object} KnobInteractionState
 * @property {number} [value]
 * @property {number} [min]
 * @property {number} [max]
 * @property {string} [scaling]
 * @property {number} [defaultValue]
 * @property {boolean} [_isDragging]
 */

/**
 * @typedef {object} KnobInteractionCallbacks
 * @property {() => KnobInteractionState | null | undefined} [getState]
 * @property {(value: number) => void} [onValueChange]
 * @property {(value: number | undefined) => void} [onCommit]
 * @property {(defaultValue: number) => void} [onReset]
 */

/**
 * Attaches pointer drag, wheel, and double-click reset handlers to a knob control element.
 *
 * @param {HTMLElement | null | undefined} target
 * @param {KnobInteractionCallbacks} callbacks
 * @returns {() => void} Cleanup function removing all attached listeners.
 */
export function setupKnobInteraction(
  target,
  { getState, onValueChange, onCommit, onReset },
) {
  if (!target) return () => {};

  let isDragging = false;
  let startY = 0;
  let startNorm = 0;

  /** @param {PointerEvent} e */
  const handlePointerDown = (e) => {
    const state = getState?.() || {};
    isDragging = true;
    state._isDragging = true;
    startY = e.clientY;
    startNorm = mapValueToNormalized(
      state.value ?? 0,
      state.min ?? 0,
      state.max ?? 1,
      state.scaling ?? "linear",
    );
    try {
      target.setPointerCapture?.(e.pointerId);
    } catch {}
    e.preventDefault?.();
  };

  /** @param {PointerEvent} e */
  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const state = getState?.() || {};
    e.preventDefault?.();
    const nextVal = calculateKnobValueFromPointer({
      startY,
      currentY: e.clientY,
      startNorm,
      min: state.min ?? 0,
      max: state.max ?? 1,
      scaling: state.scaling ?? "linear",
      shiftKey: Boolean(e.shiftKey),
    });
    if (state.value !== nextVal) {
      onValueChange?.(nextVal);
    }
  };

  /** @param {PointerEvent} e */
  const handlePointerUp = (e) => {
    if (isDragging) {
      isDragging = false;
      const state = getState?.() || {};
      state._isDragging = false;
      try {
        if (e && e.pointerId != null) {
          target.releasePointerCapture?.(e.pointerId);
        }
      } catch {}
      onCommit?.(state.value);
    }
  };

  /** @param {MouseEvent} e */
  const handleDblClick = (e) => {
    e?.preventDefault?.();
    const state = getState?.() || {};
    const defaultVal = state.defaultValue ?? state.min ?? 0;
    onReset?.(defaultVal);
  };

  /** @param {WheelEvent} e */
  const handleWheel = (e) => {
    e.preventDefault?.();
    const state = getState?.() || {};
    const nextVal = calculateKnobValueFromWheel({
      currentValue: state.value ?? 0,
      deltaY: e.deltaY,
      min: state.min ?? 0,
      max: state.max ?? 1,
      scaling: state.scaling ?? "linear",
      shiftKey: Boolean(e.shiftKey),
    });
    if (state.value !== nextVal) {
      onValueChange?.(nextVal);
    }
  };

  target.addEventListener("pointerdown", handlePointerDown);
  target.addEventListener("pointermove", handlePointerMove);
  target.addEventListener("pointerup", handlePointerUp);
  target.addEventListener("pointercancel", handlePointerUp);
  target.addEventListener("dblclick", handleDblClick);
  target.addEventListener("wheel", handleWheel, { passive: false });

  return () => {
    target.removeEventListener?.("pointerdown", handlePointerDown);
    target.removeEventListener?.("pointermove", handlePointerMove);
    target.removeEventListener?.("pointerup", handlePointerUp);
    target.removeEventListener?.("pointercancel", handlePointerUp);
    target.removeEventListener?.("dblclick", handleDblClick);
    target.removeEventListener?.("wheel", handleWheel);
  };
}
