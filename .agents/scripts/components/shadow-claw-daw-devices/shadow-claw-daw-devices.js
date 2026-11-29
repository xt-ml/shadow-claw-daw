/** @import { DawKnobElement } from "../types.js" */
/** @import { DawTrack } from "../../types.js" */
/** @import { TrackDeviceChainItem } from "./get-device-chain-for-track.js" */

import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { effect } from "shadow-claw/signals";
import { getDeviceChainForTrack } from "./get-device-chain-for-track.js";
import { renderDeviceControls } from "./render-device-controls.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { shouldPreserveDevicesDom } from "./should-preserve-devices-dom.js";
import "../shadow-claw-daw-knob/shadow-claw-daw-knob.js";

/**
 * Track device rack Web Component (`<shadow-claw-daw-devices>`) displaying MIDI FX, instrument, and audio FX.
 */
export class ShadowClawDawDevices extends BaseElement {
  /**
   * Initializes device rack shadow DOM and cached render state.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {string | null} */
    this._selectedTrackId = null;
    /** @type {string | null} */
    this._renderedTrackId = null;
    /** @type {TrackDeviceChainItem[]} */
    this._renderedChain = [];
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Lifecycle hook rendering the device rack and subscribing to project/selection updates.
   *
   * @returns {void}
   */
  connectedCallback() {
    this.render();
    this._dispose = effect(() => {
      const p = scdaw.project.get();
      scdaw.liveRevision?.get?.();
      const sharedTrackId = scdaw.selectedTrackId?.get();
      const activeTrackId =
        sharedTrackId && p.tracks.some((t) => t.id === sharedTrackId)
          ? sharedTrackId
          : p.tracks[0]?.id || null;
      this._selectedTrackId = activeTrackId;

      const track = p.tracks.find((t) => t.id === activeTrackId);
      const chain = getDeviceChainForTrack(track);
      const hasContainer = Boolean(
        this.shadowRoot &&
        this.shadowRoot.querySelector(".scdaw-devices__rack"),
      );

      if (
        shouldPreserveDevicesDom({
          renderedTrackId: this._renderedTrackId,
          targetTrackId: activeTrackId,
          renderedChain: this._renderedChain,
          targetChain: chain,
          hasContainer,
        })
      ) {
        this._syncDevices(track, chain);
      } else {
        this.render();
      }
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
   * Synchronizes knob parameter values and header text in place without tearing down active drags.
   *
   * @param {DawTrack | null | undefined} track
   * @param {TrackDeviceChainItem[]} chain
   * @returns {void}
   */
  _syncDevices(track, chain) {
    if (!this.shadowRoot) return;
    this._renderedTrackId = track?.id || null;
    this._renderedChain = chain;

    // 1. Update track name in header if changed
    const trackNameEl = this.shadowRoot.querySelector(
      ".scdaw-devices__header strong",
    );
    if (trackNameEl && trackNameEl.textContent !== (track?.name || "None")) {
      trackNameEl.textContent = track?.name || "None";
    }

    // 2. Sync knob values in each device card without disrupting active dragging
    const cards = this.shadowRoot.querySelectorAll(".scdaw-devices__card");
    cards.forEach((card, idx) => {
      const dev = chain[idx];
      if (!dev) return;
      const p = dev.params || {};

      card.querySelectorAll("shadow-claw-daw-knob").forEach((node) => {
        const knob = /** @type {DawKnobElement} */ (node);
        const param = knob.dataset.param;
        if (!param) return;
        const targetVal = p[param];
        if (targetVal !== undefined && !knob._isDragging) {
          const numVal = Number(targetVal);
          if (knob.value !== numVal) {
            knob.value = numVal;
          }
        }
      });
    });
  }

  /**
   * Renders the device rack cards and attaches knob/remove/reset listeners.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const p = scdaw.getProject();
    const sharedTrackId = scdaw.selectedTrackId?.get();
    if (sharedTrackId && p.tracks.some((t) => t.id === sharedTrackId)) {
      this._selectedTrackId = sharedTrackId;
    } else if (
      !this._selectedTrackId ||
      !p.tracks.some((t) => t.id === this._selectedTrackId)
    ) {
      this._selectedTrackId = p.tracks[0]?.id;
    }

    const track = p.tracks.find((t) => t.id === this._selectedTrackId);
    const chain = getDeviceChainForTrack(track);

    this._renderedTrackId = this._selectedTrackId;
    this._renderedChain = chain;

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-devices;
        }
        .scdaw-devices__rack,
        .rack-container {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          padding: 0.75rem;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-x pan-y;
          overscroll-behavior-x: contain;
          background: rgba(0, 0, 0, 0.2);
          min-height: 120px;
          box-sizing: border-box;
        }
        .scdaw-devices__card,
        .device-card {
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 6px;
          padding: 0.6rem;
          min-width: min(240px, 100%);
          flex: 1 1 240px;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          box-sizing: border-box;
        }
        .scdaw-devices__card-header,
        .device-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--border-subtle);
          padding-bottom: 4px;
          gap: 0.4rem;
        }
        .scdaw-devices__card-actions {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          flex-shrink: 0;
        }
        .scdaw-devices__remove-btn {
          padding: 0.15rem 0.35rem;
          font-size: 0.7rem;
          line-height: 1;
        }
        .scdaw-devices__empty {
          font-size: 0.8rem;
          color: var(--text-secondary);
          padding: 1rem;
          margin: auto;
          text-align: center;
        }
        .scdaw-devices__controls,
        .controls-row {
          display: flex;
          align-items: center;
          justify-content: space-around;
          gap: 0.5rem;
          flex-wrap: wrap;
          touch-action: none;
        }
        @container shadow-claw-daw-devices (min-width: 640px) {
          .scdaw-devices__rack,
          .rack-container {
            padding: 0.9rem;
            gap: 0.9rem;
          }
          .scdaw-devices__card,
          .device-card {
            flex: 1 1 280px;
          }
        }
        @supports not (container-type: inline-size) {
          @media (min-width: 640px) {
            .scdaw-devices__rack,
            .rack-container {
              padding: 0.9rem;
              gap: 0.9rem;
            }
          }
        }
        @media (pointer: coarse) {
          #reset-device-btn,
          .scdaw-devices__remove-btn {
            min-width: 36px;
            min-height: 36px;
          }
        }
      </style>
      <div class="scdaw-devices daw-panel" role="region" aria-label="Track Device Rack">
        <div class="scdaw-devices__header daw-panel-header">
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span>🎛️ Device Rack: <strong>${track?.name || "None"}</strong></span>
            <span class="badge">${chain.length} Devices</span>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            <button id="reset-device-btn" type="button" class="btn btn-icon" aria-label="Reset track device parameters to factory defaults" title="Reset instrument parameters to factory defaults">🔄 Reset Device</button>
          </div>
        </div>
        <div class="scdaw-devices__rack rack-container">
          ${
            chain.length === 0
              ? `<div class="scdaw-devices__empty">No devices loaded. Click an instrument or effect in the Browser to add one.</div>`
              : chain
                  .map(
                    (dev) => `
            <div class="scdaw-devices__card device-card" data-role="${dev.role}" data-type="${dev.type}" data-id="${dev.params?.id || ""}">
              <div class="scdaw-devices__card-header device-card-header">
                <span style="font-weight:700; font-size:0.78rem; color:var(--accent);">${dev.name}</span>
                <div class="scdaw-devices__card-actions">
                  <span class="badge" style="font-size:0.65rem;">${dev.role}</span>
                  <button
                    type="button"
                    class="btn btn-icon btn-danger scdaw-devices__remove-btn remove-device-btn"
                    data-role="${dev.role}"
                    data-type="${dev.type}"
                    data-id="${dev.params?.id || ""}"
                    aria-label="Remove ${dev.name}"
                    title="Remove ${dev.name}"
                  >✕</button>
                </div>
              </div>
              <div class="scdaw-devices__controls controls-row">
                ${renderDeviceControls(dev)}
              </div>
            </div>
          `,
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    // Knob parameter adjustments
    this.shadowRoot.querySelectorAll("shadow-claw-daw-knob").forEach((node) => {
      const knob = /** @type {DawKnobElement & { scaling?: string }} */ (node);
      knob.addEventListener("input", (ev) => {
        if (!this._selectedTrackId) return;
        const e = /** @type {CustomEvent<{ value: number }>} */ (
          /** @type {unknown} */ (ev)
        );
        const card = /** @type {HTMLElement | null} */ (
          knob.closest(".scdaw-devices__card")
        );
        const role = card?.dataset.role;
        const param = knob.dataset.param;
        if (!param) return;
        const val = e.detail.value;
        if (
          role === "instrument" &&
          typeof scdaw.setLiveTrackParam === "function"
        ) {
          scdaw.setLiveTrackParam(this._selectedTrackId, {
            params: { [param]: val },
          });
        }
      });

      knob.addEventListener("change", (ev) => {
        if (!this._selectedTrackId) return;
        const e = /** @type {CustomEvent<{ value: number }>} */ (ev);
        const card = /** @type {HTMLElement | null} */ (
          knob.closest(".scdaw-devices__card")
        );
        const role = card?.dataset.role;
        const devType = card?.dataset.type;
        const devId = card?.dataset.id;
        const param = knob.dataset.param;
        if (!param) return;
        const val = e.detail.value;

        if (role === "instrument") {
          if (typeof scdaw.commitLiveTrackParam === "function") {
            scdaw.setLiveTrackParam?.(this._selectedTrackId, {
              params: { [param]: val },
            });
            scdaw.commitLiveTrackParam(this._selectedTrackId);
          } else {
            scdaw.sendCommand("set_track", {
              trackId: this._selectedTrackId,
              params: { [param]: val },
            });
          }
        } else if (role === "audio-fx" || role === "midi-fx") {
          scdaw.sendCommand("manage_fx", {
            action: "update",
            trackId: this._selectedTrackId,
            fxType: devType,
            fxId: devId || undefined,
            params: { [param]: val },
          });
        }
      });

      knob.addEventListener("reset", () => {
        if (!this._selectedTrackId) return;
        const param = knob.dataset.param;
        scdaw.sendCommand("reset_param", {
          scope: "synth",
          trackId: this._selectedTrackId,
          param,
        });
      });
      knob.addEventListener("contextmenu", (e) => {
        if (!this._selectedTrackId) return;
        const param = knob.dataset.param;
        if (!param) return;
        e.preventDefault?.();
        e.stopPropagation?.();
        scdaw.midi?.startMidiLearn?.({
          trackId: this._selectedTrackId,
          param,
          min: Number(knob.min ?? 0),
          max: Number(knob.max ?? 1),
          scaling: knob.scaling || "linear",
          channel: "omni",
        });
      });
    });

    // Remove device buttons
    this.shadowRoot
      .querySelectorAll(".scdaw-devices__remove-btn")
      .forEach((node) => {
        const btn = /** @type {HTMLElement} */ (node);
        btn.addEventListener("click", () => {
          if (!this._selectedTrackId) return;
          const role = btn.dataset.role;
          const devType = btn.dataset.type;
          const devId = btn.dataset.id;

          if (role === "instrument") {
            scdaw.sendCommand("set_instrument", {
              trackId: this._selectedTrackId,
              instrument: "none",
            });
          } else if (role === "audio-fx" || role === "midi-fx") {
            scdaw.sendCommand("manage_fx", {
              action: "remove",
              trackId: this._selectedTrackId,
              fxType: devType,
              fxId: devId || undefined,
            });
          }
        });
      });

    // Reset device button
    this.shadowRoot
      .getElementById("reset-device-btn")
      ?.addEventListener("click", () => {
        if (this._selectedTrackId) {
          scdaw.sendCommand("reset_track", {
            trackId: this._selectedTrackId,
            mode: "params",
          });
        }
      });
  }
}
defineElement("shadow-claw-daw-devices", ShadowClawDawDevices);
