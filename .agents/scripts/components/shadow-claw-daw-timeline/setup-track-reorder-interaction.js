import { calculateTrackReorderIndex } from "./calculate-track-reorder-index.js";

/**
 * Binds touch-friendly, mobile-first pointer dragging and keyboard accessibility
 * on a timeline track reorder grab handle.
 *
 * @param {Object} options
 * @param {HTMLElement} options.handleEl
 * @param {HTMLElement} options.trackRowEl
 * @param {string} [options.trackId]
 * @param {number} options.index
 * @param {number} options.totalTracks
 * @param {number} [options.rowHeight=48]
 * @param {(targetIndex: number) => void} options.onReorder
 * @returns {() => void} Cleanup function
 */
export function setupTrackReorderInteraction({
  handleEl,
  trackRowEl,
  trackId: _trackId,
  index,
  totalTracks,
  rowHeight = 48,
  onReorder,
}) {
  if (!handleEl) return () => {};

  let isDragging = false;
  let startY = 0;
  let targetIndex = index;

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation?.();
    isDragging = true;
    startY = e.clientY;
    targetIndex = index;

    try {
      handleEl.setPointerCapture?.(e.pointerId);
    } catch {}

    trackRowEl?.classList?.add("scdaw-timeline__track--reordering");
    if (trackRowEl?.style) {
      trackRowEl.style.zIndex = "10";
    }
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    e.preventDefault?.();
    const deltaY = e.clientY - startY;
    if (trackRowEl?.style) {
      trackRowEl.style.transform = `translateY(${deltaY}px)`;
    }
    targetIndex = calculateTrackReorderIndex({
      currentIndex: index,
      deltaY,
      rowHeight: trackRowEl?.getBoundingClientRect?.()?.height || rowHeight,
      totalTracks,
    });
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    trackRowEl?.classList?.remove("scdaw-timeline__track--reordering");
    if (trackRowEl?.style) {
      trackRowEl.style.transform = "";
      trackRowEl.style.zIndex = "";
    }

    try {
      handleEl.releasePointerCapture?.(e.pointerId);
    } catch {}

    if (targetIndex !== index && typeof onReorder === "function") {
      onReorder(targetIndex);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault?.();
      e.stopPropagation?.();
      if (index > 0 && typeof onReorder === "function") {
        onReorder(index - 1);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault?.();
      e.stopPropagation?.();
      if (index < totalTracks - 1 && typeof onReorder === "function") {
        onReorder(index + 1);
      }
    }
  };

  handleEl.addEventListener("pointerdown", onPointerDown);
  handleEl.addEventListener("pointermove", onPointerMove);
  handleEl.addEventListener("pointerup", onPointerUp);
  handleEl.addEventListener("pointercancel", onPointerUp);
  handleEl.addEventListener("keydown", onKeyDown);

  return () => {
    handleEl.removeEventListener("pointerdown", onPointerDown);
    handleEl.removeEventListener("pointermove", onPointerMove);
    handleEl.removeEventListener("pointerup", onPointerUp);
    handleEl.removeEventListener("pointercancel", onPointerUp);
    handleEl.removeEventListener("keydown", onKeyDown);
  };
}
