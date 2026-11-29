import { shouldHandleSoftwareKeyboardEvent } from "../../shadow-claw-daw-midi-io/should-handle-software-keyboard-event.js";

/**
 * Software MIDI keyboard host element interface.
 *
 * @typedef {HTMLElement & {
 *   handleQwertyKeyDown?: (e: KeyboardEvent) => void,
 *   handleQwertyKeyUp?: (e: KeyboardEvent) => void,
 *   releaseTransientNotes?: () => void,
 * }} MidiKeyboardHostElement
 */

/**
 * Software MIDI controller interface used as fallback when no `<shadow-claw-daw-midi-keyboard>` handles keys.
 *
 * @typedef {object} SoftwareMidiController
 * @property {(key: string, opts?: { code?: string, repeat?: boolean }) => void} [keyDown]
 * @property {(key: string, opts?: { code?: string }) => void} [keyUp]
 * @property {() => void} [releaseHeldKeys]
 */

/**
 * Wires global QWERTY keyboard events and transport keyboard toggle events for the software MIDI keyboard.
 *
 * @param {object} [options={}]
 * @param {ShadowRoot | null} [options.shadowRoot]
 * @param {Window | null} [options.windowObj]
 * @param {SoftwareMidiController | null} [options.software=null]
 * @returns {{ dispose: () => void }}
 */
export function setupWorkbenchMidiKeyboard({
  shadowRoot,
  windowObj,
  software = null,
} = {}) {
  /** @param {KeyboardEvent} e */
  const onKeyDown = (e) => {
    const kbd = /** @type {MidiKeyboardHostElement | null} */ (
      shadowRoot?.getElementById?.("midi-keyboard") || null
    );
    if (!kbd || kbd.hidden) return;
    if (!shouldHandleSoftwareKeyboardEvent(e)) return;
    if (typeof kbd.handleQwertyKeyDown === "function") {
      kbd.handleQwertyKeyDown(e);
    } else {
      software?.keyDown?.(e.key, { code: e.code, repeat: e.repeat });
    }
  };

  /** @param {KeyboardEvent} e */
  const onKeyUp = (e) => {
    const kbd = /** @type {MidiKeyboardHostElement | null} */ (
      shadowRoot?.getElementById?.("midi-keyboard") || null
    );
    if (typeof kbd?.handleQwertyKeyUp === "function") {
      kbd.handleQwertyKeyUp(e);
    } else {
      software?.keyUp?.(e.key, { code: e.code });
    }
  };

  const onBlur = () => {
    const kbd = /** @type {MidiKeyboardHostElement | null} */ (
      shadowRoot?.getElementById?.("midi-keyboard") || null
    );
    if (typeof kbd?.releaseTransientNotes === "function") {
      kbd.releaseTransientNotes();
    } else {
      software?.releaseHeldKeys?.();
    }
  };

  /** @param {Event} e */
  const onToggleKeyboard = (e) => {
    const kbd = /** @type {MidiKeyboardHostElement | null} */ (
      shadowRoot?.getElementById?.("midi-keyboard") || null
    );
    if (!kbd) return;
    const detail = /** @type {CustomEvent<{ visible?: boolean }>} */ (e)
      ?.detail;
    const visible = Boolean(detail?.visible);
    kbd.hidden = !visible;
    if (!visible) {
      if (typeof kbd.releaseTransientNotes === "function") {
        kbd.releaseTransientNotes();
      } else {
        software?.releaseHeldKeys?.();
      }
    }
  };

  /** @param {Event} e */
  const onKeyboardClose = (e) => {
    const kbd = /** @type {MidiKeyboardHostElement | null} */ (
      shadowRoot?.getElementById?.("midi-keyboard") || null
    );
    if (!kbd || (e?.target && e.target !== kbd)) return;
    const transport = shadowRoot?.querySelector?.("shadow-claw-daw-transport");
    const keysBtn = transport?.shadowRoot?.getElementById?.("keys-btn");
    if (keysBtn) {
      keysBtn.setAttribute?.("aria-pressed", "false");
    }
  };

  windowObj?.addEventListener?.("keydown", onKeyDown);
  windowObj?.addEventListener?.("keyup", onKeyUp);
  windowObj?.addEventListener?.("blur", onBlur);
  shadowRoot?.addEventListener?.("toggle-midi-keyboard", onToggleKeyboard);
  shadowRoot?.addEventListener?.("close", onKeyboardClose);

  return {
    dispose() {
      windowObj?.removeEventListener?.("keydown", onKeyDown);
      windowObj?.removeEventListener?.("keyup", onKeyUp);
      windowObj?.removeEventListener?.("blur", onBlur);
      shadowRoot?.removeEventListener?.(
        "toggle-midi-keyboard",
        onToggleKeyboard,
      );
      shadowRoot?.removeEventListener?.("close", onKeyboardClose);
    },
  };
}
