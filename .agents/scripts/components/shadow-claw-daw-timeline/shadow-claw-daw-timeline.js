/** @import { DawAudioClip, DawProject, DawTrack } from "../../types.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { PPQN } from "../../shadow-claw-daw/ppqn.js";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { calculateProjectBarsFromDrag } from "./calculate-project-bars-from-drag.js";
import { calculateTimelineSeekPpqn } from "./calculate-timeline-seek-ppqn.js";
import { computeClipOverlapLayout } from "./compute-clip-overlap-layout.js";
import { computeLabelLayout } from "./compute-label-layout.js";
import { computeProjectTotalPulses } from "../../shadow-claw-daw/compute-project-total-pulses.js";
import { computeTimelineTicks } from "./compute-timeline-ticks.js";
import { computeWaveformPeaks } from "../../shadow-claw-daw-recorder/compute-waveform-peaks.js";
import { effect } from "shadow-claw/signals";
import { extractDroppedAudioFiles } from "./extract-dropped-audio-files.js";
import { renderClipFadeOverlaySvg } from "./render-clip-fade-overlay-svg.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { setupClipInteraction } from "./setup-clip-interaction.js";
import { setupTrackReorderInteraction } from "./setup-track-reorder-interaction.js";

/**
 * Audio clip with optional legacy sample/muted fields.
 *
 * @typedef {DawAudioClip & { sample?: string, muted?: boolean }} TimelineAudioClip
 */

/**
 * Track with optional legacy armed/clips fields.
 *
 * @typedef {DawTrack & { armed?: boolean, clips?: any[] }} TimelineTrack
 */

/**
 * Arrangement timeline custom element displaying ruler, labels, tracks, audio clips, and automation lanes.
 */
export class ShadowClawDawTimeline extends BaseElement {
  /**
   * Creates a `<shadow-claw-daw-timeline>` element and initializes timeline state.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {number | null} */
    this._rafId = null;
    /** @type {Set<string>} */
    this._expandedAutomation = new Set();
    /** @type {Map<string, string>} */
    this._selectedAutoParam = new Map();
    /** @type {string} */
    this._snapMode = "beat";
    /** @type {string | null} */
    this._lastRenderSignature = null;
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Renders the timeline, starts playhead loop, and subscribes to reactive project updates.
   *
   * @returns {void}
   */
  connectedCallback() {
    this._lastRenderSignature = null;
    this.render();
    this._startPlayheadLoop();
    this._dispose = effect(() => {
      const p = scdaw.project.get();
      const sel = scdaw.selectedTrackId?.get();
      scdaw.liveRevision?.get?.();
      const sig = this._computeRenderSignature(p, sel ?? null);
      if (sig !== this._lastRenderSignature) {
        this.render();
      } else {
        this._syncTrackCounts(p);
      }
    });
  }

  /**
   * Updates track note/clip count badges in-place when layout signature is unchanged.
   *
   * @param {DawProject | null | undefined} p
   * @returns {void}
   */
  _syncTrackCounts(p) {
    if (!this.shadowRoot || !p?.tracks) return;
    const countEls = this.shadowRoot.querySelectorAll(
      ".scdaw-timeline__track-count",
    );
    if (!countEls.length) return;
    const trackMap = new Map(p.tracks.map((t) => [t.id, t]));
    for (let i = 0; i < countEls.length; i++) {
      const el = /** @type {HTMLElement} */ (countEls[i]);
      const t = trackMap.get(el.dataset?.track || "");
      if (!t) continue;
      const countLabel =
        t.kind === "audio"
          ? `${t.audioClips?.length || 0} clips`
          : `${t.notes?.length || 0} notes`;
      if (el.textContent !== countLabel) {
        el.textContent = countLabel;
        el.title = countLabel;
      }
    }
  }

  /**
   * Computes a structural signature string to avoid unnecessary Shadow DOM rebuilds.
   *
   * @param {DawProject | null | undefined} p
   * @param {string | null | undefined} selectedTrackId
   * @returns {string}
   */
  _computeRenderSignature(p, selectedTrackId) {
    if (!p) return "";
    const trackSigs = (p.tracks || [])
      .map((rawTrack) => {
        const t = /** @type {TimelineTrack} */ (rawTrack);
        const autoKeys = t.automation
          ? Object.entries(t.automation)
              .map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : 0}`)
              .join(",")
          : "";
        const clipSig = /** @type {TimelineAudioClip[]} */ (t.audioClips || [])
          .map(
            (c) =>
              `${c.id}:${c.time}:${c.duration}:${c.offset}:${c.fadeIn || 0}:${c.fadeOut || 0}:${Boolean(c.muted)}:${c.gainEnvelope?.length || 0}`,
          )
          .join(",");
        return `${t.id}|${t.name}|${t.kind}|${Boolean(t.mute)}|${Boolean(t.solo)}|${Boolean(t.recordArm || t.armed)}|${t.clips?.length || 0}|${t.audioClips?.length || 0}|${clipSig}|${autoKeys}`;
      })
      .join(";");
    const labelSig = (p.labels || [])
      .map(
        (l) =>
          `${l.id}:${l.title}:${l.startBeat}:${l.endBeat}:${l.color || ""}`,
      )
      .join(",");
    return `${p.lengthBars}|${(p.signature || []).join("/")}|${p.bpm}|${p.swing}|${selectedTrackId || ""}|${labelSig}|${trackSigs}`;
  }

  /**
   * Cancels playhead animation frame and reactive effects when disconnected.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    if (this._dispose) this._dispose();
  }

  /**
   * Starts the animation frame loop tracking playhead position.
   *
   * @returns {void}
   */
  _startPlayheadLoop() {
    let lastPpqn = -1;
    const update = () => {
      const s = scdaw.getState();
      if (s.positionPpqn !== lastPpqn) {
        lastPpqn = s.positionPpqn;
        this._updatePlayhead(s.positionPpqn);
      }
      this._rafId = requestAnimationFrame(update);
    };
    this._rafId = requestAnimationFrame(update);
  }

  /**
   * Updates the playhead marker horizontal offset from a PPQN position.
   *
   * @param {number} posPpqn
   * @returns {void}
   */
  _updatePlayhead(posPpqn) {
    if (!this.shadowRoot) return;
    const p = scdaw.project.get();
    const total = Math.max(1, computeProjectTotalPulses(p));
    const pct = (posPpqn / total) * 100;
    const marker = this.shadowRoot.getElementById("playhead-marker");
    if (marker) {
      marker.style.left = `${pct}%`;
    }
  }

  /**
   * Renders the timeline Shadow DOM and wires interactive track, clip, ruler, and automation handlers.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const p = scdaw.project.get();
    this._lastRenderSignature = this._computeRenderSignature(
      p,
      scdaw.selectedTrackId?.get(),
    );
    const ticks = computeTimelineTicks(
      p.lengthBars,
      p.signature,
      p.signatureMap,
    );
    const totalPulses = Math.max(1, computeProjectTotalPulses(p));
    const totalBeats = totalPulses / PPQN.Quarter;

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-timeline;
          --track-header-w: 136px;
          --timeline-gutter-width: 16px;
          --timeline-gutter-l: var(--timeline-gutter-width);
          --timeline-gutter-r: var(--timeline-gutter-width);
        }

        @container shadow-claw-daw-timeline (min-width: 520px) {
          :host {
            --track-header-w: 180px;
          }
        }

        @supports not (container-type: inline-size) {
          @media (min-width: 640px) {
            :host {
              --track-header-w: 180px;
            }
          }
        }

        .scdaw-timeline,
        .daw-panel {
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          overflow: hidden;
        }

        .scdaw-timeline__header,
        .timeline-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.4rem 0.6rem;
          background: rgba(0, 0, 0, 0.25);
          border-bottom: 1px solid var(--border);
          flex-wrap: wrap;
          gap: 0.4rem;
        }

        .scdaw-timeline__title-group {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          flex-wrap: nowrap;
          white-space: nowrap;
        }

        .scdaw-timeline__actions {
          display: inline-flex;
          gap: 0.35rem;
          flex-shrink: 0;
        }

        .scdaw-timeline__scroll {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-x: contain;
          width: 100%;
          box-sizing: border-box;
        }

        .scdaw-timeline__ruler,
        .ruler-container {
          display: flex;
          position: relative;
          height: 24px;
          border-bottom: 1px solid var(--border);
          background: var(--bg-elevated);
          margin-left: calc(var(--track-header-w) + var(--timeline-gutter-l, 16px));
          margin-right: var(--timeline-gutter-r, 16px);
          min-width: 280px;
          cursor: pointer;
          touch-action: none;
          user-select: none;
        }

        .scdaw-timeline__tick,
        .ruler-tick {
          flex: 1;
          border-left: 1px solid var(--border-subtle);
          font-size: 0.65rem;
          font-family: var(--mono);
          padding-left: 4px;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          display: flex;
          align-items: center;
          user-select: none;
        }

        .scdaw-timeline__tick--bar,
        .ruler-tick.bar-start {
          border-left: 2px solid var(--accent);
          color: var(--accent);
          font-weight: 700;
        }

        .scdaw-timeline__tracks,
        .track-list {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .scdaw-timeline__track,
        .track-row {
          display: flex;
          border-bottom: 1px solid var(--border-subtle);
          min-height: 48px;
          min-width: 280px;
          cursor: pointer;
          transition: background 0.12s ease;
        }

        .scdaw-timeline__track--selected,
        .track-row--selected {
          background: rgba(128, 212, 219, 0.08);
        }

        .scdaw-timeline__track--selected .scdaw-timeline__track-header {
          border-left: 3px solid var(--accent);
        }

        .scdaw-timeline__track-header,
        .track-header {
          width: var(--track-header-w);
          min-width: var(--track-header-w);
          max-width: var(--track-header-w);
          overflow: hidden;
          padding: 0.35rem 0.45rem;
          background: var(--bg-card);
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 3px;
          box-sizing: border-box;
          position: sticky;
          left: 0;
          z-index: 2;
        }

        .scdaw-timeline__track-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 4px;
          width: 100%;
          min-width: 0;
        }

        .scdaw-timeline__reorder-group {
          display: inline-flex;
          align-items: center;
          gap: 1px;
          flex-shrink: 0;
        }

        .scdaw-timeline__reorder-handle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 14px;
          height: 20px;
          cursor: grab;
          cursor: -webkit-grab;
          touch-action: none;
          user-select: none;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          font-size: 0.72rem;
          font-weight: 700;
          line-height: 1;
          padding: 0;
          background: transparent;
          border: none;
          border-radius: 2px;
          transition: color 0.12s ease, background 0.12s ease;
        }

        .scdaw-timeline__reorder-handle:hover,
        .scdaw-timeline__reorder-handle:focus-visible {
          color: var(--accent, #6366f1);
          background: rgba(255, 255, 255, 0.08);
          outline: none;
        }

        .scdaw-timeline__reorder-handle:active {
          cursor: grabbing;
          cursor: -webkit-grabbing;
        }

        .scdaw-timeline__nudge-buttons {
          display: inline-flex;
          flex-direction: column;
          gap: 1px;
        }

        .scdaw-timeline__nudge-btn,
        .scdaw-timeline__nudge-btn--up,
        .scdaw-timeline__nudge-btn--down {
          width: 13px;
          height: 10px;
          padding: 0;
          margin: 0;
          border: none;
          background: rgba(255, 255, 255, 0.06);
          color: var(--shadow-claw-text-secondary, #94a3b8);
          font-size: 0.46rem;
          line-height: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border-radius: 2px;
          touch-action: manipulation;
          transition: background 0.1s ease, color 0.1s ease;
        }

        .scdaw-timeline__nudge-btn:hover:not(:disabled),
        .scdaw-timeline__nudge-btn:focus-visible:not(:disabled) {
          background: var(--accent, #6366f1);
          color: #ffffff;
          outline: none;
        }

        .scdaw-timeline__nudge-btn:disabled {
          opacity: 0.25;
          cursor: not-allowed;
        }

        .scdaw-timeline__track--reordering {
          opacity: 0.75;
          background: rgba(99, 102, 241, 0.15) !important;
          outline: 1px dashed var(--accent, #6366f1);
        }

        .scdaw-timeline__track-name,
        .track-name {
          font-size: 0.76rem;
          font-weight: 700;
          text-overflow: ellipsis;
          overflow: hidden;
          white-space: nowrap;
          min-width: 0;
          flex: 1 1 auto;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        .scdaw-timeline__track-title {
          text-overflow: ellipsis;
          overflow: hidden;
          white-space: nowrap;
          min-width: 0;
        }

        .scdaw-timeline__track-icon {
          flex-shrink: 0;
        }

        .scdaw-timeline__btn--delete {
          flex-shrink: 0;
          width: 18px;
          height: 18px;
          min-width: 18px;
          padding: 0;
          font-size: 0.65rem;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 3px;
          opacity: 0.65;
          transition: opacity 0.12s ease;
        }

        .scdaw-timeline__btn--delete:hover,
        .scdaw-timeline__btn--delete:focus-visible {
          opacity: 1;
        }

        .scdaw-timeline__controls {
          display: flex;
          gap: 3px;
          align-items: center;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          flex-wrap: wrap;
        }

        .scdaw-timeline__btn {
          height: 20px;
          min-width: 20px;
          padding: 0 4px;
          font-size: 0.68rem;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-sizing: border-box;
          border-radius: 3px;
        }

        .scdaw-timeline__btn--arm {
          min-width: 26px;
          padding: 0 3px;
        }

        .scdaw-timeline__track-count {
          font-size: 0.62rem;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          flex-shrink: 1;
          margin-left: auto;
        }

        .scdaw-timeline__lane,
        .lane-area {
          flex: 1;
          position: relative;
          background: rgba(0, 0, 0, 0.15);
          min-width: 160px;
          margin-left: var(--timeline-gutter-l, 16px);
          margin-right: var(--timeline-gutter-r, 16px);
        }

        .scdaw-timeline__lane--drop-target {
          outline: 2px dashed var(--accent, #80d4db);
          outline-offset: -2px;
          background: rgba(128, 212, 219, 0.14);
        }

        .scdaw-timeline__clip,
        .clip-block {
          position: absolute;
          top: 6px;
          bottom: 6px;
          border-radius: 4px;
          background: rgba(128, 212, 219, 0.25);
          border: 1px solid var(--accent);
          display: flex;
          align-items: center;
          padding-left: 6px;
          font-size: 0.7rem;
          color: #ffffff;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          transition: opacity 0.12s ease;
        }

        .scdaw-timeline__clip--muted {
          opacity: 0.38;
          border-style: dashed;
          background: rgba(148, 163, 184, 0.12);
        }

        .scdaw-timeline__clip--audio {
          background: rgba(167, 139, 250, 0.25);
          border: 1px solid #a78bfa;
          bottom: auto;
          cursor: grab;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
        }

        .scdaw-timeline__clip--dragging {
          cursor: grabbing !important;
          opacity: 0.88;
          z-index: 20 !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
        }

        .scdaw-timeline__clip--resizing {
          z-index: 20 !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
        }

        .scdaw-timeline__clip-handle {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 14px;
          cursor: ew-resize;
          z-index: 5;
          opacity: 0.65;
          transition: opacity 0.12s ease, background 0.12s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          touch-action: none;
        }

        .scdaw-timeline__clip-handle::after {
          content: "";
          width: 2px;
          height: 14px;
          border-radius: 1px;
          background: rgba(255, 255, 255, 0.45);
          pointer-events: none;
        }

        .scdaw-timeline__clip-handle--left {
          left: 0;
          border-top-left-radius: 4px;
          border-bottom-left-radius: 4px;
          border-left: 3px solid var(--accent, #6366f1);
        }

        .scdaw-timeline__clip-handle--right {
          right: 0;
          border-top-right-radius: 4px;
          border-bottom-right-radius: 4px;
          border-right: 3px solid var(--accent, #6366f1);
        }

        .scdaw-timeline__clip-fade-svg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 2;
        }

        .scdaw-timeline__fade-handle {
          position: absolute;
          top: 0;
          width: 14px;
          height: 14px;
          z-index: 7;
          cursor: ew-resize;
          touch-action: none;
          opacity: 0.7;
          background: rgba(255, 255, 255, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.65);
          transition: opacity 0.12s ease, background 0.12s ease;
        }

        .scdaw-timeline__fade-handle--in {
          left: 0;
          border-bottom-right-radius: 100%;
        }

        .scdaw-timeline__fade-handle--out {
          right: 0;
          border-bottom-left-radius: 100%;
        }

        .scdaw-timeline__fade-handle:hover,
        .scdaw-timeline__fade-handle:focus-visible {
          opacity: 1;
          background: var(--accent, #9df0f8);
          outline: 2px solid #ffffff;
          outline-offset: -1px;
        }

        .scdaw-timeline__clip--audio:hover .scdaw-timeline__clip-handle,
        .scdaw-timeline__clip--audio:focus-visible .scdaw-timeline__clip-handle,
        .scdaw-timeline__clip-handle:hover,
        .scdaw-timeline__clip-handle:focus-visible,
        .scdaw-timeline__clip--resizing .scdaw-timeline__clip-handle {
          opacity: 1;
          background: rgba(255, 255, 255, 0.22);
          outline: none;
        }

        .scdaw-timeline__clip-handle:hover::after,
        .scdaw-timeline__clip-handle:focus-visible::after,
        .scdaw-timeline__clip--resizing .scdaw-timeline__clip-handle::after {
          background: #ffffff;
        }

        .scdaw-timeline__clip--stacked {
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
          border: 1px solid var(--scdaw-primary-light, #a78bfa);
        }

        .scdaw-timeline__clip--stacked:hover,
        .scdaw-timeline__clip--stacked:focus-visible {
          z-index: 10 !important;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.7);
        }

        .scdaw-timeline__automation-row {
          display: flex;
          border-bottom: 1px solid var(--border-subtle);
          background: rgba(0, 0, 0, 0.35);
          min-height: 44px;
        }

        .scdaw-timeline__automation-header {
          width: var(--track-header-w);
          min-width: var(--track-header-w);
          max-width: var(--track-header-w);
          overflow: hidden;
          padding: 0.3rem 0.45rem;
          background: var(--bg-card);
          border-right: 1px solid var(--border);
          display: flex;
          align-items: center;
          gap: 4px;
          box-sizing: border-box;
          position: sticky;
          left: 0;
          z-index: 2;
        }

        .scdaw-timeline__auto-select {
          flex: 1;
          font-size: 0.68rem;
          background: var(--bg-input, #12181a);
          color: var(--text, #f1f5f9);
          border: 1px solid var(--border);
          border-radius: 3px;
          padding: 2px 4px;
        }

        .scdaw-timeline__automation-lane {
          flex: 1;
          position: relative;
          height: 44px;
          background: rgba(0, 0, 0, 0.2);
          margin-left: var(--timeline-gutter-l, 16px);
          margin-right: var(--timeline-gutter-r, 16px);
          cursor: crosshair;
        }

        .scdaw-timeline__auto-svg {
          width: 100%;
          height: 100%;
          display: block;
        }

        .scdaw-timeline__auto-point {
          cursor: pointer;
          transition: r 0.1s ease;
        }
        .scdaw-timeline__auto-point:hover {
          r: 6;
        }

        .scdaw-timeline__playhead,
        .playhead {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 2px;
          background: #ef4444;
          pointer-events: none;
          z-index: 10;
        }

        .scdaw-timeline__end-handle {
          position: absolute;
          top: 0;
          bottom: 0;
          right: 0;
          width: 10px;
          background: var(--accent, #6366f1);
          opacity: 0.75;
          cursor: ew-resize;
          touch-action: none;
          z-index: 11;
          border-radius: 2px 0 0 2px;
          transition: opacity 0.12s ease, width 0.12s ease;
        }

        .scdaw-timeline__end-handle:hover,
        .scdaw-timeline__end-handle:focus-visible,
        .scdaw-timeline__end-handle--dragging {
          opacity: 1;
          width: 12px;
          outline: 2px solid #ffffff;
          outline-offset: -1px;
        }

        @media (pointer: coarse) {
          .scdaw-timeline__btn,
          .scdaw-timeline__btn--delete,
          .scdaw-timeline__nudge-btn,
          .scdaw-timeline__reorder-handle,
          .scdaw-timeline__snap-btn {
            min-width: 36px;
            min-height: 36px;
          }
          .scdaw-timeline__auto-point {
            r: 7;
          }
          .scdaw-timeline__fade-handle {
            width: 24px;
            height: 24px;
          }
          #timeline-add-label-btn,
          #timeline-clear-labels-btn,
          .scdaw-timeline__label-item,
          .scdaw-timeline__label-remove {
            min-width: 44px;
            min-height: 44px;
          }
        }

        .scdaw-timeline__label-track {
          display: flex;
          border-bottom: 1px solid var(--border-subtle);
          min-height: 30px;
          min-width: 280px;
          background: rgba(56, 189, 248, 0.06);
        }

        .scdaw-timeline__label-header {
          width: var(--track-header-w);
          min-width: var(--track-header-w);
          max-width: var(--track-header-w);
          box-sizing: border-box;
          padding: 0.2rem 0.45rem;
          border-right: 1px solid var(--border);
          background: var(--bg-card);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 4px;
          font-size: 0.7rem;
          font-weight: 600;
          position: sticky;
          left: 0;
          z-index: 2;
        }

        .scdaw-timeline__label-lane {
          flex: 1;
          position: relative;
          min-width: 160px;
          margin-left: var(--timeline-gutter-l, 16px);
          margin-right: var(--timeline-gutter-r, 16px);
        }

        .scdaw-timeline__label-item {
          position: absolute;
          top: 3px;
          bottom: 3px;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 0 5px;
          border-radius: 4px;
          font: inherit;
          color: #ffffff;
          font-size: 0.68rem;
          background: rgba(56, 189, 248, 0.28);
          border: 1px solid var(--accent, #38bdf8);
          cursor: pointer;
          white-space: nowrap;
          max-width: 100%;
          box-sizing: border-box;
        }

        .scdaw-timeline__label-item--point {
          border-left-width: 3px;
        }

        .scdaw-timeline__label-item:focus-visible,
        .scdaw-timeline__label-remove:focus-visible {
          outline: 2px solid #ffffff;
          outline-offset: 1px;
        }

        .scdaw-timeline__label-remove {
          appearance: none;
          background: transparent;
          border: none;
          font: inherit;
          color: inherit;
          padding: 0 2px;
          cursor: pointer;
          opacity: 0.75;
          line-height: 1;
        }

        .scdaw-timeline__label-remove:hover {
          opacity: 1;
        }
      </style>
      <div class="scdaw-timeline daw-panel" data-no-swipe="true" data-no-nav="true" role="region" aria-label="Arrangement Timeline and Tracks">
        <div class="scdaw-timeline__header timeline-header">
          <div class="scdaw-timeline__title-group">
            <span style="font-weight:700; font-size:0.8rem;">⏱ Timeline</span>
            <span class="badge">${p.lengthBars} Bar${p.lengthBars > 1 ? "s" : ""} (${p.signature.join("/")})</span>
            <button
              id="timeline-add-bar-btn"
              type="button"
              class="btn btn-icon"
              aria-label="Add 1 bar to project (Shift+Click to add 4 bars)"
              title="Add 1 bar (Shift+Click for +4 bars)">
              + Bar
            </button>
            <button
              id="timeline-snap-btn"
              type="button"
              class="btn btn-icon scdaw-timeline__snap-btn"
              data-snap="${this._snapMode || "beat"}"
              aria-label="Timeline snap: ${this._snapMode || "beat"}. Click to cycle: Beat, Bar, Off"
              title="Snap mode: ${this._snapMode || "beat"}. Click to toggle: Beat (magnetic snap), Bar (bar snap), Off (free)">
              🧲 ${this._snapMode === "off" ? "Off" : this._snapMode === "bar" ? "Bar" : "Beat"}
            </button>
          </div>
          <div class="scdaw-timeline__actions">
            <button id="timeline-add-label-btn" type="button" class="btn btn-icon" aria-label="Add project label at playhead">+ Label</button>
            <button id="add-drums-btn" type="button" class="btn btn-icon" aria-label="Add drum track">+ Drums</button>
            <button id="add-synth-btn" type="button" class="btn btn-icon" aria-label="Add synth track">+ Synth</button>
            <button id="add-audio-btn" type="button" class="btn btn-icon" aria-label="Add audio track">+ Audio</button>
          </div>
        </div>

        <div class="scdaw-timeline__scroll">
          <div class="scdaw-timeline__ruler ruler-container" role="presentation">
            ${ticks
              .map(
                (t) => `
              <div class="scdaw-timeline__tick ruler-tick ${t.beat === 1 ? "scdaw-timeline__tick--bar bar-start" : ""}">
                ${t.beat === 1 ? t.bar : "."}
              </div>
            `,
              )
              .join("")}
            <div id="playhead-marker" class="scdaw-timeline__playhead playhead" style="left:${(((scdaw.getState().positionPpqn || 0) / totalPulses) * 100).toFixed(4)}%;"></div>
            <div
              id="timeline-end-handle"
              class="scdaw-timeline__end-handle"
              role="slider"
              tabindex="0"
              aria-label="Project length in bars"
              aria-valuemin="1"
              aria-valuemax="512"
              aria-valuenow="${p.lengthBars || 1}"
              aria-valuetext="${p.lengthBars || 1} bar${(p.lengthBars || 1) > 1 ? "s" : ""}"
              title="Drag horizontally or use Arrow keys to resize project length (${p.lengthBars || 1} bars)"
            ></div>
          </div>

          <div class="scdaw-timeline__tracks track-list" role="list" aria-label="Audio and MIDI tracks">
            ${(() => {
              const labels = Array.isArray(p.labels) ? p.labels : [];
              if (labels.length === 0) return "";
              const labelLayout = computeLabelLayout(labels, totalBeats);
              return `
                <div class="scdaw-timeline__label-track">
                  <div class="scdaw-timeline__label-header">
                    <span>🏷️ Labels (${labels.length})</span>
                    <button id="timeline-clear-labels-btn" type="button" class="btn btn-icon scdaw-timeline__btn--delete" aria-label="Clear all project labels" title="Clear all labels">✕</button>
                  </div>
                  <div class="scdaw-timeline__label-lane" role="list" aria-label="Project labels">
                    ${labelLayout
                      .map(({ label, leftPct, widthPct, isRegion }) => {
                        const styleParts = [`left:${leftPct}%`];
                        if (isRegion) styleParts.push(`width:${widthPct}%`);
                        if (label.color) {
                          styleParts.push(`border-color:${label.color}`);
                        }
                        const ariaRange = isRegion
                          ? `beats ${label.startBeat} to ${label.endBeat}`
                          : `beat ${label.startBeat}`;
                        return `
                          <div
                            class="scdaw-timeline__label-item ${isRegion ? "scdaw-timeline__label-item--region" : "scdaw-timeline__label-item--point"}"
                            role="listitem"
                            tabindex="0"
                            data-label-id="${label.id}"
                            data-start-beat="${label.startBeat}"
                            style="${styleParts.join("; ")};"
                            aria-label="Label ${label.title}, ${ariaRange}. Press Enter to seek, Delete to remove."
                            title="${label.title} (${ariaRange})">
                            <span>${label.title}</span>
                            <button type="button" class="scdaw-timeline__label-remove" data-remove-label="${label.id}" aria-label="Remove label ${label.title}">×</button>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `;
            })()}
            ${(() => {
              const hasSolo = p.tracks.some((trk) => trk.solo);
              const totalBeats = computeProjectTotalPulses(p) / PPQN.Quarter;

              return p.tracks
                .map((t, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === p.tracks.length - 1;
                  const isSelected = scdaw.selectedTrackId?.get() === t.id;
                  const isSilenced = Boolean(t.mute || (hasSolo && !t.solo));
                  const isAutoExpanded = this._expandedAutomation.has(t.id);
                  const icon =
                    t.kind === "drums"
                      ? "🥁"
                      : t.kind === "audio"
                        ? "🎙️"
                        : "🎹";
                  const countLabel =
                    t.kind === "audio"
                      ? `${t.audioClips?.length || 0} clips`
                      : `${t.notes.length} notes`;

                  const currentParam =
                    this._selectedAutoParam.get(t.id) || "volume";
                  const points =
                    /** @type {Array<{ time: number, value: number }>} */ (
                      /** @type {unknown} */ (
                        (t.automation && t.automation[currentParam]) || []
                      )
                    );

                  /** @param {number} val */
                  const mapValToY = (val) => {
                    if (currentParam === "volume") {
                      return (
                        100 -
                        Math.max(0, Math.min(100, (Number(val) / 1.5) * 100))
                      );
                    }
                    if (currentParam === "pan") {
                      return (
                        100 -
                        Math.max(
                          0,
                          Math.min(100, ((Number(val) + 1) / 2) * 100),
                        )
                      );
                    }
                    if (currentParam === "cutoff") {
                      return (
                        100 -
                        Math.max(0, Math.min(100, (Number(val) / 20000) * 100))
                      );
                    }
                    return 50;
                  };

                  let svgContent = "";
                  if (points.length > 0) {
                    const coords = points.map((pt) => {
                      const x =
                        (Math.max(0, Math.min(totalBeats, pt.time)) /
                          totalBeats) *
                        100;
                      const y = mapValToY(pt.value);
                      return { x, y, pt };
                    });
                    const polyPoints = coords
                      .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
                      .join(" ");
                    svgContent = `
                      <polyline points="${polyPoints}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" />
                      ${coords
                        .map(
                          (c) => `
                        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="var(--accent)" stroke="#fff" stroke-width="1.5" class="scdaw-timeline__auto-point auto-point" role="button" tabindex="0" aria-label="${t.name} ${currentParam} automation point at beat ${c.pt.time}: ${c.pt.value}" data-track="${t.id}" data-param="${currentParam}" data-time="${c.pt.time}" />
                      `,
                        )
                        .join("")}
                    `;
                  }

                  let laneClipsHtml = "";
                  if (t.kind === "audio") {
                    if (
                      Array.isArray(t.audioClips) &&
                      t.audioClips.length > 0
                    ) {
                      const layout = computeClipOverlapLayout(t.audioClips);
                      laneClipsHtml = layout
                        .map(({ clip: rawClip, rowIndex, rowCount }) => {
                          const clip = /** @type {TimelineAudioClip} */ (
                            rawClip
                          );
                          const leftPct =
                            (Math.max(0, clip.time || 0) / totalBeats) * 100;
                          const widthPct = Math.min(
                            100 - leftPct,
                            Math.max(
                              3,
                              ((clip.duration || 4) / totalBeats) * 100,
                            ),
                          );

                          let topStyle = "top: 4px; height: calc(100% - 8px);";
                          if (rowCount > 1) {
                            const rowHeightPct = (100 / rowCount).toFixed(2);
                            const topPct = (
                              rowIndex *
                              (100 / rowCount)
                            ).toFixed(2);
                            topStyle = `top: calc(${topPct}% + 1px); height: calc(${rowHeightPct}% - 2px);`;
                          }

                          let waveformSvg = "";
                          const sampleBuf = scdaw.getSample?.(
                            clip.sample || clip.sampleKey || "",
                          );
                          if (sampleBuf) {
                            const peaks = computeWaveformPeaks(
                              /** @type {{ getChannelData: (channel?: number) => Float32Array }} */ (
                                /** @type {unknown} */ (sampleBuf)
                              ),
                              24,
                            );
                            const pathPoints = peaks
                              .map((p, idx) => {
                                const x = (idx / (peaks.length - 1 || 1)) * 100;
                                const h = p * 40;
                                return `M ${x.toFixed(1)},${(50 - h).toFixed(1)} L ${x.toFixed(1)},${(50 + h).toFixed(1)}`;
                              })
                              .join(" ");
                            waveformSvg = `
                              <svg class="scdaw-timeline__clip-waveform" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute; inset:0; width:100%; height:100%; opacity:0.35; pointer-events:none;">
                                <path d="${pathPoints}" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
                              </svg>
                            `;
                          }

                          const isStacked = rowCount > 1;
                          const clipBpm = p.bpm || 120;
                          const clipDurSec =
                            (Number(clip.duration || 4) * 60) / clipBpm;
                          const fadeOverlaySvg = renderClipFadeOverlaySvg(
                            clip,
                            clipBpm,
                          );
                          const isClipMuted = isSilenced || Boolean(clip.muted);
                          return `
                            <div class="scdaw-timeline__clip scdaw-timeline__clip--audio clip-block ${isClipMuted ? "scdaw-timeline__clip--muted" : ""} ${isStacked ? "scdaw-timeline__clip--stacked" : ""}"
                                 data-clip="${clip.id}"
                                 data-track="${t.id}"
                                 style="left:${leftPct}%; width:${widthPct}%; ${topStyle} position:absolute; z-index:${rowIndex + 1};"
                                 role="button"
                                 tabindex="0"
                                 title="${clip.name} (Beat ${(clip.time || 0) + 1}, ${clip.duration} beats${clip.muted ? " — Muted" : ""}${isStacked ? ` — Layer ${rowIndex + 1} of ${rowCount}` : ""})"
                                 aria-label="Audio clip ${clip.name}, beat ${clip.time}, duration ${clip.duration} beats${clip.muted ? ", muted" : ""}${isStacked ? `, Layer ${rowIndex + 1} of ${rowCount}` : ""}. Press S to split, D to duplicate, M to mute.">
                              <div class="scdaw-timeline__fade-handle scdaw-timeline__fade-handle--in" data-edge="fade-in" role="slider" tabindex="0" aria-label="Fade in duration for ${clip.name}" aria-valuemin="0" aria-valuemax="${clipDurSec.toFixed(2)}" aria-valuenow="${(clip.fadeIn || 0).toFixed(2)}" title="Drag to adjust fade-in"></div>
                              <div class="scdaw-timeline__clip-handle scdaw-timeline__clip-handle--left" data-edge="left" role="slider" tabindex="0" aria-label="Trim start for ${clip.name}" aria-valuemin="0" aria-valuemax="${totalBeats}" aria-valuenow="${clip.time || 0}" title="Drag to trim start"></div>
                              ${waveformSvg}
                              ${fadeOverlaySvg}
                              <span style="margin-right:4px; z-index:1;" aria-hidden="true">${clip.muted ? "🔇" : "🎙"}</span>
                              <span style="z-index:1; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; font-size:${rowCount > 1 ? "0.72rem" : "0.85rem"};">${clip.name}</span>
                              <div class="scdaw-timeline__fade-handle scdaw-timeline__fade-handle--out" data-edge="fade-out" role="slider" tabindex="0" aria-label="Fade out duration for ${clip.name}" aria-valuemin="0" aria-valuemax="${clipDurSec.toFixed(2)}" aria-valuenow="${(clip.fadeOut || 0).toFixed(2)}" title="Drag to adjust fade-out"></div>
                              <div class="scdaw-timeline__clip-handle scdaw-timeline__clip-handle--right" data-edge="right" role="slider" tabindex="0" aria-label="Resize duration for ${clip.name}" aria-valuemin="0.25" aria-valuemax="${totalBeats}" aria-valuenow="${clip.duration || 4}" title="Drag to resize duration"></div>
                            </div>
                          `;
                        })
                        .join("");
                    } else {
                      laneClipsHtml = `
                        <div class="scdaw-timeline__clip scdaw-timeline__clip--audio clip-block" style="left:0%; width:100%; opacity:0.5;">
                          <span>(Empty Audio Track)</span>
                        </div>
                      `;
                    }
                  } else {
                    laneClipsHtml = `
                      <div class="scdaw-timeline__clip clip-block ${isSilenced ? "scdaw-timeline__clip--muted" : ""}" style="left:0%; width:100%;">
                        <span>${t.name} Pattern${t.mute ? " (Muted)" : ""}</span>
                      </div>
                    `;
                  }

                  return `
                <div class="scdaw-timeline__track track-row ${isSelected ? "scdaw-timeline__track--selected track-row--selected" : ""}" data-track="${t.id}" role="listitem" aria-current="${isSelected ? "true" : "false"}">
                  <div class="scdaw-timeline__track-header track-header">
                    <div class="scdaw-timeline__track-top">
                      <div class="scdaw-timeline__reorder-group" role="group" aria-label="Reorder ${t.name}">
                        <button
                          type="button"
                          class="scdaw-timeline__reorder-handle btn-icon"
                          data-track="${t.id}"
                          data-index="${idx}"
                          aria-label="Drag to reorder ${t.name} or use Up/Down arrow keys"
                          title="Drag or use Up/Down arrows to reorder ${t.name}">
                          ⋮⋮
                        </button>
                        <div class="scdaw-timeline__nudge-buttons">
                          <button
                            type="button"
                            class="scdaw-timeline__nudge-btn scdaw-timeline__nudge-btn--up"
                            data-track="${t.id}"
                            data-dir="up"
                            aria-label="Move ${t.name} up"
                            title="Move ${t.name} up"
                            ${isFirst ? "disabled" : ""}>
                            ▲
                          </button>
                          <button
                            type="button"
                            class="scdaw-timeline__nudge-btn scdaw-timeline__nudge-btn--down"
                            data-track="${t.id}"
                            data-dir="down"
                            aria-label="Move ${t.name} down"
                            title="Move ${t.name} down"
                            ${isLast ? "disabled" : ""}>
                            ▼
                          </button>
                        </div>
                      </div>
                      <div class="scdaw-timeline__track-name track-name" title="${t.name} (${countLabel})">
                        <span class="scdaw-timeline__track-icon" aria-hidden="true">${icon}</span>
                        <span class="scdaw-timeline__track-title">${t.name}</span>
                      </div>
                      <button type="button" class="btn btn-icon btn-danger delete-track-btn scdaw-timeline__btn--delete" data-track="${t.id}" aria-label="Delete ${t.name}" title="Delete ${t.name}">✕</button>
                    </div>
                    <div class="scdaw-timeline__controls">
                      <button type="button" class="btn btn-icon ${t.recordArm ? "btn-danger" : ""} record-arm-btn scdaw-timeline__btn scdaw-timeline__btn--arm" data-track="${t.id}" aria-label="${t.recordArm ? `Disarm recording for ${t.name}` : `Arm recording for ${t.name}`}" aria-pressed="${Boolean(t.recordArm)}" title="${t.recordArm ? "Disarm recording" : "Record arm"}">● R</button>
                      ${
                        t.kind === "audio"
                          ? `<button type="button" class="btn btn-icon import-audio-btn scdaw-timeline__btn" data-track="${t.id}" aria-label="Import audio file into ${t.name}" title="Import WAV or Audio File">📂</button>`
                          : ""
                      }
                      <button type="button" class="btn btn-icon ${t.mute ? "btn-danger" : ""} scdaw-timeline__btn mute-btn" data-track="${t.id}" aria-label="Mute ${t.name}" aria-pressed="${Boolean(t.mute)}" title="${t.mute ? `Unmute ${t.name}` : `Mute ${t.name}`}">M</button>
                      <button type="button" class="btn btn-icon ${t.solo ? "btn-primary" : ""} scdaw-timeline__btn solo-btn" data-track="${t.id}" aria-label="Solo ${t.name}" aria-pressed="${Boolean(t.solo)}" title="${t.solo ? `Unsolo ${t.name}` : `Solo ${t.name}`}">S</button>
                      <button type="button" class="btn btn-icon ${isAutoExpanded ? "btn-primary" : ""} scdaw-timeline__btn auto-btn" data-track="${t.id}" aria-label="Toggle automation for ${t.name}" aria-expanded="${isAutoExpanded}" title="Automation lanes">📈</button>
                      <span class="scdaw-timeline__track-count" data-track="${t.id}" title="${countLabel}">${countLabel}</span>
                    </div>
                  </div>
                  <div class="scdaw-timeline__lane lane-area" data-track="${t.id}" data-kind="${t.kind}">
                    ${laneClipsHtml}
                  </div>
                </div>
                ${
                  isAutoExpanded
                    ? `
                  <div class="scdaw-timeline__automation-row automation-row" data-track="${t.id}">
                    <div class="scdaw-timeline__automation-header">
                      <select class="scdaw-timeline__auto-select auto-param-select" data-track="${t.id}" aria-label="Automation parameter for ${t.name}">
                        <option value="volume" ${currentParam === "volume" ? "selected" : ""}>Volume</option>
                        <option value="pan" ${currentParam === "pan" ? "selected" : ""}>Pan</option>
                        ${t.kind === "synth" ? `<option value="cutoff" ${currentParam === "cutoff" ? "selected" : ""}>Cutoff</option>` : ""}
                      </select>
                      <button type="button" class="btn btn-icon clear-auto-btn" data-track="${t.id}" data-param="${currentParam}" aria-label="Clear ${currentParam} automation for ${t.name}" title="Clear points">✕</button>
                    </div>
                    <div class="scdaw-timeline__automation-lane auto-lane" data-track="${t.id}" data-param="${currentParam}" title="Click to add automation point" role="application" aria-label="${currentParam} automation curve for ${t.name}">
                      <svg class="scdaw-timeline__auto-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                        ${svgContent}
                      </svg>
                    </div>
                  </div>
                `
                    : ""
                }
              `;
                })
                .join("");
            })()}
          </div>
        </div>
      </div>
    `;

    // Track row click selects active track across Editor, Device Rack, and Mixer
    const srRoot = this.shadowRoot;
    srRoot.querySelectorAll(".track-row").forEach((el) => {
      const row = /** @type {HTMLElement} */ (el);
      row.addEventListener("click", (e) => {
        const target = /** @type {Element | null} */ (e.target);
        if (target?.closest?.("button")) return;
        const id = row.dataset.track;
        if (id && typeof scdaw.selectTrack === "function") {
          scdaw.selectTrack(id);
        }
      });
    });

    // Add track buttons
    srRoot
      .getElementById("timeline-snap-btn")
      ?.addEventListener("click", () => {
        const modes = ["beat", "bar", "off"];
        const curIdx = modes.indexOf(this._snapMode || "beat");
        this._snapMode = modes[(curIdx + 1) % modes.length];
        this.render();
      });

    srRoot
      .getElementById("timeline-add-label-btn")
      ?.addEventListener("click", () => {
        const curBeat = Number(
          ((scdaw.getState?.().positionPpqn || 0) / PPQN.Quarter).toFixed(3),
        );
        const existingLabels = scdaw.getProject?.()?.labels;
        const existingCount = Array.isArray(existingLabels)
          ? existingLabels.length
          : 0;
        scdaw.sendCommand("add_label", {
          title: `Marker ${existingCount + 1}`,
          startBeat: curBeat,
          endBeat: curBeat,
        });
      });

    srRoot
      .getElementById("timeline-clear-labels-btn")
      ?.addEventListener("click", () => {
        scdaw.sendCommand("clear_labels", {});
      });

    srRoot
      .querySelectorAll?.(".scdaw-timeline__label-item")
      ?.forEach((node) => {
        const el = /** @type {HTMLElement} */ (node);
        const seekToLabel = () => {
          const beat = Number(el.dataset?.startBeat || 0);
          scdaw.seek?.(Math.round(beat * PPQN.Quarter));
        };
        el.addEventListener("click", (e) => {
          const target = /** @type {Element | null} */ (e.target);
          const remBtn = /** @type {HTMLElement | null} */ (
            target?.closest?.("[data-remove-label]") || null
          );
          if (remBtn) {
            e.stopPropagation?.();
            scdaw.sendCommand("remove_label", {
              labelId: remBtn.dataset.removeLabel,
            });
            return;
          }
          seekToLabel();
        });
        el.addEventListener("keydown", (e) => {
          if (e.key === "Delete" || e.key === "Backspace") {
            e.preventDefault?.();
            scdaw.sendCommand("remove_label", {
              labelId: el.dataset?.labelId,
            });
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault?.();
            seekToLabel();
          }
        });
      });

    srRoot.getElementById("add-drums-btn")?.addEventListener("click", () => {
      scdaw.sendCommand("add_track", { kind: "drums", name: "Drum Kit" });
    });

    srRoot.getElementById("add-synth-btn")?.addEventListener("click", () => {
      scdaw.sendCommand("add_track", { kind: "synth", name: "Lead Synth" });
    });

    srRoot.getElementById("add-audio-btn")?.addEventListener("click", () => {
      scdaw.sendCommand("add_track", { kind: "audio", name: "Audio Track" });
    });

    // Record Arm & Import Audio
    srRoot.querySelectorAll(".record-arm-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track;
        const currentProj = scdaw.getProject();
        const t = currentProj.tracks.find((x) => x.id === id);
        if (t) {
          scdaw.sendCommand("set_track_record_arm", {
            trackId: id,
            armed: !t.recordArm,
          });
        }
      });
      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault?.();
        e.stopPropagation?.();
        scdaw.midi?.startMidiLearn?.({
          trackId: btn.dataset.track,
          param: "recordArm",
          min: 0,
          max: 1,
          mode: "toggle",
          channel: "omni",
        });
      });
    });

    srRoot.querySelectorAll(".import-audio-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track || null;
        if (typeof document !== "undefined") {
          const input = document.createElement("input");
          input.type = "file";
          input.accept = "audio/*,.wav,.wave,.mp3,.ogg";
          input.onchange = async () => {
            const file = input.files?.[0];
            if (file) {
              await scdaw.importAudioFile(id, file);
            }
          };
          input.click();
        }
      });
    });

    // Drag-and-drop audio files directly onto audio lanes
    srRoot
      .querySelectorAll?.('.scdaw-timeline__lane[data-kind="audio"]')
      ?.forEach((el) => {
        const laneEl = /** @type {HTMLElement} */ (el);
        const trackId = laneEl.dataset?.track || null;
        laneEl.addEventListener("dragover", (e) => {
          e.preventDefault?.();
          laneEl.classList?.add("scdaw-timeline__lane--drop-target");
        });
        laneEl.addEventListener("dragleave", () => {
          laneEl.classList?.remove("scdaw-timeline__lane--drop-target");
        });
        laneEl.addEventListener("drop", async (e) => {
          e.preventDefault?.();
          laneEl.classList?.remove("scdaw-timeline__lane--drop-target");
          const files = extractDroppedAudioFiles(e.dataTransfer);
          if (files.length === 0) return;
          const rect = laneEl.getBoundingClientRect?.();
          let dropBeat = 0;
          if (rect && rect.width > 0 && Number.isFinite(e.clientX)) {
            const frac = Math.max(
              0,
              Math.min(1, (e.clientX - rect.left) / rect.width),
            );
            dropBeat = Number((frac * totalBeats).toFixed(2));
          }
          try {
            for (const file of files) {
              await scdaw.importAudioFile(trackId, file, { time: dropBeat });
            }
          } catch (err) {
            scdaw.reportError?.(err, { title: "Audio Import" });
          }
        });
      });

    // Ruler click/drag to seek playhead position
    const rulerEl = /** @type {HTMLElement | null} */ (
      srRoot.querySelector?.(".ruler-container") || null
    );
    if (rulerEl) {
      let isScrubbing = false;
      /** @param {PointerEvent} e */
      const seekFromEvent = (e) => {
        const rect = rulerEl.getBoundingClientRect?.();
        if (!rect || !rect.width) return;
        const proj = scdaw.project.get();
        const targetPpqn = calculateTimelineSeekPpqn({
          clientX: e.clientX,
          rect,
          lengthBars: proj.lengthBars,
          snapMode: this._snapMode || "beat",
          signature: proj.signature,
        });
        scdaw.seek?.(targetPpqn);
      };
      rulerEl.addEventListener("pointerdown", (e) => {
        isScrubbing = true;
        try {
          rulerEl.setPointerCapture?.(e.pointerId);
        } catch {}
        seekFromEvent(e);
        e.preventDefault?.();
      });
      rulerEl.addEventListener("pointermove", (e) => {
        if (!isScrubbing) return;
        seekFromEvent(e);
      });
      /** @param {PointerEvent} e */
      const endScrub = (e) => {
        if (!isScrubbing) return;
        isScrubbing = false;
        try {
          rulerEl.releasePointerCapture?.(e.pointerId);
        } catch {}
      };
      rulerEl.addEventListener("pointerup", endScrub);
      rulerEl.addEventListener("pointercancel", endScrub);
    }

    // Mute & Solo
    srRoot.querySelectorAll(".mute-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track;
        const currentProj = scdaw.getProject();
        const t = currentProj.tracks.find((x) => x.id === id);
        if (t) scdaw.sendCommand("set_track", { trackId: id, mute: !t.mute });
      });
      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault?.();
        e.stopPropagation?.();
        scdaw.midi?.startMidiLearn?.({
          trackId: btn.dataset.track,
          param: "mute",
          min: 0,
          max: 1,
          mode: "toggle",
          channel: "omni",
        });
      });
    });

    srRoot.querySelectorAll(".solo-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track;
        const currentProj = scdaw.getProject();
        const t = currentProj.tracks.find((x) => x.id === id);
        if (t) scdaw.sendCommand("set_track", { trackId: id, solo: !t.solo });
      });
      btn.addEventListener("contextmenu", (e) => {
        e.preventDefault?.();
        e.stopPropagation?.();
        scdaw.midi?.startMidiLearn?.({
          trackId: btn.dataset.track,
          param: "solo",
          min: 0,
          max: 1,
          mode: "toggle",
          channel: "omni",
        });
      });
    });

    // Automation Toggle
    srRoot.querySelectorAll(".auto-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track;
        if (!id) return;
        if (this._expandedAutomation.has(id)) {
          this._expandedAutomation.delete(id);
        } else {
          this._expandedAutomation.add(id);
        }
        this.render();
      });
    });

    // Delete Track
    srRoot.querySelectorAll(".delete-track-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", async (e) => {
        e.stopPropagation?.();
        const id = btn.dataset.track;
        const currentProj = scdaw.getProject();
        const t = currentProj.tracks.find((x) => x.id === id);
        if (t) {
          await scdaw.sendCommand("remove_track", { trackId: id });
        }
      });
    });

    // Automation Param Select
    srRoot.querySelectorAll(".auto-param-select").forEach((el) => {
      const sel = /** @type {HTMLSelectElement} */ (el);
      sel.addEventListener("change", (e) => {
        const id = sel.dataset.track;
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        if (!id || !target) return;
        this._selectedAutoParam.set(id, target.value);
        this.render();
      });
    });

    // Clear Automation
    srRoot.querySelectorAll(".clear-auto-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const trackId = btn.dataset.track;
        const param = btn.dataset.param;
        scdaw.sendCommand("clear_automation", { trackId, param });
      });
    });

    // Click on Automation Lane to Add/Update Point
    srRoot.querySelectorAll(".auto-lane").forEach((el) => {
      const lane = /** @type {HTMLElement} */ (el);
      lane.addEventListener("click", (e) => {
        const target = /** @type {Element | null} */ (e.target);
        const ptEl = /** @type {HTMLElement | null} */ (
          target?.closest?.(".auto-point") || null
        );
        if (ptEl) {
          // Click on point to delete it
          const trackId = ptEl.dataset.track;
          const param = ptEl.dataset.param;
          const time = Number(ptEl.dataset.time);
          const currentProj = scdaw.getProject();
          const trk = currentProj.tracks.find((x) => x.id === trackId);
          if (param && trk?.automation?.[param]) {
            const lanePts =
              /** @type {Array<{ time: number, value: number }>} */ (
                /** @type {unknown} */ (trk.automation[param])
              );
            const filtered = lanePts.filter(
              (pt) => Math.abs(pt.time - time) > 0.001,
            );
            scdaw.sendCommand("set_automation", {
              trackId,
              param,
              points: filtered,
            });
          }
          return;
        }

        const rect = lane.getBoundingClientRect?.() || {
          left: 0,
          top: 0,
          width: 100,
          height: 44,
        };
        const xNorm = Math.max(
          0,
          Math.min(1, (e.clientX - rect.left) / (rect.width || 1)),
        );
        const yNorm = Math.max(
          0,
          Math.min(1, 1 - (e.clientY - rect.top) / (rect.height || 1)),
        );

        const currentProj = scdaw.getProject();
        const totalBeats =
          computeProjectTotalPulses(
            /** @type {Partial<DawProject>} */ (
              /** @type {unknown} */ (currentProj)
            ),
          ) / PPQN.Quarter;
        const time = Math.round(xNorm * totalBeats * 4) / 4;
        const param = lane.dataset.param;

        let value = yNorm;
        if (param === "volume") {
          value = Math.round(yNorm * 1.5 * 100) / 100;
        } else if (param === "pan") {
          value = Math.round((yNorm * 2 - 1) * 100) / 100;
        } else if (param === "cutoff") {
          value = Math.round(yNorm * 20000);
        }

        scdaw.sendCommand("set_automation", {
          trackId: lane.dataset.track,
          param,
          time,
          value,
        });
      });
    });

    // Track re-ordering: touch & pointer drag handle and touch nudge buttons
    srRoot.querySelectorAll(".scdaw-timeline__nudge-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", (e) => {
        e.stopPropagation?.();
        const trackId = btn.dataset.track;
        const direction = btn.dataset.dir;
        if (trackId && direction) {
          scdaw.sendCommand("move_track", { trackId, direction });
        }
      });
    });

    srRoot.querySelectorAll(".scdaw-timeline__reorder-handle").forEach((el) => {
      const handle = /** @type {HTMLElement} */ (el);
      const trackId = handle.dataset.track;
      const index = Number(handle.dataset.index);
      const rowEl = /** @type {HTMLElement | null} */ (
        handle.closest(".scdaw-timeline__track")
      );
      if (trackId && !isNaN(index) && rowEl) {
        setupTrackReorderInteraction({
          handleEl: handle,
          trackRowEl: rowEl,
          trackId,
          index,
          totalTracks: p.tracks.length,
          rowHeight: 48,
          onReorder: (targetIndex) => {
            scdaw.sendCommand("move_track", { trackId, targetIndex });
          },
        });
      }
    });

    // Audio clip dragging, edge trimming/resizing, and keyboard nudging
    const currentBpm = p.bpm || 120;
    srRoot
      .querySelectorAll(".scdaw-timeline__clip--audio[data-clip]")
      .forEach((el) => {
        const clipEl = /** @type {HTMLElement} */ (el);
        const trackId = clipEl.dataset.track;
        const clipId = clipEl.dataset.clip;
        const currentProj = scdaw.getProject();
        const trk = currentProj.tracks?.find((x) => x.id === trackId);
        const clip = trk?.audioClips?.find((c) => c.id === clipId);
        const laneEl = /** @type {HTMLElement | null} */ (
          clipEl.closest(".scdaw-timeline__lane")
        );
        if (clip && trackId) {
          setupClipInteraction({
            clipEl,
            laneEl,
            clip,
            trackId,
            totalBeats,
            bpm: currentBpm,
            snapMode: this._snapMode || "beat",
            beatsPerBar: p.signature?.[0] || 4,
            onUpdate: (patch) => {
              scdaw.sendCommand("set_audio_clip", { trackId, clipId, patch });
            },
            onRemove: () => {
              scdaw.sendCommand("remove_audio_clip", { trackId, clipId });
            },
            onSplit: (splitBeat) => {
              scdaw.sendCommand("split_audio_clip", {
                trackId,
                clipId,
                splitBeat,
              });
            },
            onDuplicate: () => {
              scdaw.sendCommand("duplicate_audio_clip", { trackId, clipId });
            },
            onFadeChange: (fadePatch) => {
              scdaw.sendCommand("set_clip_fades", {
                trackId,
                clipId,
                ...fadePatch,
              });
            },
            onMuteToggle: () => {
              scdaw.sendCommand("silence_audio_clip", { trackId, clipId });
            },
            getPlayheadBeat: () =>
              (scdaw.getState?.().positionPpqn || 0) / PPQN.Quarter,
          });
        }
      });
    // Add Bar button & Project End Handle (pointer drag + keyboard slider)
    srRoot
      .getElementById("timeline-add-bar-btn")
      ?.addEventListener("click", (e) => {
        const cur = scdaw.getProject().lengthBars || 1;
        const delta = e.shiftKey ? 4 : 1;
        const lengthBars = Math.max(1, Math.min(512, cur + delta));
        scdaw.sendCommand("set_transport", { lengthBars });
      });

    const endHandle = srRoot.getElementById("timeline-end-handle");
    if (endHandle) {
      endHandle.addEventListener("pointerdown", (e) => {
        e.stopPropagation?.();
        e.preventDefault?.();
        const startX = e.clientX;
        const startBars = scdaw.getProject().lengthBars || 1;
        const ruler = srRoot.querySelector(".scdaw-timeline__ruler");
        const rulerWidth = ruler?.getBoundingClientRect?.().width || 300;
        const pxPerBar = Math.max(24, rulerWidth / Math.max(1, startBars));
        let previewBars = startBars;

        endHandle.classList.add("scdaw-timeline__end-handle--dragging");
        endHandle.setPointerCapture?.(e.pointerId);

        /** @param {PointerEvent} ev */
        const onMove = (ev) => {
          previewBars = calculateProjectBarsFromDrag({
            startBars,
            deltaX: ev.clientX - startX,
            pxPerBar,
          });
          endHandle.setAttribute("aria-valuenow", String(previewBars));
          endHandle.setAttribute("aria-valuetext", `${previewBars} bars`);
          endHandle.style.transform = `translateX(${ev.clientX - startX}px)`;
        };

        const onUp = () => {
          endHandle.classList.remove("scdaw-timeline__end-handle--dragging");
          endHandle.style.transform = "";
          endHandle.removeEventListener("pointermove", onMove);
          endHandle.removeEventListener("pointerup", onUp);
          endHandle.removeEventListener("pointercancel", onUp);
          if (previewBars !== startBars) {
            scdaw.sendCommand("set_transport", { lengthBars: previewBars });
          }
        };

        endHandle.addEventListener("pointermove", onMove);
        endHandle.addEventListener("pointerup", onUp);
        endHandle.addEventListener("pointercancel", onUp);
      });

      endHandle.addEventListener("keydown", (e) => {
        const step = e.shiftKey ? 4 : 1;
        let delta = 0;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") delta = step;
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") delta = -step;
        else return;

        e.preventDefault();
        const cur = scdaw.getProject().lengthBars || 1;
        const lengthBars = Math.max(1, Math.min(512, cur + delta));
        if (lengthBars !== cur) {
          scdaw.sendCommand("set_transport", { lengthBars });
        }
      });
    }
  }
}
defineElement("shadow-claw-daw-timeline", ShadowClawDawTimeline);
