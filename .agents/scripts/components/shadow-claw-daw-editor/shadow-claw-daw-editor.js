/** @import { DawNote, DawProject, DawTrack } from "../../types.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { CHORD_OPTIONS } from "./chord-options.js";
import { MAX_PITCH } from "./max-pitch.js";
import { MIN_PITCH } from "./min-pitch.js";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { buildChordNotes } from "./build-chord-notes.js";
import { calculateVelocityFromPointer } from "./calculate-velocity-from-pointer.js";
import { computeCellActiveMap } from "./compute-cell-active-map.js";
import { effect } from "shadow-claw/signals";
import { pitchToName } from "../../shadow-claw-daw/pitch-to-name.js";
import { ppqnToStep } from "../../shadow-claw-daw/ppqn-to-step.js";
import { resolveEditorScrollPosition } from "./resolve-editor-scroll-position.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { setupPianoRollKeyAudition } from "./setup-piano-roll-key-audition.js";
import { shouldPreserveEditorDom } from "./should-preserve-editor-dom.js";
import { stepsPerBar } from "../../shadow-claw-daw/steps-per-bar.js";

/**
 * Computes a fast structural hash of track notes to skip redundant DOM syncs.
 *
 * @param {DawNote[] | undefined} notes
 * @returns {string}
 */
function computeNotesSignature(notes) {
  if (!Array.isArray(notes) || notes.length === 0) return "0";
  let hash = notes.length;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    hash =
      ((hash * 31) ^
        ((n.position | 0) +
          ((n.pitch | 0) << 7) +
          ((n.duration | 0) << 14) +
          Math.round((n.velocity ?? 0.8) * 1000))) |
      0;
  }
  return `${notes.length}:${hash}`;
}

/**
 * Piano roll MIDI note and velocity editor Web Component (`<shadow-claw-daw-editor>`).
 */
export class ShadowClawDawEditor extends BaseElement {
  /**
   * Initializes editor shadow DOM and scroll/sync tracking fields.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {string | null} */
    this._selectedTrackId = null;
    /** @type {DawNote | null} */
    this._selectedNote = null;
    /** @type {string | null} */
    this._renderedTrackId = null;
    /** @type {number | null} */
    this._renderedNumSteps = null;
    /** @type {number | null} */
    this._gridScrollTop = null;
    /** @type {number | null} */
    this._gridScrollLeft = null;
    /** @type {string | null} */
    this._lastSyncedTrackId = null;
    /** @type {string | null} */
    this._lastSyncedNotesSig = null;
    /** @type {number | null} */
    this._lastSyncedNumSteps = null;
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Lifecycle hook rendering the piano roll and subscribing to project/track changes.
   *
   * @returns {void}
   */
  connectedCallback() {
    this.render();
    this._dispose = effect(() => {
      scdaw.project.get();
      const sharedTrackId = scdaw.selectedTrackId?.get();
      if (sharedTrackId) {
        this._selectedTrackId = sharedTrackId;
      }
      this.render();
    });
  }

  /**
   * Lifecycle hook disposing reactive subscriptions.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    if (this._dispose) this._dispose();
  }

  /**
   * Renders or updates the piano roll grid, preserving scroll and DOM when structure is unchanged.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const p = scdaw.project.get();
    const sharedTrackId = scdaw.selectedTrackId?.get();
    if (sharedTrackId && p.tracks.some((t) => t.id === sharedTrackId)) {
      this._selectedTrackId = sharedTrackId;
    } else if (
      !this._selectedTrackId ||
      !p.tracks.some((t) => t.id === this._selectedTrackId)
    ) {
      this._selectedTrackId =
        p.tracks.find((t) => t.kind === "synth")?.id || p.tracks[0]?.id || null;
    }

    const currentTrack = p.tracks.find((t) => t.id === this._selectedTrackId);
    const numSteps = (p.lengthBars || 1) * stepsPerBar(p.signature);

    const gridEl = this.shadowRoot.querySelector(".grid-area");
    const hasSkeleton = Boolean(gridEl);

    // Fast in-place DOM update when track and dimensions haven't changed:
    // Preserves scroll position, pointer/touch state, and active focus.
    if (
      shouldPreserveEditorDom({
        renderedTrackId: this._renderedTrackId,
        targetTrackId: this._selectedTrackId,
        renderedSteps: this._renderedNumSteps,
        targetSteps: numSteps,
        hasSkeleton,
      })
    ) {
      const notesSig = computeNotesSignature(currentTrack?.notes);
      if (
        this._lastSyncedTrackId !== this._selectedTrackId ||
        this._lastSyncedNotesSig !== notesSig ||
        this._lastSyncedNumSteps !== numSteps
      ) {
        this._syncNotes(currentTrack, numSteps);
      }
      return;
    }

    // Save previous scroll position before full render
    const savedScrollTop = gridEl ? gridEl.scrollTop : this._gridScrollTop;
    const savedScrollLeft = gridEl ? gridEl.scrollLeft : this._gridScrollLeft;

    this._renderSkeleton(p, currentTrack, numSteps);

    // Restore or compute initial scroll position
    const newGrid = this.shadowRoot.querySelector(".grid-area");
    if (newGrid) {
      const targetScrollTop = resolveEditorScrollPosition({
        currentScrollTop: savedScrollTop,
        notes: currentTrack?.notes,
        rowHeight: 22,
        viewportHeight: newGrid.clientHeight || 340,
      });
      newGrid.scrollTop = targetScrollTop;
      if (savedScrollLeft !== null) {
        newGrid.scrollLeft = savedScrollLeft;
      }

      newGrid.addEventListener(
        "scroll",
        () => {
          this._gridScrollTop = newGrid.scrollTop;
          this._gridScrollLeft = newGrid.scrollLeft;
        },
        { passive: true },
      );
    }

    this._renderedTrackId = this._selectedTrackId;
    this._renderedNumSteps = numSteps;
    this._lastSyncedTrackId = this._selectedTrackId;
    this._lastSyncedNotesSig = computeNotesSignature(currentTrack?.notes);
    this._lastSyncedNumSteps = numSteps;
    this._attachEventListeners();
  }

  /**
   * Updates active note cells and velocity stalk heights in place without rebuilding the DOM.
   *
   * @param {DawTrack | null | undefined} currentTrack
   * @param {number} numSteps
   * @returns {void}
   */
  _syncNotes(currentTrack, numSteps) {
    if (!this.shadowRoot) return;
    this._lastSyncedTrackId = this._selectedTrackId;
    this._lastSyncedNotesSig = computeNotesSignature(currentTrack?.notes);
    this._lastSyncedNumSteps = numSteps;

    // Update note inspector text
    const trackNameEl = this.shadowRoot.getElementById("inspector-track-name");
    if (trackNameEl) {
      trackNameEl.textContent = currentTrack?.name || "None";
    }
    const notesCountEl = this.shadowRoot.getElementById(
      "inspector-notes-count",
    );
    if (notesCountEl) {
      notesCountEl.textContent = String(currentTrack?.notes.length || 0);
    }

    // Fast O(1) set lookup for active cells
    const activeMap = computeCellActiveMap(currentTrack?.notes);
    const cells = this.shadowRoot.querySelectorAll(".pr-cell");
    for (let i = 0; i < cells.length; i++) {
      const cell = /** @type {HTMLElement} */ (cells[i]);
      const key = `${cell.dataset.pitch}:${cell.dataset.step}`;
      const active = activeMap.has(key);
      cell.classList.toggle("active", active);
      cell.setAttribute?.("aria-pressed", String(active));
    }

    // Pre-index step velocities in O(N) instead of 1,728 x N scans
    /** @type {Map<number, number>} */
    const stepVelMap = new Map();
    if (Array.isArray(currentTrack?.notes)) {
      for (const n of currentTrack.notes) {
        const st = ppqnToStep(n.position);
        const v = n.velocity ?? 0.8;
        const prev = stepVelMap.get(st) ?? 0;
        if (v > prev) stepVelMap.set(st, v);
      }
    }

    // Update velocity stalks
    const stalks = this.shadowRoot.querySelectorAll(".vel-stalk");
    const bars = this.shadowRoot.querySelectorAll(".vel-bar");
    for (let step = 0; step < numSteps && step < bars.length; step++) {
      const vel = stepVelMap.get(step) ?? 0;
      const hasNote = vel > 0;
      const velPct = hasNote ? Math.round(vel * 100) : 0;
      const bar = /** @type {HTMLElement | undefined} */ (bars[step]);
      if (bar) {
        bar.style.height = `${velPct}%`;
        bar.style.opacity = hasNote ? "1" : "0.1";
      }
      const stalk = /** @type {HTMLElement | undefined} */ (stalks[step]);
      if (stalk) {
        stalk.classList.toggle("has-note", hasNote);
        stalk.setAttribute?.("aria-valuenow", String(velPct));
        stalk.title = hasNote
          ? `Step ${step + 1}: Velocity ${velPct}% (drag to adjust)`
          : `Step ${step + 1}: Empty`;
      }
    }
  }

  /**
   * Renders the full piano roll DOM skeleton for the selected track and step count.
   *
   * @param {DawProject} p
   * @param {DawTrack | null | undefined} currentTrack
   * @param {number} numSteps
   * @returns {void}
   */
  _renderSkeleton(p, currentTrack, numSteps) {
    if (!this.shadowRoot) return;
    // Pre-index active cells & step velocities in O(N) once per skeleton build
    const activeMap = computeCellActiveMap(currentTrack?.notes);
    /** @type {Map<number, number>} */
    const stepVelMap = new Map();
    if (Array.isArray(currentTrack?.notes)) {
      for (const n of currentTrack.notes) {
        const st = ppqnToStep(n.position);
        const v = n.velocity ?? 0.8;
        const prev = stepVelMap.get(st) ?? 0;
        if (v > prev) stepVelMap.set(st, v);
      }
    }

    // Build all MIDI octave pitch rows (G9 down to C-1)
    const rows = [];
    for (let pitch = MAX_PITCH; pitch >= MIN_PITCH; pitch--) {
      rows.push({
        pitch,
        name: pitchToName(pitch),
        isBlack: pitchToName(pitch).includes("#"),
      });
    }

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-editor;
        }
        /* Mobile First Base Styles (Stacked responsive editor) */
        .scdaw-editor__container,
        .editor-container {
          display: flex;
          flex-direction: column;
          height: auto;
          overflow: hidden;
          box-sizing: border-box;
          width: 100%;
          max-width: 100%;
        }
        .scdaw-editor__inspector,
        .inspector {
          width: 100%;
          min-width: 0;
          background: var(--bg-card);
          border-right: none;
          border-bottom: 1px solid var(--border);
          padding: 0.4rem 0.6rem;
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.4rem;
          font-size: 0.75rem;
          box-sizing: border-box;
        }
        .scdaw-editor__grid,
        .grid-area {
          height: 260px;
          max-height: 260px;
          flex: none;
          display: flex;
          flex-direction: column;
          overflow: auto;
          background: #090e10;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-x pan-y;
          overscroll-behavior: contain;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        .pr-row {
          display: flex;
          height: 22px;
          min-height: 22px;
          flex-shrink: 0;
          min-width: max-content;
          width: 100%;
          border-bottom: 1px solid var(--border-subtle);
        }
        .pr-key {
          width: 48px;
          min-width: 48px;
          box-sizing: border-box;
          background: var(--bg-card);
          border-right: 1px solid var(--border);
          font-size: 0.65rem;
          font-family: var(--mono);
          display: flex;
          align-items: center;
          padding-left: 4px;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          -webkit-user-select: none;
          user-select: none;
          position: sticky;
          left: 0;
          z-index: 2;
        }
        .pr-key[data-pitch] {
          cursor: pointer;
          touch-action: none;
        }
        .pr-key.black {
          background: rgba(0, 0, 0, 0.4);
          color: #64748b;
        }
        .pr-key[data-pitch][aria-pressed="true"] {
          background: var(--accent);
          color: var(--on-accent, #00363a);
          font-weight: 700;
        }
        .pr-cells {
          display: flex;
          flex: 1;
        }
        .pr-cell {
          flex: 1;
          min-width: 24px;
          min-height: 22px;
          box-sizing: border-box;
          border-right: 1px solid var(--border-subtle);
          cursor: pointer;
          touch-action: manipulation;
          user-select: none;
          -webkit-user-select: none;
        }
        .pr-cell.beat-start {
          border-left: 1px solid rgba(128, 212, 219, 0.25);
        }
        .pr-cell.active {
          background: var(--accent);
          border-radius: 2px;
          box-shadow: inset 0 0 4px rgba(0,0,0,0.4);
        }

        /* Progressive Enhancement: Desktop Side-by-Side Inspector (>= 601px) */
        @container shadow-claw-daw-editor (min-width: 601px) {
          .scdaw-editor__container,
          .editor-container {
            flex-direction: row;
            height: 340px;
          }
          .scdaw-editor__inspector,
          .inspector {
            width: 170px;
            min-width: 140px;
            border-right: 1px solid var(--border);
            border-bottom: none;
            flex-direction: column;
            flex-wrap: nowrap;
            justify-content: flex-start;
          }
          .scdaw-editor__grid,
          .grid-area {
            flex: 1;
            height: auto;
            max-height: none;
          }
        }

        @supports not (container-type: inline-size) {
          @media (min-width: 601px) {
            .scdaw-editor__container,
            .editor-container {
              flex-direction: row;
              height: 340px;
            }
            .scdaw-editor__inspector,
            .inspector {
              width: 170px;
              min-width: 140px;
              border-right: 1px solid var(--border);
              border-bottom: none;
              flex-direction: column;
              flex-wrap: nowrap;
            }
            .scdaw-editor__grid,
            .grid-area {
              flex: 1;
              height: auto;
              max-height: none;
            }
          }
        }
        @media (pointer: coarse) {
          .pr-cell {
            min-width: 28px;
          }
          .vel-stalk {
            min-width: 28px;
          }
          #clear-track-notes-btn,
          #add-chord-select,
          #track-select {
            min-height: 44px;
          }
        }
        .velocity-stalks {
          display: flex;
          height: 40px;
          min-height: 40px;
          flex-shrink: 0;
          min-width: max-content;
          width: 100%;
          border-top: 1px solid var(--border);
          background: var(--bg-card);
          position: sticky;
          bottom: 0;
          z-index: 4;
        }
        .vel-key {
          z-index: 5;
          font-size: 0.6rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: var(--accent);
        }
        .vel-cells {
          display: flex;
          flex: 1;
        }
        .vel-stalk {
          flex: 1;
          min-width: 24px;
          box-sizing: border-box;
          border-right: 1px solid var(--border-subtle);
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding: 3px 0;
          cursor: ns-resize;
          touch-action: none;
          user-select: none;
        }
        .vel-stalk.beat-start {
          border-left: 1px solid rgba(128, 212, 219, 0.25);
        }
        .vel-stalk:hover {
          background: rgba(128, 212, 219, 0.06);
        }
        .vel-bar {
          width: 4px;
          background: var(--accent);
          border-radius: 2px;
          margin: 0 auto;
          pointer-events: none;
        }
      </style>
      <div class="daw-panel" role="region" aria-label="Piano Roll Note Editor">
        <div class="daw-panel-header">
          <div style="display:flex; align-items:center; gap:0.6rem;">
            <span>🎹 Note Editor (Piano Roll)</span>
            <select id="track-select" aria-label="Select track for Piano Roll editor" style="background:var(--bg-elevated); color:inherit; border:1px solid var(--border); border-radius:4px; font-size:0.75rem; padding:2px 4px;">
              ${p.tracks
                .map(
                  (t) =>
                    `<option value="${t.id}" ${t.id === this._selectedTrackId ? "selected" : ""}>${t.name} (${t.kind})</option>`,
                )
                .join("")}
            </select>
          </div>
          <button id="clear-track-notes-btn" type="button" class="btn btn-icon btn-danger" aria-label="Clear all notes on selected track">Clear Notes</button>
        </div>
        <div class="editor-container">
          <div class="inspector">
            <span style="font-weight:700; color:var(--accent);">Note Inspector</span>
            <div>Track: <strong id="inspector-track-name">${currentTrack?.name || "None"}</strong></div>
            <div>Total Notes: <strong id="inspector-notes-count">${currentTrack?.notes.length || 0}</strong></div>
            <div style="margin-top:auto;">
              <select
                id="add-chord-select"
                class="scdaw-editor__chord-select"
                aria-label="Insert major or minor chord"
                style="width:100%; background:var(--bg-elevated); color:inherit; border:1px solid var(--border); border-radius:4px; font-size:0.78rem; padding:6px 8px; cursor:pointer;"
              >
                <option value="">+ Add Chord...</option>
                <optgroup label="Major Chords">
                  ${CHORD_OPTIONS.filter((c) => c.quality === "major")
                    .map((c) => `<option value="${c.id}">${c.label}</option>`)
                    .join("")}
                </optgroup>
                <optgroup label="Minor Chords">
                  ${CHORD_OPTIONS.filter((c) => c.quality === "minor")
                    .map((c) => `<option value="${c.id}">${c.label}</option>`)
                    .join("")}
                </optgroup>
              </select>
            </div>
          </div>
          <div class="grid-area">
            <div role="grid" aria-label="Piano Roll Grid">
            ${(() => {
              const barStepCount = stepsPerBar(p.signature || [4, 4]);
              return rows
                .map(
                  (r) => `
              <div class="pr-row" role="row">
                <div class="pr-key ${r.isBlack ? "black" : ""}" role="button" tabindex="0" aria-pressed="false" aria-label="Audition ${r.name}" data-pitch="${r.pitch}">${r.name}</div>
                <div class="pr-cells">
                  ${Array.from({ length: numSteps }, (_, step) => {
                    const hasNote = activeMap.has(`${r.pitch}:${step}`);
                    const isBarStart = step % barStepCount === 0;
                    const isBeatStart = step % 4 === 0;
                    return `<div class="pr-cell ${hasNote ? "active" : ""} ${isBarStart ? "bar-start" : ""} ${isBeatStart ? "beat-start" : ""}" role="button" tabindex="0" aria-pressed="${hasNote}" aria-label="${r.name} step ${step + 1}" data-pitch="${r.pitch}" data-step="${step}"></div>`;
                  }).join("")}
                </div>
              </div>
            `,
                )
                .join("");
            })()}
            </div>
            <div class="velocity-stalks" role="group" aria-label="Note Velocity Lane">
              <div class="pr-key vel-key" title="Note Velocity (drag stalks vertically to adjust)">VEL</div>
              <div class="pr-cells vel-cells">
                ${(() => {
                  const barStepCount = stepsPerBar(p.signature || [4, 4]);
                  return Array.from({ length: numSteps }, (_, step) => {
                    const vel = stepVelMap.get(step) ?? 0;
                    const hasNote = vel > 0;
                    const velPct = hasNote ? Math.round(vel * 100) : 0;
                    const isBarStart = step % barStepCount === 0;
                    const isBeatStart = step % 4 === 0;
                    const title = hasNote
                      ? `Step ${step + 1}: Velocity ${velPct}% (drag to adjust)`
                      : `Step ${step + 1}: Empty`;
                    return `
                      <div class="vel-stalk ${isBarStart ? "bar-start" : ""} ${isBeatStart ? "beat-start" : ""} ${hasNote ? "has-note" : ""}" role="slider" tabindex="0" aria-label="Step ${step + 1} velocity" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${velPct}" data-step="${step}" title="${title}">
                        <div class="vel-bar" style="height:${velPct}%; opacity:${hasNote ? 1 : 0.1};"></div>
                      </div>
                    `;
                  }).join("");
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Attaches track selector, chord insert, key audition, cell toggle, and velocity stalk listeners.
   *
   * @returns {void}
   */
  _attachEventListeners() {
    if (!this.shadowRoot) return;

    // Track selector
    this.shadowRoot
      .getElementById("track-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        if (!target) return;
        this._selectedTrackId = target.value;
        if (typeof scdaw.selectTrack === "function") {
          scdaw.selectTrack(target.value);
        }
        this.render();
      });

    // Clear notes button
    this.shadowRoot
      .getElementById("clear-track-notes-btn")
      ?.addEventListener("click", () => {
        if (this._selectedTrackId) {
          scdaw.sendCommand("clear_notes", { trackId: this._selectedTrackId });
        }
      });

    // Add chord selector
    this.shadowRoot
      .getElementById("add-chord-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        const chordId = target?.value;
        if (!chordId || !this._selectedTrackId) return;
        const posPpqn = scdaw.state?.get?.()?.positionPpqn || 0;
        const step = Math.max(0, ppqnToStep(posPpqn));
        const chordNotes = buildChordNotes(chordId, { step });
        if (chordNotes.length > 0) {
          scdaw.sendCommand("write_notes", {
            trackId: this._selectedTrackId,
            notes: chordNotes,
            units: "steps",
            mode: "merge",
          });
        }
        if (target) target.value = "";
      });

    // Piano key pointer drag glissando, clicks, & keyboard Enter/Space -> audition pitch
    const gridArea = /** @type {HTMLElement | null} */ (
      this.shadowRoot.querySelector(".grid-area")
    );
    if (gridArea) {
      setupPianoRollKeyAudition(gridArea, {
        root: this.shadowRoot,
        getTrackId: () => this._selectedTrackId,
        previewNote: (trackId, pitch, velocity, duration) =>
          scdaw.previewNote?.(trackId, pitch, velocity, duration),
      });
    }

    // Note cell clicks & keyboard Enter/Space/Arrow navigation
    this.shadowRoot.querySelectorAll(".pr-cell").forEach((node) => {
      const cell = /** @type {HTMLElement} */ (node);
      /** @param {Event} e */
      const toggleCell = async (e) => {
        e.preventDefault?.();
        if (!this._selectedTrackId) return;
        const trackId = this._selectedTrackId;
        const pitch = Number(cell.dataset.pitch);
        const step = Number(cell.dataset.step);
        const res = await scdaw.sendCommand("toggle_step", {
          trackId,
          step,
          pitch,
        });
        if (res?.toggled === "on") {
          scdaw.previewNote?.(
            trackId,
            res.note?.pitch ?? pitch,
            res.note?.velocity ?? 0.85,
            res.note?.duration ?? 240,
          );
        }
      };
      cell.addEventListener("click", toggleCell);
      cell.addEventListener("keydown", (ev) => {
        const e = /** @type {KeyboardEvent} */ (ev);
        if (e.key === "Enter" || e.key === " ") {
          toggleCell(e);
        } else if (
          e.key === "ArrowRight" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown"
        ) {
          e.preventDefault?.();
          const curPitch = Number(cell.dataset.pitch);
          const curStep = Number(cell.dataset.step);
          const nextPitch =
            e.key === "ArrowUp"
              ? curPitch + 1
              : e.key === "ArrowDown"
                ? curPitch - 1
                : curPitch;
          const nextStep =
            e.key === "ArrowRight"
              ? curStep + 1
              : e.key === "ArrowLeft"
                ? curStep - 1
                : curStep;
          const target = /** @type {HTMLElement | null | undefined} */ (
            this.shadowRoot?.querySelector?.(
              `.pr-cell[data-pitch="${nextPitch}"][data-step="${nextStep}"]`,
            )
          );
          target?.focus?.();
        }
      });
    });

    // Velocity stalk click / vertical drag / keyboard ArrowUp & ArrowDown
    this.shadowRoot.querySelectorAll(".vel-stalk").forEach((node) => {
      const stalk = /** @type {HTMLElement} */ (node);
      /** @param {PointerEvent} e */
      const applyVelocityFromEvent = (e) => {
        if (!this._selectedTrackId) return;
        const step = Number(stalk.dataset.step);
        const rect =
          typeof stalk.getBoundingClientRect === "function"
            ? stalk.getBoundingClientRect()
            : null;
        const velocity = calculateVelocityFromPointer({
          clientY: e.clientY,
          rect,
        });
        scdaw.sendCommand("set_step_velocity", {
          trackId: this._selectedTrackId,
          step,
          velocity,
        });
      };

      stalk.addEventListener("keydown", (ev) => {
        const e = /** @type {KeyboardEvent} */ (ev);
        if (!this._selectedTrackId) return;
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault?.();
        const step = Number(stalk.dataset.step);
        const curPct = Number(stalk.getAttribute("aria-valuenow") || 0);
        const delta = e.shiftKey ? 10 : 5;
        const nextPct = Math.max(
          1,
          Math.min(100, curPct + (e.key === "ArrowUp" ? delta : -delta)),
        );
        scdaw.sendCommand("set_step_velocity", {
          trackId: this._selectedTrackId,
          step,
          velocity: Number((nextPct / 100).toFixed(2)),
        });
      });

      stalk.addEventListener("pointerdown", (ev) => {
        const e = /** @type {PointerEvent} */ (ev);
        if (typeof e.preventDefault === "function") e.preventDefault();
        applyVelocityFromEvent(e);

        if (typeof window !== "undefined") {
          /** @param {PointerEvent} moveEvent */
          const onMove = (moveEvent) => applyVelocityFromEvent(moveEvent);
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
          window.addEventListener("pointercancel", onUp);
        }
      });
    });
  }
}
defineElement("shadow-claw-daw-editor", ShadowClawDawEditor);
