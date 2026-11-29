/** @import { DawAudioClip, DawEngineState, DawTrack } from "../../types.js" */
/** @import { WaveSelection } from "../types.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { SPECTROGRAM_PALETTES } from "../../shadow-claw-daw-spectral-dsp/spectrogram-palettes.js";
import { SPECTROGRAM_SCALES } from "../../shadow-claw-daw-spectral-dsp/spectrogram-scales.js";
import { applyEnvelopePointDrag } from "./apply-envelope-point-drag.js";
import { clampWaveSelection } from "./clamp-wave-selection.js";
import { computeSpectrogram } from "../../shadow-claw-daw-spectral-dsp/compute-spectrogram.js";
import { computeWavePlayheadState } from "./compute-wave-playhead-state.js";
import { computeWaveViewport } from "./compute-wave-viewport.js";
import { effect } from "shadow-claw/signals";
import { extractClipDisplayWindow } from "./extract-clip-display-window.js";
import { extractDroppedAudioFiles } from "../shadow-claw-daw-timeline/extract-dropped-audio-files.js";
import { installPageSwipeGuard } from "../shadow-claw-daw-styles/install-page-swipe-guard.js";
import { renderSpectrogramSvg } from "./render-spectrogram-svg.js";
import { renderWaveformSvg } from "./render-waveform-svg.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { snapSelectionToZeroCrossings } from "./snap-selection-to-zero-crossings.js";
import "../shadow-claw-daw-spectrum/shadow-claw-daw-spectrum.js";

/**
 * Audio clip with optional legacy sample/muted fields.
 *
 * @typedef {DawAudioClip & { sample?: string, muted?: boolean }} WaveEditorClip
 */

/**
 * Interactive waveform, spectrogram, and offline DSP audio clip editor component.
 */
export class ShadowClawDawWaveEditor extends BaseElement {
  /**
   * Creates a `<shadow-claw-daw-wave-editor>` element and initializes view state.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {string | null} */
    this._selectedClipId = null;
    /** @type {number} */
    this._zoom = 1;
    /** @type {number} */
    this._scrollFrac = 0;
    /** @type {boolean} */
    this._zeroCrossingSnap = true;
    /** @type {boolean} */
    this._envelopeMode = false;
    /** @type {"waveform" | "spectrogram" | "split"} */
    this._viewMode = "waveform"; // "waveform" | "spectrogram" | "split"
    /** @type {string} */
    this._palette = "roseus";
    /** @type {"linear" | "logarithmic" | "mel"} */
    this._specScale = "logarithmic";
    /** @type {boolean} */
    this._showSpectrum = false;
    /** @type {(WaveSelection & { lengthSec: number }) | null} */
    this._selection = null;
    /** @type {string} */
    this._statusMessage = "";
    /** @type {number | null} */
    this._rafId = null;
    /** @type {{ clip: WaveEditorClip | null, bpm: number, vp: { viewStartSec: number, viewEndSec: number, viewDurSec: number } } | null} */
    this._lastView = null;
    /** @type {(() => void) | null} */
    this._cleanupSwipeGuard = null;
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Installs swipe guard, subscribes to project signals, and starts playhead tracking.
   *
   * @returns {void}
   */
  connectedCallback() {
    this._cleanupSwipeGuard?.();
    this._cleanupSwipeGuard = installPageSwipeGuard(this);
    this.render();
    this._dispose = effect(() => {
      scdaw.project.get();
      scdaw.selectedTrackId?.get();
      scdaw.liveRevision?.get?.();
      this.render();
    });
    if (typeof requestAnimationFrame === "function") {
      this._startPlayheadLoop();
    }
  }

  /**
   * Cancels playhead animation frame, swipe guard, and reactive effects on disconnect.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    if (this._rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (this._cleanupSwipeGuard) {
      this._cleanupSwipeGuard();
      this._cleanupSwipeGuard = null;
    }
    if (this._dispose) this._dispose();
  }

  /**
   * Starts a requestAnimationFrame loop that updates the playhead marker when position changes.
   *
   * @returns {void}
   */
  _startPlayheadLoop() {
    let lastPpqn = -1;
    /** @type {boolean | null} */
    let lastPlaying = null;
    const update = () => {
      const s = scdaw.getState();
      const ppqn =
        s.playing && typeof scdaw.getExactPlayheadPpqn === "function"
          ? scdaw.getExactPlayheadPpqn()
          : s.positionPpqn || 0;
      if (ppqn !== lastPpqn || s.playing !== lastPlaying) {
        lastPpqn = ppqn;
        lastPlaying = s.playing;
        this._updatePlayhead(s, ppqn);
      }
      this._rafId = requestAnimationFrame(update);
    };
    this._rafId = requestAnimationFrame(update);
  }

  /**
   * Updates the DOM position and visibility of the wave editor playhead line.
   *
   * @param {DawEngineState | null} [stateOverride=null]
   * @param {number | null} [ppqnOverride=null]
   * @returns {void}
   */
  _updatePlayhead(stateOverride = null, ppqnOverride = null) {
    const marker = this.shadowRoot?.getElementById("wave-playhead");
    if (!marker) return;
    if (!this._lastView || !this._lastView.clip) {
      marker.style.display = "none";
      return;
    }
    const s = stateOverride || scdaw.getState();
    const ppqn =
      ppqnOverride !== null
        ? ppqnOverride
        : s.playing && typeof scdaw.getExactPlayheadPpqn === "function"
          ? scdaw.getExactPlayheadPpqn()
          : s.positionPpqn || 0;
    const { clip, bpm, vp } = this._lastView;
    const cursor = computeWavePlayheadState({
      playing: Boolean(s.playing),
      positionPpqn: ppqn,
      clip,
      bpm,
      viewStartSec: vp.viewStartSec,
      viewEndSec: vp.viewEndSec,
    });
    if (cursor.visible) {
      marker.style.display = "block";
      marker.style.left = `${cursor.leftPct}%`;
    } else {
      marker.style.display = "none";
    }
  }

  /**
   * Resolves the currently active audio track, clip, and track clip list.
   *
   * @returns {{ track: DawTrack | null, clip: WaveEditorClip | null, clips: WaveEditorClip[] }}
   */
  _resolveActiveClip() {
    const p = scdaw.getProject();
    const selTrackId = scdaw.selectedTrackId?.get?.();
    const audioTracks = (p.tracks || []).filter((t) => t.kind === "audio");
    const track = /** @type {DawTrack | null} */ (
      /** @type {unknown} */ (
        audioTracks.find((t) => t.id === selTrackId) ||
          audioTracks.find((t) => (t.audioClips || []).length > 0) ||
          audioTracks[0] ||
          null
      )
    );
    if (!track) return { track: null, clip: null, clips: [] };
    const clips = /** @type {WaveEditorClip[]} */ (track.audioClips || []);
    const clip =
      clips.find((c) => c.id === this._selectedClipId) || clips[0] || null;
    if (clip) this._selectedClipId = clip.id;
    return { track, clip, clips };
  }

  /**
   * Executes an asynchronous editing or DSP action with status updates and error reporting.
   *
   * @param {string} label
   * @param {() => Promise<void>} fn
   * @returns {Promise<void>}
   */
  async _runAction(label, fn) {
    try {
      await fn();
      this._statusMessage = `${label} applied`;
      this._updateStatusEl();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      this._statusMessage = msg || `Failed: ${label}`;
      this._updateStatusEl();
      scdaw.reportError?.(err, {
        title: "Audio Editor Error",
        context: label,
      });
    }
  }

  /**
   * Refreshes the status readout element in Shadow DOM.
   *
   * @returns {void}
   */
  _updateStatusEl() {
    const el = this.shadowRoot?.getElementById("wave-status");
    if (el) el.textContent = this._statusMessage || "Ready";
  }

  /**
   * Renders the wave editor Shadow DOM and binds interactive listeners.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const p = scdaw.getProject();
    const { track, clip, clips } = this._resolveActiveClip();
    const sampleBuf = clip
      ? scdaw.getSample?.(clip.sample || clip.sampleKey)
      : null;
    const bpm = p.bpm || 120;
    const {
      channels,
      durationSec: clipDurSec,
      sampleRate: sr,
    } = extractClipDisplayWindow(sampleBuf, clip, bpm);
    const vp = computeWaveViewport({
      durationSec: clipDurSec,
      zoom: this._zoom,
      scrollFrac: this._scrollFrac,
    });
    this._lastView = { clip, bpm, vp };
    const waveSvgHtml = clip
      ? renderWaveformSvg({
          channels,
          durationSec: clipDurSec,
          viewStartSec: vp.viewStartSec,
          viewEndSec: vp.viewEndSec,
          selection: this._selection,
          clip,
          sampleRate: sr,
        })
      : `<div class="scdaw-wave__empty">Select an audio track or generate/import an audio clip to edit waveforms.</div>`;

    let stageBodyHtml = waveSvgHtml;
    if (
      clip &&
      (this._viewMode === "spectrogram" || this._viewMode === "split")
    ) {
      const pcm = channels[0] || new Float32Array(0);
      const sFrame = Math.floor(vp.viewStartSec * sr);
      const eFrame = Math.min(pcm.length, Math.ceil(vp.viewEndSec * sr));
      const sg = computeSpectrogram(
        pcm.subarray(sFrame, Math.max(sFrame + 1, eFrame)),
        {
          fftSize: 512,
          hopSize: 128,
          rows: 28,
          scale: this._specScale,
          sampleRate: sr,
        },
      );
      const sgSvg = renderSpectrogramSvg({
        spectrogram: sg,
        palette: this._palette,
        height: this._viewMode === "split" ? 90 : 160,
      });
      stageBodyHtml =
        this._viewMode === "split"
          ? `<div style="display:flex;flex-direction:column;height:100%;">${waveSvgHtml.replace('class="scdaw-wave__svg"', 'class="scdaw-wave__svg" style="height:50%;"')}${sgSvg.replace('class="scdaw-wave__svg scdaw-wave__svg--spectrogram"', 'class="scdaw-wave__svg scdaw-wave__svg--spectrogram" style="height:50%;"')}</div>`
          : sgSvg;
    }

    const selSummary =
      this._selection && this._selection.lengthSec > 0.001
        ? `Sel: ${this._selection.startSec.toFixed(2)}s–${this._selection.endSec.toFixed(2)}s (${this._selection.lengthSec.toFixed(2)}s)`
        : "No range selected (full clip)";

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-wave-editor;
        }
        .scdaw-wave {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          padding: 0.65rem;
          background: var(--bg-panel, #12181a);
          border: 1px solid var(--border, #3f4849);
          border-radius: 6px;
          color: var(--text, #dde4e4);
        }
        .scdaw-wave__header,
        .scdaw-wave__toolbar {
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }
        .scdaw-wave__controls-row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.35rem;
        }
        .scdaw-wave button,
        .scdaw-wave select,
        .scdaw-wave input {
          font: inherit;
          color: inherit;
          min-height: 30px;
        }
        .scdaw-wave__stage {
          position: relative;
          width: 100%;
          height: 150px;
          background: var(--bg-app, #0b1011);
          border: 1px solid var(--border, #3f4849);
          border-radius: 4px;
          overflow: hidden;
          cursor: crosshair;
          touch-action: none;
          user-select: none;
        }
        .scdaw-wave__stage--drop-target {
          outline: 2px dashed var(--shadow-claw-accent, #80d4db);
          outline-offset: -2px;
          background: rgba(128, 212, 219, 0.12);
        }
        .scdaw-wave__stage:focus-visible,
        .scdaw-wave button:focus-visible,
        .scdaw-wave select:focus-visible {
          outline: 2px solid var(--accent, #80d4db);
          outline-offset: 2px;
        }
        .scdaw-wave__svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .scdaw-wave__playhead {
          position: absolute;
          top: 0;
          bottom: 0;
          width: 2px;
          background: var(--shadow-claw-accent, #80d4db);
          box-shadow: 0 0 6px rgba(128, 212, 219, 0.75);
          pointer-events: none;
          z-index: 4;
          transform: translateX(-1px);
        }
        .scdaw-wave__empty {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          padding: 1rem;
          text-align: center;
          font-size: 0.8rem;
          color: var(--shadow-claw-text-secondary, #94a3b8);
        }
        .scdaw-wave__footer {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 0.4rem;
          font-size: 0.72rem;
          color: var(--shadow-claw-text-secondary, #94a3b8);
        }
        @container shadow-claw-daw-wave-editor (min-width: 640px) {
          .scdaw-wave__header {
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
          }
          .scdaw-wave__toolbar {
            flex-direction: row;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
          }
          .scdaw-wave__stage {
            height: 180px;
          }
        }
        @supports not (container-type: inline-size) {
          @media (min-width: 640px) {
            .scdaw-wave__header {
              flex-direction: row;
              justify-content: space-between;
              align-items: center;
            }
            .scdaw-wave__toolbar {
              flex-direction: row;
              flex-wrap: wrap;
              justify-content: space-between;
              align-items: center;
            }
            .scdaw-wave__stage {
              height: 180px;
            }
          }
        }
        @media (pointer: coarse) {
          .scdaw-wave button,
          .scdaw-wave select {
            min-height: 44px;
            min-width: 44px;
          }
        }
      </style>
      <section class="scdaw-wave" data-no-swipe="true" data-no-nav="true" role="region" aria-label="Waveform and Audio Clip Editor">
        <div class="scdaw-wave__header">
          <div class="scdaw-wave__controls-row">
            <strong>🌊 Wave Editor</strong>
            <select id="wave-clip-select" aria-label="Select audio clip to edit">
              ${
                clips.length
                  ? clips
                      .map(
                        (c) =>
                          `<option value="${c.id}" ${c.id === clip?.id ? "selected" : ""}>${track?.name || "Audio"}: ${c.name}</option>`,
                      )
                      .join("")
                  : `<option value="">No audio clips</option>`
              }
            </select>
          </div>
          <div class="scdaw-wave__controls-row">
            <button id="wave-zoom-out" type="button" class="btn btn-icon" aria-label="Zoom out waveform">−</button>
            <button id="wave-zoom-reset" type="button" class="btn btn-icon" aria-label="Reset waveform zoom">${this._zoom}x</button>
            <button id="wave-zoom-in" type="button" class="btn btn-icon" aria-label="Zoom in waveform">+</button>
            <button id="wave-zc-toggle" type="button" class="btn btn-icon ${this._zeroCrossingSnap ? "btn-primary" : ""}" aria-pressed="${this._zeroCrossingSnap}" title="Snap selection to zero crossings">ZC Snap</button>
            <button id="wave-env-toggle" type="button" class="btn btn-icon ${this._envelopeMode ? "btn-primary" : ""}" aria-pressed="${this._envelopeMode}" title="Toggle clip gain envelope editing">Envelope</button>
            <select id="wave-view-select" aria-label="Waveform or Spectrogram display mode">
              <option value="waveform" ${this._viewMode === "waveform" ? "selected" : ""}>Waveform</option>
              <option value="spectrogram" ${this._viewMode === "spectrogram" ? "selected" : ""}>Spectrogram</option>
              <option value="split" ${this._viewMode === "split" ? "selected" : ""}>Split View</option>
            </select>
            <select id="wave-palette-select" aria-label="Spectrogram color palette">
              ${SPECTROGRAM_PALETTES.map((pal) => `<option value="${pal}" ${this._palette === pal ? "selected" : ""}>${pal}</option>`).join("")}
            </select>
            <select id="wave-scale-select" aria-label="Spectrogram frequency scale">
              ${SPECTROGRAM_SCALES.map((sc) => `<option value="${sc}" ${this._specScale === sc ? "selected" : ""}>${sc}</option>`).join("")}
            </select>
            <button id="wave-spectrum-toggle" type="button" class="btn btn-icon ${this._showSpectrum ? "btn-primary" : ""}" aria-pressed="${this._showSpectrum}" title="Toggle Plot Spectrum frequency analyzer">📊 Spectrum</button>
            <select id="wave-gen-select" aria-label="Audio generator type">
              <option value="tone">Tone</option>
              <option value="noise">Noise</option>
              <option value="dtmf">DTMF</option>
              <option value="silence">Silence</option>
            </select>
            <button id="wave-gen-btn" type="button" class="btn btn-icon" aria-label="Generate new audio clip">+ Generate</button>
          </div>
        </div>

        <div id="wave-stage" class="scdaw-wave__stage" data-no-swipe="true" data-no-nav="true" tabindex="0" role="region" aria-label="Interactive audio waveform canvas">
          ${stageBodyHtml}
          <div id="wave-playhead" class="scdaw-wave__playhead" aria-hidden="true" style="display:none;left:0%;"></div>
        </div>

        <div class="scdaw-wave__toolbar" role="toolbar" aria-label="Audio clip editing and DSP actions">
          <div class="scdaw-wave__controls-row" role="group" aria-label="Clip edit operations">
            <button type="button" class="btn btn-icon wave-op-btn" data-op="split" ${!clip ? "disabled" : ""}>Split</button>
            <button type="button" class="btn btn-icon wave-op-btn" data-op="split_at_silences" ${!clip ? "disabled" : ""}>Split Silences</button>
            <button type="button" class="btn btn-icon wave-op-btn" data-op="trim" ${!clip || !this._selection?.lengthSec ? "disabled" : ""}>Trim</button>
            <button type="button" class="btn btn-icon wave-op-btn" data-op="silence_range" ${!clip || !this._selection?.lengthSec ? "disabled" : ""}>Silence</button>
            <button type="button" class="btn btn-icon wave-op-btn" data-op="duplicate" ${!clip ? "disabled" : ""}>Duplicate</button>
            <button type="button" class="btn btn-icon wave-op-btn" data-op="mute" ${!clip ? "disabled" : ""}>${clip?.muted ? "Unmute" : "Mute"}</button>
            <button id="wave-add-label-btn" type="button" class="btn btn-icon" ${!clip ? "disabled" : ""}>+ Label</button>
          </div>
          <div class="scdaw-wave__controls-row" role="group" aria-label="Offline DSP processors">
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="normalize" ${!clip ? "disabled" : ""}>Normalize</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="loudness" ${!clip ? "disabled" : ""}>Loudness</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="amplify" ${!clip ? "disabled" : ""}>Amplify +3dB</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="remove_dc" ${!clip ? "disabled" : ""}>Remove DC</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="reverse" ${!clip ? "disabled" : ""}>Reverse</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="invert" ${!clip ? "disabled" : ""}>Invert</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="click_removal" ${!clip ? "disabled" : ""}>De-Click</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="fade_in" ${!clip ? "disabled" : ""}>Fade In</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="fade_out" ${!clip ? "disabled" : ""}>Fade Out</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="bake_fades" ${!clip ? "disabled" : ""}>Bake Fades</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="truncate_silence" ${!clip ? "disabled" : ""}>Truncate Silence</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="change_tempo" ${!clip ? "disabled" : ""}>Tempo +10%</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="change_pitch" ${!clip ? "disabled" : ""}>Pitch +2st</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="change_speed" ${!clip ? "disabled" : ""}>Speed +10%</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="noise_profile" ${!clip ? "disabled" : ""}>Get Noise Profile</button>
            <button type="button" class="btn btn-icon wave-dsp-btn" data-effect="noise_reduction" ${!clip ? "disabled" : ""}>Reduce Noise</button>
          </div>
        </div>

        ${this._showSpectrum ? `<shadow-claw-daw-spectrum></shadow-claw-daw-spectrum>` : ""}

        <div class="scdaw-wave__footer">
          <span id="wave-selection-readout">${selSummary}</span>
          <span id="wave-status" aria-live="polite">${this._statusMessage || "Ready"}</span>
        </div>
      </section>
    `;

    this._attachListeners({ track, clip, channels, sr, clipDurSec, vp, bpm });
    this._updatePlayhead();
  }

  /**
   * Attaches DOM, DSP, edit operation, drag-and-drop, and pointer listeners.
   *
   * @param {{ track: DawTrack | null, clip: WaveEditorClip | null, channels: Float32Array[], sr: number, clipDurSec: number, vp: { viewStartSec: number, viewEndSec: number, viewDurSec: number }, bpm: number }} context
   * @returns {void}
   */
  _attachListeners({ track, clip, channels, sr, clipDurSec, vp, bpm }) {
    const srRoot = this.shadowRoot;
    if (!srRoot) return;
    srRoot
      .getElementById("wave-clip-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        this._selectedClipId = target?.value || null;
        this._selection = null;
        this.render();
      });

    srRoot.getElementById("wave-zoom-in")?.addEventListener("click", () => {
      this._zoom = Math.min(64, this._zoom * 2);
      this.render();
    });
    srRoot.getElementById("wave-zoom-out")?.addEventListener("click", () => {
      this._zoom = Math.max(1, this._zoom / 2);
      this.render();
    });
    srRoot.getElementById("wave-zoom-reset")?.addEventListener("click", () => {
      this._zoom = 1;
      this._scrollFrac = 0;
      this.render();
    });
    srRoot.getElementById("wave-zc-toggle")?.addEventListener("click", () => {
      this._zeroCrossingSnap = !this._zeroCrossingSnap;
      this.render();
    });
    srRoot.getElementById("wave-env-toggle")?.addEventListener("click", () => {
      this._envelopeMode = !this._envelopeMode;
      this.render();
    });
    srRoot
      .getElementById("wave-view-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        this._viewMode = /** @type {"waveform" | "spectrogram" | "split"} */ (
          target?.value || "waveform"
        );
        this.render();
      });
    srRoot
      .getElementById("wave-palette-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        this._palette = target?.value || "roseus";
        this.render();
      });
    srRoot
      .getElementById("wave-scale-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        this._specScale = /** @type {"linear" | "logarithmic" | "mel"} */ (
          target?.value || "logarithmic"
        );
        this.render();
      });
    srRoot
      .getElementById("wave-spectrum-toggle")
      ?.addEventListener("click", () => {
        this._showSpectrum = !this._showSpectrum;
        this.render();
      });
    srRoot.getElementById("wave-gen-btn")?.addEventListener("click", () => {
      const genSelect = /** @type {HTMLSelectElement | null} */ (
        srRoot.getElementById("wave-gen-select")
      );
      const generator = genSelect?.value || "tone";
      this._runAction(`Generate ${generator}`, async () => {
        const res = await scdaw.sendCommand("generate_audio_clip", {
          trackId: track?.id || null,
          generator,
          params: { durationSec: 1.0 },
        });
        if (res?.clipId) this._selectedClipId = res.clipId;
      });
    });

    // DSP processor buttons
    srRoot.querySelectorAll(".wave-dsp-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", () => {
        if (!track || !clip) return;
        const effect = btn.dataset.effect || "";
        const defaultParams =
          effect === "amplify"
            ? { gainDb: 3 }
            : effect === "loudness"
              ? { mode: "lufs", targetLufs: -14 }
              : effect === "normalize"
                ? { targetDb: -1 }
                : effect === "change_tempo"
                  ? { tempoMultiplier: 1.1 }
                  : effect === "change_pitch"
                    ? { semitones: 2 }
                    : effect === "change_speed"
                      ? { rate: 1.1 }
                      : effect === "truncate_silence"
                        ? {
                            thresholdDb: -40,
                            minDurationSec: 0.25,
                            truncateToSec: 0.05,
                          }
                        : {};
        this._runAction(btn.textContent || effect, async () => {
          await scdaw.sendCommand("process_audio_clip", {
            trackId: track.id,
            clipId: clip.id,
            effect,
            params: defaultParams,
            startSec: this._selection?.lengthSec
              ? this._selection.startSec
              : null,
            endSec: this._selection?.lengthSec ? this._selection.endSec : null,
          });
        });
      });
    });

    // Edit operation buttons
    srRoot.querySelectorAll(".wave-op-btn").forEach((el) => {
      const btn = /** @type {HTMLElement} */ (el);
      btn.addEventListener("click", () => {
        if (!track || !clip) return;
        const op = btn.dataset.op || "";
        /** @param {number} s */
        const secToBeat = (s) => (s * bpm) / 60;
        this._runAction(btn.textContent || op, async () => {
          if (op === "split") {
            const splitSec = this._selection?.lengthSec
              ? this._selection.startSec
              : clipDurSec / 2;
            await scdaw.sendCommand("split_audio_clip", {
              trackId: track.id,
              clipId: clip.id,
              splitBeat: Number((clip.time + secToBeat(splitSec)).toFixed(3)),
            });
          } else if (op === "trim" && this._selection?.lengthSec) {
            const sel = this._selection;
            this._selection = null;
            this._zoom = 1;
            this._scrollFrac = 0;
            await scdaw.sendCommand("trim_audio_clip", {
              trackId: track.id,
              clipId: clip.id,
              startBeat: Number(
                (clip.time + secToBeat(sel.startSec)).toFixed(3),
              ),
              endBeat: Number((clip.time + secToBeat(sel.endSec)).toFixed(3)),
            });
            this.render();
          } else if (op === "silence_range" && this._selection?.lengthSec) {
            const sel = this._selection;
            this._selection = null;
            await scdaw.sendCommand("silence_clip_range", {
              trackId: track.id,
              clipId: clip.id,
              startBeat: Number(
                (clip.time + secToBeat(sel.startSec)).toFixed(3),
              ),
              endBeat: Number((clip.time + secToBeat(sel.endSec)).toFixed(3)),
            });
            this.render();
          } else if (op === "split_at_silences") {
            this._selection = null;
            await scdaw.sendCommand("split_at_silences", {
              trackId: track.id,
              clipId: clip.id,
              thresholdDb: -40,
              minDurationSec: 0.25,
            });
            this.render();
          } else if (op === "duplicate") {
            await scdaw.sendCommand("duplicate_audio_clip", {
              trackId: track.id,
              clipId: clip.id,
            });
          } else if (op === "mute") {
            await scdaw.sendCommand("silence_audio_clip", {
              trackId: track.id,
              clipId: clip.id,
            });
          }
        });
      });
    });

    srRoot
      .getElementById("wave-add-label-btn")
      ?.addEventListener("click", () => {
        if (!clip) return;
        /** @param {number} s */
        const secToBeat = (s) => (s * bpm) / 60;
        const startBeat = this._selection?.lengthSec
          ? Number((clip.time + secToBeat(this._selection.startSec)).toFixed(3))
          : Number((clip.time || 0).toFixed(3));
        const endBeat = this._selection?.lengthSec
          ? Number((clip.time + secToBeat(this._selection.endSec)).toFixed(3))
          : startBeat;
        this._runAction("Add Label", async () => {
          await scdaw.sendCommand("add_label", {
            title: clip.name || "Clip Marker",
            startBeat,
            endBeat,
          });
        });
      });

    // Stage pointer selection, envelope dragging & drag-and-drop import
    const stage = srRoot.getElementById("wave-stage");
    if (stage) {
      stage.addEventListener("dragover", (e) => {
        e.preventDefault?.();
        stage.classList?.add("scdaw-wave__stage--drop-target");
      });
      stage.addEventListener("dragleave", () => {
        stage.classList?.remove("scdaw-wave__stage--drop-target");
      });
      stage.addEventListener("drop", (e) => {
        e.preventDefault?.();
        stage.classList?.remove("scdaw-wave__stage--drop-target");
        const files = extractDroppedAudioFiles(e.dataTransfer);
        if (files.length === 0) return;
        this._runAction("Import Audio", async () => {
          for (const file of files) {
            const res = await scdaw.importAudioFile(track?.id || null, file, {
              time: 0,
            });
            if (res?.clipId) this._selectedClipId = res.clipId;
          }
        });
      });
    }
    if (stage && clip && track) {
      let draggingSel = false;
      let selAnchorSec = 0;
      let draggingEnvIdx = -1;
      /** @type {Array<{ time: number, value: number }> | null} */
      let originalEnvPts = null;

      /** @param {number} clientX */
      const xToSec = (clientX) => {
        const rect = stage.getBoundingClientRect?.() || { left: 0, width: 600 };
        const frac = Math.max(
          0,
          Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)),
        );
        return vp.viewStartSec + frac * vp.viewDurSec;
      };
      /** @param {number} clientY */
      const yToVal = (clientY) => {
        const rect = stage.getBoundingClientRect?.() || { top: 0, height: 160 };
        const frac = Math.max(
          0,
          Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)),
        );
        return Number(((1 - frac) * 2).toFixed(3));
      };

      stage.addEventListener("pointerdown", (e) => {
        const target = /** @type {Element | null} */ (e.target);
        const ptEl = /** @type {HTMLElement | null} */ (
          target?.closest?.(".scdaw-wave__env-point") || null
        );
        if (ptEl) {
          draggingEnvIdx = Number(ptEl.dataset.index);
          originalEnvPts = (clip.gainEnvelope || []).map((p) => ({ ...p }));
          stage.setPointerCapture?.(e.pointerId);
          return;
        }
        if (this._envelopeMode) {
          const t = xToSec(e.clientX);
          const v = yToVal(e.clientY);
          this._runAction("Add Envelope Point", async () => {
            await scdaw.sendCommand("set_clip_gain_envelope", {
              trackId: track.id,
              clipId: clip.id,
              point: { time: t, value: v },
            });
          });
          return;
        }
        draggingSel = true;
        selAnchorSec = xToSec(e.clientX);
        this._selection = clampWaveSelection({
          startSec: selAnchorSec,
          endSec: selAnchorSec,
          durationSec: clipDurSec,
        });
        stage.setPointerCapture?.(e.pointerId);
      });

      stage.addEventListener("pointermove", (e) => {
        if (draggingEnvIdx >= 0 && originalEnvPts) {
          const t = xToSec(e.clientX);
          const v = yToVal(e.clientY);
          const res = applyEnvelopePointDrag(originalEnvPts, {
            index: draggingEnvIdx,
            timeSec: t,
            value: v,
            durationSec: clipDurSec,
            originalPoints: originalEnvPts,
          });
          clip.gainEnvelope = res.points;
          this.render();
          return;
        }
        if (!draggingSel) return;
        this._selection = clampWaveSelection({
          startSec: selAnchorSec,
          endSec: xToSec(e.clientX),
          durationSec: clipDurSec,
        });
      });

      const finishPointer = () => {
        if (draggingEnvIdx >= 0 && originalEnvPts) {
          const committed = clip.gainEnvelope || [];
          draggingEnvIdx = -1;
          originalEnvPts = null;
          this._runAction("Update Envelope", async () => {
            await scdaw.sendCommand("set_clip_gain_envelope", {
              trackId: track.id,
              clipId: clip.id,
              points: committed,
            });
          });
          return;
        }
        if (!draggingSel) return;
        draggingSel = false;
        if (
          this._zeroCrossingSnap &&
          this._selection &&
          this._selection.lengthSec > 0.002
        ) {
          this._selection = snapSelectionToZeroCrossings(
            channels,
            this._selection,
            sr,
          );
        }
        this.render();
      };
      stage.addEventListener("pointerup", finishPointer);
      stage.addEventListener("pointercancel", finishPointer);

      stage.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          this._selection = null;
          this.render();
        } else if (e.key.toLowerCase() === "z" && this._selection?.lengthSec) {
          this._selection = snapSelectionToZeroCrossings(
            channels,
            this._selection,
            sr,
          );
          this.render();
        }
      });
    }
  }
}
defineElement("shadow-claw-daw-wave-editor", ShadowClawDawWaveEditor);
