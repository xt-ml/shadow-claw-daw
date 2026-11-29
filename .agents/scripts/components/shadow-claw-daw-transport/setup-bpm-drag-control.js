import { calculateBpmDragValue } from "./calculate-bpm-drag-value.js";

/**
 * Attaches vertical pointer drag scrubbing to a BPM input or container element.
 *
 * @param {object} options
 * @param {HTMLInputElement | null} options.bpmInput
 * @param {HTMLElement | null} [options.bpmContainer]
 * @param {(bpm: number) => void} [options.onBpmChange]
 * @param {number} [options.pixelsPerUnit=2]
 * @returns {() => void} Cleanup function
 */
export function setupBpmDragControl({
  bpmInput,
  bpmContainer,
  onBpmChange,
  pixelsPerUnit = 2,
}) {
  if (!bpmInput) return () => {};
  const target = bpmContainer || bpmInput;

  let isDragging = false;
  let startY = 0;
  let startBpm = Number(bpmInput.value || 120);
  let hasMoved = false;

  /** @param {PointerEvent} e */
  const handlePointerDown = (e) => {
    isDragging = true;
    hasMoved = false;
    startY = e.clientY;
    startBpm = Number(bpmInput.value || 120);
    try {
      target.setPointerCapture?.(e.pointerId);
    } catch {}
  };

  /** @param {PointerEvent} e */
  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const deltaY = startY - e.clientY;
    if (Math.abs(deltaY) >= 2) {
      hasMoved = true;
    }
    if (hasMoved) {
      e.preventDefault?.();
      const min = Number(bpmInput.min || 20);
      const max = Number(bpmInput.max || 300);
      const nextBpm = calculateBpmDragValue({
        startY,
        currentY: e.clientY,
        startValue: startBpm,
        min,
        max,
        pixelsPerUnit,
        shiftKey: Boolean(e.shiftKey),
      });
      if (Number(bpmInput.value) !== nextBpm) {
        bpmInput.value = String(nextBpm);
        onBpmChange?.(nextBpm);
      }
    }
  };

  /** @param {PointerEvent} e */
  const handlePointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    try {
      target.releasePointerCapture?.(e.pointerId);
    } catch {}
    if (hasMoved) {
      e.preventDefault?.();
      bpmInput.blur?.();
    } else {
      bpmInput.focus?.();
      bpmInput.select?.();
    }
  };

  target.addEventListener("pointerdown", handlePointerDown);
  target.addEventListener("pointermove", handlePointerMove);
  target.addEventListener("pointerup", handlePointerUp);
  target.addEventListener("pointercancel", handlePointerUp);

  return () => {
    target.removeEventListener("pointerdown", handlePointerDown);
    target.removeEventListener("pointermove", handlePointerMove);
    target.removeEventListener("pointerup", handlePointerUp);
    target.removeEventListener("pointercancel", handlePointerUp);
  };
}
