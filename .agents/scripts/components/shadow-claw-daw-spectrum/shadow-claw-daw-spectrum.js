/** @import { EngineAudioClip, EngineTrack } from "../../shadow-claw-daw-engine/shadow-claw-daw-engine.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { WINDOW_FUNCTIONS } from "../../shadow-claw-daw-spectral-dsp/window-functions.js";
import { computePowerSpectrum } from "../../shadow-claw-daw-spectral-dsp/compute-power-spectrum.js";
import { effect } from "shadow-claw/signals";
import { findNearestSpectrumBin } from "./find-nearest-spectrum-bin.js";
import { renderSpectrumSvg } from "./render-spectrum-svg.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";

/**
 * Frequency spectrum analyzer Web Component (`<shadow-claw-daw-spectrum>`).
 */
export class ShadowClawDawSpectrum extends BaseElement {
  /**
   * Initializes spectrum analyzer shadow root and FFT visualization state.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {string | null} */
    this._selectedClipId = null;
    /** @type {number} */
    this._fftSize = 2048;
    /** @type {string} */
    this._windowType = "hann";
    /** @type {string} */
    this._scale = "log";
    /** @type {number | null} */
    this._cursorFreq = null;
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Lifecycle hook rendering the analyzer and subscribing to project/clip updates.
   *
   * @returns {void}
   */
  connectedCallback() {
    this.render();
    this._dispose = effect(() => {
      scdaw.project.get();
      scdaw.selectedTrackId?.get();
      scdaw.liveRevision?.get?.();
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
   * Resolves the currently selected audio track, active clip, and clip list.
   *
   * @returns {{ track: EngineTrack | null, clip: (EngineAudioClip & { sample?: string }) | null, clips: Array<EngineAudioClip & { sample?: string }> }}
   */
  _resolveActiveClip() {
    const p = scdaw.getProject();
    const selTrackId = scdaw.selectedTrackId?.get?.();
    const audioTracks = (p.tracks || []).filter((t) => t.kind === "audio");
    const track =
      audioTracks.find((t) => t.id === selTrackId) ||
      audioTracks.find((t) => (t.audioClips || []).length > 0) ||
      audioTracks[0] ||
      null;
    if (!track) return { track: null, clip: null, clips: [] };
    const clips = track.audioClips || [];
    const clip =
      clips.find((c) => c.id === this._selectedClipId) || clips[0] || null;
    if (clip) this._selectedClipId = clip.id;
    return { track, clip, clips };
  }

  /**
   * Renders the spectrum analyzer controls, SVG plot, and readout.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const { track, clip, clips } = this._resolveActiveClip();
    const sampleBuf = clip
      ? scdaw.getSample?.(clip.sample || clip.sampleKey || "")
      : null;
    const sr = sampleBuf?.sampleRate || 44100;
    const pcm = sampleBuf ? sampleBuf.getChannelData(0) : new Float32Array(0);
    const spec = computePowerSpectrum(pcm, {
      fftSize: this._fftSize,
      windowType: this._windowType,
      sampleRate: sr,
    });
    const svgHtml = renderSpectrumSvg({
      ...spec,
      scale: this._scale,
      maxFreq: Math.min(20000, sr / 2),
      cursorFreq: this._cursorFreq,
    });

    let cursorText = `Peak: ${Math.round(spec.peakFreq)} Hz (${spec.peakNote}) · ${spec.peakDb.toFixed(1)} dB`;
    if (this._cursorFreq) {
      const bin = findNearestSpectrumBin(
        spec.frequencies,
        spec.magnitudesDb,
        this._cursorFreq,
      );
      cursorText = `Cursor: ${Math.round(bin.freq)} Hz (${bin.note}) · ${bin.db.toFixed(1)} dB | ${cursorText}`;
    }

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-spectrum;
        }
        .scdaw-spectrum {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          padding: 0.65rem;
          background: var(--bg-panel, #12181a);
          border: 1px solid var(--border, #3f4849);
          border-radius: 6px;
          color: var(--text, #dde4e4);
        }
        .scdaw-spectrum__header {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .scdaw-spectrum__controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.35rem;
        }
        .scdaw-spectrum select,
        .scdaw-spectrum button {
          font: inherit;
          color: inherit;
          min-height: 30px;
        }
        .scdaw-spectrum__plot {
          width: 100%;
          height: 170px;
          background: var(--bg-app, #0b1011);
          border: 1px solid var(--border, #3f4849);
          border-radius: 4px;
          overflow: hidden;
        }
        .scdaw-spectrum__svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .scdaw-spectrum__readout {
          font-size: 0.74rem;
          color: var(--shadow-claw-text-secondary, #94a3b8);
        }
        @container shadow-claw-daw-spectrum (min-width: 640px) {
          .scdaw-spectrum__header {
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
          }
          .scdaw-spectrum__plot {
            height: 200px;
          }
        }
        @supports not (container-type: inline-size) {
          @media (min-width: 640px) {
            .scdaw-spectrum__header {
              flex-direction: row;
              justify-content: space-between;
              align-items: center;
            }
          }
        }
        @media (pointer: coarse) {
          .scdaw-spectrum select,
          .scdaw-spectrum button {
            min-height: 44px;
            min-width: 44px;
          }
        }
      </style>
      <section class="scdaw-spectrum" role="region" aria-label="Plot Spectrum Frequency Analyzer">
        <div class="scdaw-spectrum__header">
          <strong>📊 Plot Spectrum</strong>
          <div class="scdaw-spectrum__controls">
            <select id="spec-clip-select" aria-label="Select audio clip for spectrum">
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
            <select id="spec-fft-select" aria-label="FFT Size">
              ${[256, 512, 1024, 2048, 4096, 8192]
                .map(
                  (n) =>
                    `<option value="${n}" ${n === this._fftSize ? "selected" : ""}>FFT ${n}</option>`,
                )
                .join("")}
            </select>
            <select id="spec-win-select" aria-label="FFT Window Function">
              ${WINDOW_FUNCTIONS.map(
                (w) =>
                  `<option value="${w}" ${w === this._windowType ? "selected" : ""}>${w}</option>`,
              ).join("")}
            </select>
            <select id="spec-scale-select" aria-label="Frequency Axis Scale">
              <option value="log" ${this._scale === "log" ? "selected" : ""}>Log Hz</option>
              <option value="linear" ${this._scale === "linear" ? "selected" : ""}>Linear Hz</option>
            </select>
          </div>
        </div>
        <div id="spec-plot" class="scdaw-spectrum__plot" tabindex="0" role="region" aria-label="Spectrum graph">
          ${svgHtml}
        </div>
        <div id="spec-readout" class="scdaw-spectrum__readout" aria-live="polite">${cursorText}</div>
      </section>
    `;

    this._attachListeners(sr);
  }

  /**
   * Attaches control change and pointer move listeners to the rendered shadow DOM.
   *
   * @param {number} sr Sample rate in Hz used for cursor frequency mapping.
   * @returns {void}
   */
  _attachListeners(sr) {
    const root = this.shadowRoot;
    if (!root) return;
    root.getElementById("spec-clip-select")?.addEventListener("change", (e) => {
      const target = /** @type {HTMLSelectElement | null} */ (e.target);
      this._selectedClipId = target?.value || null;
      this.render();
    });
    root.getElementById("spec-fft-select")?.addEventListener("change", (e) => {
      const target = /** @type {HTMLSelectElement | null} */ (e.target);
      this._fftSize = Number(target?.value) || 2048;
      this.render();
    });
    root.getElementById("spec-win-select")?.addEventListener("change", (e) => {
      const target = /** @type {HTMLSelectElement | null} */ (e.target);
      this._windowType = target?.value || "hann";
      this.render();
    });
    root
      .getElementById("spec-scale-select")
      ?.addEventListener("change", (e) => {
        const target = /** @type {HTMLSelectElement | null} */ (e.target);
        this._scale = target?.value || "log";
        this.render();
      });
    const plot = root.getElementById("spec-plot");
    plot?.addEventListener("pointermove", (e) => {
      const ptr = /** @type {PointerEvent} */ (e);
      const rect = plot.getBoundingClientRect?.();
      if (!rect || !rect.width) return;
      const frac = Math.max(
        0,
        Math.min(1, (ptr.clientX - rect.left) / rect.width),
      );
      const fMin = 20;
      const fMax = Math.min(20000, sr / 2);
      this._cursorFreq =
        this._scale === "linear"
          ? fMin + frac * (fMax - fMin)
          : fMin * Math.pow(fMax / fMin, frac);
      this.render();
    });
  }
}
defineElement("shadow-claw-daw-spectrum", ShadowClawDawSpectrum);
