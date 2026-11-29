import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import {
  ShadowClawElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { effect } from "shadow-claw/signals";
import { formatTelemetryStatus } from "./format-telemetry-status.js";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import "shadow-claw/components/shadow-claw-status-bar";

/**
 * Status bar Web Component displaying audio engine, project, bounce, MIDI, and error telemetry.
 */
export class ShadowClawDawStatusBar extends ShadowClawElement {
  /**
   * Initializes internal signal cleanup handle.
   */
  constructor() {
    super();
    /** @type {(() => void) | null} */
    this._dispose = null;
  }

  /**
   * Mounts status bar DOM and subscribes to engine/project/MIDI state changes.
   *
   * @returns {void}
   */
  connectedCallback() {
    this.disposeCleanups();
    this.render();
    this._dispose = effect(() => {
      scdaw.state.get();
      scdaw.project.get();
      scdaw.midi?.state?.get?.();
      this._sync();
    });
    this.addCleanup(() => {
      if (this._dispose) {
        this._dispose();
        this._dispose = null;
      }
    });
  }

  /**
   * Tears down reactive subscriptions when detached from the DOM.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    if (this._dispose) {
      this._dispose();
      this._dispose = null;
    }
    super.disconnectedCallback();
  }

  /**
   * Synchronizes status indicator elements with current DAW state.
   *
   * @returns {void}
   */
  _sync() {
    if (!this.shadowRoot) return;
    const s = scdaw.getState();
    const p = scdaw.project.get();
    const m = scdaw.midi?.state?.get?.();
    const formatted = formatTelemetryStatus(s, p, m);

    const sb = /** @type {(HTMLElement & { message?: string }) | null} */ (
      this.shadowRoot.getElementById("scdaw-sb")
    );
    const audioIndicator = this.shadowRoot.getElementById("audio-stat");
    const projIndicator = this.shadowRoot.getElementById("proj-stat");
    const bounceIndicator = this.shadowRoot.getElementById("bounce-stat");
    const midiIndicator = this.shadowRoot.getElementById("midi-stat");
    const errorIndicator = this.shadowRoot.getElementById("error-stat");

    if (sb) {
      const errMsg = formatted.errorText ? `⚠ ${formatted.errorText}` : "";
      if (typeof sb.setAttribute === "function") {
        sb.setAttribute("message", errMsg);
      } else {
        sb.message = errMsg;
      }
    }

    if (audioIndicator) {
      audioIndicator.textContent = `Audio: ${s.audio}`;
      audioIndicator.style.color =
        s.audio === "running" ? "var(--success)" : "var(--warning)";
    }
    if (projIndicator) {
      projIndicator.textContent = `${p.name} · ${p.bpm} BPM · ${p.tracks.length} Tracks`;
    }
    if (bounceIndicator && s.lastBounce) {
      bounceIndicator.textContent = `Last Bounce: ${s.lastBounce.durationSec.toFixed(1)}s (${s.lastBounce.peakDb.toFixed(1)} dB peak)`;
    }
    if (midiIndicator) {
      midiIndicator.textContent = formatted.midiSummary;
    }
    if (errorIndicator) {
      if (formatted.errorText) {
        errorIndicator.textContent = `⚠ ${formatted.errorText} (Dismiss)`;
        errorIndicator.hidden = false;
        errorIndicator.classList?.remove("hidden");
      } else {
        errorIndicator.textContent = "";
        errorIndicator.hidden = true;
        errorIndicator.classList?.add("hidden");
      }
    }
  }

  /**
   * Renders the status bar shadow DOM markup and error dismiss handler.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const s = scdaw.getState();
    const p = scdaw.getProject();

    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: block;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          container-type: inline-size;
          container-name: shadow-claw-daw-status-bar;
        }

        /* Mobile First Base Styles (Stacked rows) */
        .scdaw-statusbar,
        .statusbar {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
          padding: 0.4rem 0.6rem;
          background: #080d0e;
          border: 1px solid var(--border);
          border-radius: 6px;
          font-size: 0.72rem;
          font-family: var(--mono);
          color: var(--shadow-claw-text-secondary, #94a3b8);
          user-select: none;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          overflow-x: hidden;
        }

        .scdaw-statusbar__group,
        .stat-item {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          flex-wrap: wrap;
          width: 100%;
          box-sizing: border-box;
        }

        .scdaw-statusbar__stat {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .scdaw-statusbar__sep {
          opacity: 0.5;
        }

        .scdaw-statusbar__error {
          font: inherit;
          color: #fecaca;
          background: rgba(185, 28, 28, 0.35);
          border: 1px solid rgba(248, 113, 113, 0.6);
          border-radius: 4px;
          padding: 0.15rem 0.45rem;
          cursor: pointer;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .scdaw-statusbar__error.hidden,
        .scdaw-statusbar__error[hidden] {
          display: none !important;
        }

        /* Progressive Enhancement: Tablet and Desktop (>= 640px) */
        @container shadow-claw-daw-status-bar (min-width: 640px) {
          .scdaw-statusbar,
          .statusbar {
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
            padding: 0.35rem 0.75rem;
          }
          .scdaw-statusbar__group,
          .stat-item {
            width: auto;
            flex-wrap: nowrap;
          }
        }

        @supports not (container-type: inline-size) {
          @media (min-width: 640px) {
            .scdaw-statusbar,
            .statusbar {
              flex-direction: row;
              justify-content: space-between;
              align-items: center;
              padding: 0.35rem 0.75rem;
            }
            .scdaw-statusbar__group,
            .stat-item {
              width: auto;
              flex-wrap: nowrap;
            }
          }
        }
      </style>
      <shadow-claw-status-bar id="scdaw-sb" label="Audio telemetry and project status" role="status">
        <div slot="metrics" class="scdaw-statusbar statusbar" aria-live="polite">
          <div class="scdaw-statusbar__group stat-item">
            <span id="audio-stat" class="scdaw-statusbar__stat scdaw-statusbar__stat--audio" style="color:var(--warning); font-weight:700;">Audio: ${s.audio}</span>
            <span class="scdaw-statusbar__sep" aria-hidden="true">|</span>
            <span id="proj-stat" class="scdaw-statusbar__stat scdaw-statusbar__stat--project">${p.name} · ${p.bpm} BPM</span>
          </div>
          <div class="scdaw-statusbar__group stat-item">
            <button id="error-stat" type="button" class="scdaw-statusbar__error hidden" hidden aria-label="Dismiss active error"></button>
            <span id="bounce-stat" class="scdaw-statusbar__stat scdaw-statusbar__stat--bounce">${s.lastBounce ? `Last Bounce: ${s.lastBounce.durationSec.toFixed(1)}s` : "No Bounces"}</span>
            <span class="scdaw-statusbar__sep" aria-hidden="true">|</span>
            <span id="midi-stat" class="scdaw-statusbar__stat scdaw-statusbar__stat--midi">MIDI: --</span>
            <span class="scdaw-statusbar__sep" aria-hidden="true">|</span>
            <span class="scdaw-statusbar__stat scdaw-statusbar__stat--lock" style="color:var(--accent);">Leader Lock OK</span>
          </div>
        </div>
      </shadow-claw-status-bar>
    `;
    this.shadowRoot
      .getElementById("error-stat")
      ?.addEventListener("click", () => {
        scdaw.clearError?.();
      });
  }
}
defineElement("shadow-claw-daw-status-bar", ShadowClawDawStatusBar);
