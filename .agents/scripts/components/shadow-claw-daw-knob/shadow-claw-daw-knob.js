import {
  BaseElement,
  defineElement,
} from "shadow-claw/components/shadow-claw-element";
import { SHARED_STYLES } from "../shadow-claw-daw-styles/shared-styles.js";
import { formatValueWithUnit } from "./format-value-with-unit.js";
import { mapNormalizedToValue } from "./map-normalized-to-value.js";
import { mapValueToNormalized } from "./map-value-to-normalized.js";
import { setupKnobInteraction } from "./setup-knob-interaction.js";

/**
 * Rotary knob Web Component (`<shadow-claw-daw-knob>`) supporting pointer drag, wheel, and keyboard control.
 */
export class ShadowClawDawKnob extends BaseElement {
  /**
   * Observed HTML attributes synchronized with knob state.
   *
   * @returns {string[]}
   */
  static get observedAttributes() {
    return ["value", "min", "max", "scaling", "unit", "label", "default"];
  }

  /**
   * Initializes shadow root and default parameter bounds.
   */
  constructor() {
    super();
    if (this.attachShadow) {
      this.attachShadow({ mode: "open" });
    }
    /** @type {number} */
    this._value = 0.5;
    /** @type {boolean} */
    this._isDragging = false;
    /** @type {number} */
    this._startY = 0;
    /** @type {number} */
    this._startNorm = 0;
    /** @type {number} */
    this.min = 0;
    /** @type {number} */
    this.max = 1;
    /** @type {string} */
    this.scaling = "linear";
    /** @type {string} */
    this.unit = "";
    /** @type {string} */
    this.label = "";
    /** @type {number} */
    this.defaultValue = 0;
    /** @type {(() => void) | null} */
    this._cleanupKnob = null;
  }

  /**
   * Lifecycle hook syncing attributes, rendering DOM, and binding interaction handlers.
   *
   * @returns {void}
   */
  connectedCallback() {
    this._syncFromAttributes();
    this.render();
    this._attachListeners();
  }

  /**
   * Lifecycle hook reacting to attribute updates.
   *
   * @returns {void}
   */
  attributeChangedCallback() {
    this._syncFromAttributes();
    this._updateVisuals();
  }

  /**
   * Reads attribute values into typed instance properties.
   *
   * @returns {void}
   */
  _syncFromAttributes() {
    this.min = Number(this.getAttribute("min") ?? 0);
    this.max = Number(this.getAttribute("max") ?? 1);
    this.scaling = this.getAttribute("scaling") ?? "linear";
    this.unit = this.getAttribute("unit") ?? "";
    this.label = this.getAttribute("label") ?? "";
    this.defaultValue = Number(this.getAttribute("default") ?? this.min);
    if (this.hasAttribute("value")) {
      this._value = Number(this.getAttribute("value"));
    }
  }

  /**
   * Current numeric parameter value.
   *
   * @returns {number}
   */
  get value() {
    return this._value;
  }

  /**
   * Updates the numeric parameter value, `value` attribute, and knob visuals.
   *
   * @param {number} v
   */
  set value(v) {
    this._value = Number(v);
    this.setAttribute("value", String(v));
    this._updateVisuals();
  }

  /**
   * Lifecycle hook cleaning up pointer/wheel event listeners.
   *
   * @returns {void}
   */
  disconnectedCallback() {
    this._cleanupKnob?.();
  }

  /**
   * Binds pointer, wheel, and keyboard listeners to the knob element.
   *
   * @returns {void}
   */
  _attachListeners() {
    if (!this.shadowRoot) return;
    const knob = this.shadowRoot.getElementById("knob");
    if (!knob) return;

    this._cleanupKnob?.();
    this._cleanupKnob = setupKnobInteraction(knob, {
      getState: () => this,
      onValueChange: (nextVal) => {
        this.value = nextVal;
        this.dispatchEvent(
          new CustomEvent("input", { detail: { value: nextVal } }),
        );
        if (!this._isDragging) {
          this.dispatchEvent(
            new CustomEvent("change", { detail: { value: nextVal } }),
          );
        }
      },
      onCommit: (val) => {
        this.dispatchEvent(
          new CustomEvent("change", { detail: { value: val ?? this.value } }),
        );
      },
      onReset: (defaultVal) => {
        this.value = defaultVal;
        this.dispatchEvent(
          new CustomEvent("reset", { detail: { value: defaultVal } }),
        );
        this.dispatchEvent(
          new CustomEvent("change", { detail: { value: defaultVal } }),
        );
      },
    });

    // Keyboard adjustment (WCAG 2.1 AA slider pattern)
    knob.addEventListener("keydown", (e) => {
      const norm = mapValueToNormalized(
        this._value,
        this.min,
        this.max,
        this.scaling,
      );
      const step = e.shiftKey ? 0.1 : 0.02;
      /** @type {number | null} */
      let nextNorm = null;
      if (e.key === "ArrowUp" || e.key === "ArrowRight") {
        nextNorm = Math.min(1, norm + step);
      } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
        nextNorm = Math.max(0, norm - step);
      } else if (e.key === "Home") {
        nextNorm = 0;
      } else if (e.key === "End") {
        nextNorm = 1;
      }
      if (nextNorm !== null) {
        e.preventDefault?.();
        const nextVal = mapNormalizedToValue(
          nextNorm,
          this.min,
          this.max,
          this.scaling,
        );
        this.value = nextVal;
        this.dispatchEvent(
          new CustomEvent("change", { detail: { value: nextVal } }),
        );
      }
    });
  }

  /**
   * Updates SVG indicator angle, arc length, and ARIA value attributes.
   *
   * @returns {void}
   */
  _updateVisuals() {
    if (!this.shadowRoot) return;
    const norm = mapValueToNormalized(
      this._value,
      this.min,
      this.max,
      this.scaling,
    );
    // Angle: from -135deg to +135deg (total 270 degrees)
    const angle = -135 + norm * 270;
    const knob = this.shadowRoot.getElementById("knob");
    const indicator = this.shadowRoot.getElementById("indicator");
    const arc = this.shadowRoot.getElementById("val-arc");
    const valText = this.shadowRoot.getElementById("val-text");
    const formatted = formatValueWithUnit(this._value, this.unit);

    if (knob) {
      knob.setAttribute("aria-valuenow", String(this._value));
      knob.setAttribute("aria-valuetext", formatted);
    }
    if (indicator) {
      indicator.setAttribute("transform", `rotate(${angle} 20 20)`);
    }
    if (arc) {
      const circumference = 2 * Math.PI * 14;
      const dashLength = (norm * 270 * circumference) / 360;
      arc.style.strokeDasharray = `${dashLength} ${circumference}`;
    }
    if (valText) {
      valText.textContent = formatted;
    }
  }

  /**
   * Renders the knob shadow DOM SVG and label markup.
   *
   * @returns {void}
   */
  render() {
    if (!this.shadowRoot) return;
    const formatted = formatValueWithUnit(this._value, this.unit);
    this.shadowRoot.innerHTML = `
      <style>
        ${SHARED_STYLES}
        :host {
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
          touch-action: none;
        }
        .scdaw-knob__control,
        .knob-container {
          width: 40px;
          height: 40px;
          cursor: ns-resize;
          position: relative;
          touch-action: none;
          border-radius: 50%;
          user-select: none;
          -webkit-user-select: none;
        }
        .scdaw-knob__svg,
        .knob-svg {
          width: 40px;
          height: 40px;
          display: block;
        }
        .scdaw-knob__label,
        .knob-label {
          font-size: 0.68rem;
          color: var(--shadow-claw-text-secondary, #94a3b8);
          font-weight: 600;
          text-transform: uppercase;
          white-space: nowrap;
        }
        .scdaw-knob__value,
        .knob-value {
          font-size: 0.68rem;
          font-family: var(--mono);
          color: var(--accent);
          white-space: nowrap;
        }
      </style>
      <span class="scdaw-knob__label knob-label">${this.label}</span>
      <div class="scdaw-knob scdaw-knob__control knob-container" id="knob" role="slider" tabindex="0" aria-label="${this.label || "Parameter"}" aria-valuemin="${this.min}" aria-valuemax="${this.max}" aria-valuenow="${this._value}" aria-valuetext="${formatted}" title="${this.label} (Double-click to reset)">
        <svg class="scdaw-knob__svg knob-svg" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="var(--bg-elevated)" stroke="var(--border)" stroke-width="2" />
          <circle id="val-arc" cx="20" cy="20" r="14" fill="none" stroke="var(--accent)" stroke-width="2.5"
            stroke-dasharray="0 100" transform="rotate(135 20 20)" stroke-linecap="round" />
          <line id="indicator" x1="20" y1="20" x2="20" y2="8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
        </svg>
      </div>
      <span class="scdaw-knob__value knob-value" id="val-text" aria-hidden="true">${formatted}</span>
    `;
    this._updateVisuals();
  }
}
defineElement("shadow-claw-daw-knob", ShadowClawDawKnob);
