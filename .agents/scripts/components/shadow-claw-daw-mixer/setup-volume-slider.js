/** @import { DawSliderElement } from "../types.js" */

import { calculateSliderValueFromPointer } from "./calculate-slider-value-from-pointer.js";
import { calculateSliderValueFromWheel } from "./calculate-slider-value-from-wheel.js";

/**
 * @typedef {object} VolumeSliderCallbacks
 * @property {(value: number) => void} [onVolumeChange]
 * @property {(value: number) => void} [onVolumeCommit]
 * @property {() => void} [onReset]
 */

/**
 * Binds pointer drag, wheel scrolling, input/change, and double-click reset to a volume slider.
 *
 * @param {(HTMLInputElement & { _isDragging?: boolean }) | DawSliderElement | null | undefined} slider
 * @param {VolumeSliderCallbacks} callbacks
 * @returns {void}
 */
export function setupVolumeSlider(
  slider,
  { onVolumeChange, onVolumeCommit, onReset },
) {
  if (!slider) return;

  /** @param {Event} ev */
  const handlePointerDown = (ev) => {
    const e = /** @type {PointerEvent} */ (ev);
    slider._isDragging = true;
    try {
      slider.setPointerCapture?.(e.pointerId);
    } catch {}
    try {
      slider.focus?.();
    } catch {}

    const rect = slider.getBoundingClientRect?.() || null;
    const nextVal = calculateSliderValueFromPointer({
      clientY: e.clientY,
      rect,
      min: Number(slider.min || 0),
      max: Number(slider.max || 100),
    });
    slider.value = String(nextVal);
    onVolumeChange?.(nextVal);
    e.preventDefault?.();
  };

  /** @param {Event} ev */
  const handlePointerMove = (ev) => {
    if (!slider._isDragging) return;
    const e = /** @type {PointerEvent} */ (ev);
    const rect = slider.getBoundingClientRect?.() || null;
    const nextVal = calculateSliderValueFromPointer({
      clientY: e.clientY,
      rect,
      min: Number(slider.min || 0),
      max: Number(slider.max || 100),
    });
    if (Number(slider.value) !== nextVal) {
      slider.value = String(nextVal);
      onVolumeChange?.(nextVal);
    }
  };

  /** @param {Event} ev */
  const handlePointerUp = (ev) => {
    const e = /** @type {PointerEvent} */ (ev);
    if (slider._isDragging) {
      slider._isDragging = false;
      try {
        slider.releasePointerCapture?.(e.pointerId);
      } catch {}
      onVolumeCommit?.(Number(slider.value));
    }
  };

  /** @param {Event} ev */
  const handleWheel = (ev) => {
    const e = /** @type {WheelEvent} */ (ev);
    e.preventDefault?.();
    const curVal = Number(slider.value || 0);
    const nextVal = calculateSliderValueFromWheel({
      currentValue: curVal,
      deltaY: e.deltaY,
      min: Number(slider.min || 0),
      max: Number(slider.max || 100),
      step: 2,
      shiftKey: Boolean(e.shiftKey),
    });
    if (curVal !== nextVal) {
      slider.value = String(nextVal);
      onVolumeChange?.(nextVal);
    }
  };

  /** @param {Event} e */
  const handleInput = (e) => {
    if (slider._isDragging) return;
    const target = /** @type {HTMLInputElement | null} */ (e.target);
    const val = Number(target?.value);
    onVolumeChange?.(val);
  };

  /** @param {Event} e */
  const handleChange = (e) => {
    if (slider._isDragging) return;
    const target = /** @type {HTMLInputElement | null} */ (e.target);
    const val = Number(target?.value);
    onVolumeCommit?.(val);
  };

  const handleDblClick = () => {
    onReset?.();
  };

  slider.addEventListener("pointerdown", handlePointerDown);
  slider.addEventListener("pointermove", handlePointerMove);
  slider.addEventListener("pointerup", handlePointerUp);
  slider.addEventListener("pointercancel", handlePointerUp);
  slider.addEventListener("wheel", handleWheel, { passive: false });
  slider.addEventListener("input", handleInput);
  slider.addEventListener("change", handleChange);
  slider.addEventListener("dblclick", handleDblClick);
}
