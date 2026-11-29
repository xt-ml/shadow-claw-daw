import { calculateTransportWheelValue } from "./calculate-transport-wheel-value.js";

/**
 * Binds non-passive mouse wheel adjustments to BPM and Swing transport inputs.
 *
 * @param {object} options
 * @param {HTMLInputElement | null} [options.bpmInput]
 * @param {HTMLInputElement | null} [options.swingInput]
 * @param {(bpm: number) => void} [options.onBpmChange]
 * @param {(swing: number) => void} [options.onSwingChange]
 * @returns {void}
 */
export function setupTransportWheelControls({
  bpmInput,
  swingInput,
  onBpmChange,
  onSwingChange,
}) {
  if (bpmInput) {
    bpmInput.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault?.();
        const curVal = Number(bpmInput.value || 120);
        const nextVal = calculateTransportWheelValue({
          currentValue: curVal,
          deltaY: e.deltaY,
          min: Number(bpmInput.min || 20),
          max: Number(bpmInput.max || 300),
          step: 1,
          shiftMultiplier: 5,
          shiftKey: Boolean(e.shiftKey),
        });
        if (curVal !== nextVal) {
          bpmInput.value = String(nextVal);
          onBpmChange?.(nextVal);
        }
      },
      { passive: false },
    );
  }

  if (swingInput) {
    swingInput.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault?.();
        const curVal = Number(swingInput.value || 0);
        const nextVal = calculateTransportWheelValue({
          currentValue: curVal,
          deltaY: e.deltaY,
          min: Number(swingInput.min || 0),
          max: Number(swingInput.max || 50),
          step: 1,
          shiftMultiplier: 5,
          shiftKey: Boolean(e.shiftKey),
        });
        if (curVal !== nextVal) {
          swingInput.value = String(nextVal);
          onSwingChange?.(nextVal);
        }
      },
      { passive: false },
    );
  }
}
