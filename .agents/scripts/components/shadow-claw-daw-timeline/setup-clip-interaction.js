/** @import { DawAudioClip } from "../../types.js" */

import { calculateClipDragPosition } from "./calculate-clip-drag-position.js";
import { calculateClipFadeHandleDrag } from "./calculate-clip-fade-handle-drag.js";
import { calculateClipKeyboardNudge } from "./calculate-clip-keyboard-nudge.js";
import { calculateClipResize } from "./calculate-clip-resize.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";

/**
 * Binds pointer dragging (move), edge resizing (trim), fade handles, and keyboard accessibility
 * on a timeline audio clip element.
 *
 * @param {Object} options
 * @param {HTMLElement} options.clipEl
 * @param {HTMLElement | null} [options.laneEl]
 * @param {Partial<DawAudioClip> & { id: string, name?: string, time?: number, duration?: number, offset?: number, fadeIn?: number, fadeOut?: number }} options.clip
 * @param {string} options.trackId
 * @param {number} [options.totalBeats=16]
 * @param {number} [options.bpm=120]
 * @param {"beat" | "bar" | "off" | "none" | string} [options.snapMode="beat"]
 * @param {number} [options.beatsPerBar=4]
 * @param {number} [options.snapThresholdPx=10]
 * @param {(patch: Record<string, any>) => void} [options.onUpdate]
 * @param {() => void} [options.onRemove]
 * @param {(splitBeat: number) => void} [options.onSplit]
 * @param {() => void} [options.onDuplicate]
 * @param {(fadePatch: { fadeIn?: number, fadeOut?: number }) => void} [options.onFadeChange]
 * @param {() => void} [options.onMuteToggle]
 * @param {() => number | null} [options.getPlayheadBeat]
 * @returns {() => void} Cleanup function
 */
export function setupClipInteraction({
  clipEl,
  laneEl,
  clip,
  trackId,
  totalBeats = 16,
  bpm = 120,
  snapMode = "beat",
  beatsPerBar = 4,
  snapThresholdPx = 10,
  onUpdate,
  onRemove,
  onSplit,
  onDuplicate,
  onFadeChange,
  onMuteToggle,
  getPlayheadBeat,
}) {
  if (!clipEl) return () => {};

  let isInteracting = false;
  /** @type {"fade-in" | "fade-out" | "resize-left" | "resize-right" | "move" | null} */
  let interactionMode = null;
  let startX = 0;
  let hasMoved = false;
  let startBeat = Number(clip.time || 0);
  let startDuration = Number(clip.duration || 4);
  let startOffset = Number(clip.offset || 0);
  let startFadeIn = Number(clip.fadeIn || 0);
  let startFadeOut = Number(clip.fadeOut || 0);

  const snapGrid = snapMode === "bar" ? beatsPerBar : 1;
  const effectiveSnapMode =
    snapMode === "off" || snapMode === "none" ? "none" : "magnetic";

  const getLaneWidth = () => {
    if (laneEl && typeof laneEl.getBoundingClientRect === "function") {
      const rect = laneEl.getBoundingClientRect();
      if (rect.width > 0) return rect.width;
    }
    return 400;
  };

  const getClipWidthPx = () => {
    if (typeof clipEl.getBoundingClientRect === "function") {
      const rect = clipEl.getBoundingClientRect();
      if (rect.width > 0) return rect.width;
    }
    return Math.max(
      20,
      (startDuration / Math.max(1, totalBeats)) * getLaneWidth(),
    );
  };

  const clipDurSec = (Number(clip.duration || 4) * 60) / (Number(bpm) || 120);

  /** @param {PointerEvent} e */
  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation?.();
    const target = /** @type {Element | null} */ (e.target);
    const isFadeInHandle = target?.closest?.(
      ".scdaw-timeline__fade-handle--in",
    );
    const isFadeOutHandle = target?.closest?.(
      ".scdaw-timeline__fade-handle--out",
    );
    const isLeftHandle = target?.closest?.(
      ".scdaw-timeline__clip-handle--left",
    );
    const isRightHandle = target?.closest?.(
      ".scdaw-timeline__clip-handle--right",
    );

    if (isFadeInHandle) {
      interactionMode = "fade-in";
    } else if (isFadeOutHandle) {
      interactionMode = "fade-out";
    } else if (isLeftHandle) {
      interactionMode = "resize-left";
    } else if (isRightHandle) {
      interactionMode = "resize-right";
    } else {
      interactionMode = "move";
    }

    isInteracting = true;
    hasMoved = false;
    startX = e.clientX;
    startBeat = Number(clip.time || 0);
    startDuration = Number(clip.duration || 4);
    startOffset = Number(clip.offset || 0);
    startFadeIn = Number(clip.fadeIn || 0);
    startFadeOut = Number(clip.fadeOut || 0);

    try {
      clipEl.setPointerCapture?.(e.pointerId);
    } catch {}

    clipEl.classList.add(
      interactionMode === "move"
        ? "scdaw-timeline__clip--dragging"
        : "scdaw-timeline__clip--resizing",
    );
  };

  /** @param {PointerEvent} e */
  const onPointerMove = (e) => {
    if (!isInteracting) return;
    const deltaX = e.clientX - startX;
    if (Math.abs(deltaX) >= 2) {
      hasMoved = true;
    }
    if (!hasMoved) return;

    e.preventDefault?.();
    const laneWidth = getLaneWidth();

    if (interactionMode === "fade-in" || interactionMode === "fade-out") {
      const nextFade = calculateClipFadeHandleDrag({
        edge: interactionMode,
        deltaX,
        clipWidthPx: getClipWidthPx(),
        clipDurSec,
        currentFadeSec:
          interactionMode === "fade-in" ? startFadeIn : startFadeOut,
        otherFadeSec:
          interactionMode === "fade-in" ? startFadeOut : startFadeIn,
        shiftKey: Boolean(e.shiftKey),
      });
      const sel =
        interactionMode === "fade-in"
          ? ".scdaw-timeline__fade-handle--in"
          : ".scdaw-timeline__fade-handle--out";
      const hEl = clipEl.querySelector?.(sel);
      hEl?.setAttribute?.("aria-valuenow", String(nextFade));
      return;
    }

    if (interactionMode === "move") {
      const nextTime = calculateClipDragPosition({
        startBeat,
        deltaX,
        laneWidth,
        totalBeats,
        snap: snapGrid,
        snapMode: effectiveSnapMode,
        snapThresholdPx,
        shiftKey: Boolean(e.shiftKey),
      });
      const leftPct = (nextTime / totalBeats) * 100;
      clipEl.style.left = `${leftPct}%`;
      clipEl.setAttribute("aria-valuenow", String(nextTime));
      clipEl.title = `${clip.name} (Beat ${(nextTime + 1).toFixed(2)}, ${clip.duration} beats)`;
    } else if (interactionMode === "resize-right") {
      const res = calculateClipResize({
        startTime: startBeat,
        startDuration,
        startOffset,
        deltaX,
        laneWidth,
        totalBeats,
        edge: "right",
        bpm,
        snap: snapGrid,
        snapMode: effectiveSnapMode,
        snapThresholdPx,
        shiftKey: Boolean(e.shiftKey),
      });
      const widthPct = (res.duration / totalBeats) * 100;
      clipEl.style.width = `${widthPct}%`;
      clipEl.setAttribute("aria-valuenow", String(res.duration));
      clipEl.title = `${clip.name} (Beat ${(startBeat + 1).toFixed(2)}, ${res.duration.toFixed(2)} beats)`;
    } else if (interactionMode === "resize-left") {
      const res = calculateClipResize({
        startTime: startBeat,
        startDuration,
        startOffset,
        deltaX,
        laneWidth,
        totalBeats,
        edge: "left",
        bpm,
        snap: snapGrid,
        snapMode: effectiveSnapMode,
        snapThresholdPx,
        shiftKey: Boolean(e.shiftKey),
      });
      const leftPct = (res.time / totalBeats) * 100;
      const widthPct = (res.duration / totalBeats) * 100;
      clipEl.style.left = `${leftPct}%`;
      clipEl.style.width = `${widthPct}%`;
      clipEl.setAttribute("aria-valuenow", String(res.time));
      clipEl.title = `${clip.name} (Beat ${(res.time + 1).toFixed(2)}, ${res.duration.toFixed(2)} beats)`;
    }
  };

  /** @param {PointerEvent} e */
  const onPointerUp = (e) => {
    if (!isInteracting) return;
    isInteracting = false;
    clipEl.classList.remove(
      "scdaw-timeline__clip--dragging",
      "scdaw-timeline__clip--resizing",
    );
    try {
      clipEl.releasePointerCapture?.(e.pointerId);
    } catch {}

    if (hasMoved) {
      e.preventDefault?.();
      const deltaX = e.clientX - startX;
      const laneWidth = getLaneWidth();

      if (interactionMode === "fade-in") {
        const fadeIn = calculateClipFadeHandleDrag({
          edge: "fade-in",
          deltaX,
          clipWidthPx: getClipWidthPx(),
          clipDurSec,
          currentFadeSec: startFadeIn,
          otherFadeSec: startFadeOut,
          shiftKey: Boolean(e.shiftKey),
        });
        if (fadeIn !== startFadeIn) {
          onFadeChange?.({ fadeIn });
        }
      } else if (interactionMode === "fade-out") {
        const fadeOut = calculateClipFadeHandleDrag({
          edge: "fade-out",
          deltaX,
          clipWidthPx: getClipWidthPx(),
          clipDurSec,
          currentFadeSec: startFadeOut,
          otherFadeSec: startFadeIn,
          shiftKey: Boolean(e.shiftKey),
        });
        if (fadeOut !== startFadeOut) {
          onFadeChange?.({ fadeOut });
        }
      } else if (interactionMode === "move") {
        const nextTime = calculateClipDragPosition({
          startBeat,
          deltaX,
          laneWidth,
          totalBeats,
          snap: snapGrid,
          snapMode: effectiveSnapMode,
          snapThresholdPx,
          shiftKey: Boolean(e.shiftKey),
        });
        if (nextTime !== startBeat) {
          onUpdate?.({ time: nextTime });
        }
      } else if (interactionMode === "resize-right") {
        const res = calculateClipResize({
          startTime: startBeat,
          startDuration,
          startOffset,
          deltaX,
          laneWidth,
          totalBeats,
          edge: "right",
          bpm,
          snap: snapGrid,
          snapMode: effectiveSnapMode,
          snapThresholdPx,
          shiftKey: Boolean(e.shiftKey),
        });
        if (res.duration !== startDuration) {
          onUpdate?.({ duration: res.duration });
        }
      } else if (interactionMode === "resize-left") {
        const res = calculateClipResize({
          startTime: startBeat,
          startDuration,
          startOffset,
          deltaX,
          laneWidth,
          totalBeats,
          edge: "left",
          bpm,
          snap: snapGrid,
          snapMode: effectiveSnapMode,
          snapThresholdPx,
          shiftKey: Boolean(e.shiftKey),
        });
        if (res.time !== startBeat || res.duration !== startDuration) {
          onUpdate?.({
            time: res.time,
            duration: res.duration,
            offset: res.offset,
          });
        }
      }
    }
  };

  /** @param {KeyboardEvent} e */
  const onKeyDown = (e) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault?.();
      e.stopPropagation?.();
      if (typeof onRemove === "function") {
        onRemove();
      } else if (
        typeof scdaw !== "undefined" &&
        typeof scdaw.sendCommand === "function"
      ) {
        scdaw.sendCommand("remove_audio_clip", { trackId, clipId: clip.id });
      }
      return;
    }

    const target = /** @type {Element | null} */ (e.target);
    const isFadeInHandle = target?.closest?.(
      ".scdaw-timeline__fade-handle--in",
    );
    const isFadeOutHandle = target?.closest?.(
      ".scdaw-timeline__fade-handle--out",
    );
    const isLeftHandle = target?.closest?.(
      ".scdaw-timeline__clip-handle--left",
    );
    const isRightHandle = target?.closest?.(
      ".scdaw-timeline__clip-handle--right",
    );

    if (isFadeInHandle || isFadeOutHandle) {
      const step = e.shiftKey ? 0.05 : 0.25;
      let delta = 0;
      if (e.key === "ArrowRight") delta = isFadeInHandle ? step : -step;
      else if (e.key === "ArrowLeft") delta = isFadeInHandle ? -step : step;
      else return;

      e.preventDefault?.();
      e.stopPropagation?.();
      const curIn = Number(clip.fadeIn || 0);
      const curOut = Number(clip.fadeOut || 0);
      if (isFadeInHandle) {
        const nextIn = Math.max(
          0,
          Math.min(Math.max(0, clipDurSec - curOut), curIn + delta),
        );
        onFadeChange?.({ fadeIn: Number(nextIn.toFixed(3)) });
      } else {
        const nextOut = Math.max(
          0,
          Math.min(Math.max(0, clipDurSec - curIn), curOut + delta),
        );
        onFadeChange?.({ fadeOut: Number(nextOut.toFixed(3)) });
      }
      return;
    }

    if (!e.metaKey && !e.ctrlKey && !e.altKey) {
      const lowerKey = String(e.key || "").toLowerCase();
      if (lowerKey === "s" && typeof onSplit === "function") {
        e.preventDefault?.();
        e.stopPropagation?.();
        const cStart = Number(clip.time || 0);
        const cEnd = cStart + Number(clip.duration || 4);
        const playhead =
          typeof getPlayheadBeat === "function" ? getPlayheadBeat() : null;
        const splitBeat =
          playhead !== null &&
          playhead > cStart + 0.05 &&
          playhead < cEnd - 0.05
            ? Number(playhead.toFixed(3))
            : Number((cStart + Number(clip.duration || 4) / 2).toFixed(3));
        onSplit(splitBeat);
        return;
      }
      if (lowerKey === "d" && typeof onDuplicate === "function") {
        e.preventDefault?.();
        e.stopPropagation?.();
        onDuplicate();
        return;
      }
      if (lowerKey === "m" && typeof onMuteToggle === "function") {
        e.preventDefault?.();
        e.stopPropagation?.();
        onMuteToggle();
        return;
      }
    }

    if (isLeftHandle) {
      const step = e.shiftKey ? 0.25 : 1;
      let deltaBeats = 0;
      if (e.key === "ArrowRight") deltaBeats = step;
      else if (e.key === "ArrowLeft") deltaBeats = -step;
      else return;

      e.preventDefault?.();
      e.stopPropagation?.();
      const currentLaneWidth = getLaneWidth();
      const pixelsPerBeat = currentLaneWidth / totalBeats;
      const res = calculateClipResize({
        startTime: Number(clip.time || 0),
        startDuration: Number(clip.duration || 4),
        startOffset: Number(clip.offset || 0),
        deltaX: deltaBeats * pixelsPerBeat,
        laneWidth: currentLaneWidth,
        totalBeats,
        edge: "left",
        bpm,
        shiftKey: Boolean(e.shiftKey),
      });
      onUpdate?.(res);
      return;
    }

    if (isRightHandle) {
      const step = e.shiftKey ? 0.25 : 1;
      let deltaBeats = 0;
      if (e.key === "ArrowRight") deltaBeats = step;
      else if (e.key === "ArrowLeft") deltaBeats = -step;
      else return;

      e.preventDefault?.();
      e.stopPropagation?.();
      const currentLaneWidth = getLaneWidth();
      const pixelsPerBeat = currentLaneWidth / totalBeats;
      const res = calculateClipResize({
        startTime: Number(clip.time || 0),
        startDuration: Number(clip.duration || 4),
        startOffset: Number(clip.offset || 0),
        deltaX: deltaBeats * pixelsPerBeat,
        laneWidth: currentLaneWidth,
        totalBeats,
        edge: "right",
        shiftKey: Boolean(e.shiftKey),
      });
      onUpdate?.({ duration: res.duration });
      return;
    }

    const nudge = calculateClipKeyboardNudge({
      currentBeat: Number(clip.time || 0),
      currentDuration: Number(clip.duration || 4),
      key: e.key,
      shiftKey: Boolean(e.shiftKey),
      altKey: Boolean(e.altKey),
      totalBeats,
    });

    if (nudge) {
      e.preventDefault?.();
      e.stopPropagation?.();
      if (nudge.action === "move" && nudge.time !== undefined) {
        onUpdate?.({ time: nudge.time });
      } else if (nudge.action === "resize" && nudge.duration !== undefined) {
        onUpdate?.({ duration: nudge.duration });
      }
    }
  };

  clipEl.addEventListener("pointerdown", onPointerDown);
  clipEl.addEventListener("pointermove", onPointerMove);
  clipEl.addEventListener("pointerup", onPointerUp);
  clipEl.addEventListener("pointercancel", onPointerUp);
  clipEl.addEventListener("keydown", onKeyDown);

  return () => {
    clipEl.removeEventListener("pointerdown", onPointerDown);
    clipEl.removeEventListener("pointermove", onPointerMove);
    clipEl.removeEventListener("pointerup", onPointerUp);
    clipEl.removeEventListener("pointercancel", onPointerUp);
    clipEl.removeEventListener("keydown", onKeyDown);
  };
}
