/** @import { Signal } from "shadow-claw/signals" */
/** @import { DawEngineLike, VoiceHandle } from "../types.js" */
/** @import { QwertyLayoutDefinition, QwertyNoteMapping } from "./qwerty-layouts.js" */
import { QWERTY_LAYOUTS } from "./qwerty-layouts.js";
import { State } from "shadow-claw/signals";
import { clamp } from "./clamp.js";

/**
 * @typedef {object} SoftwareMidiInputState
 * @property {number} octave
 * @property {string} keyLayout
 * @property {number} velocity
 */

/**
 * @typedef {object} ResolvedNotePitch
 * @property {string} code
 * @property {number} offset
 * @property {number} pitch
 */

/**
 * @typedef {(pitch: number) => boolean} ShouldReleasePitchFn
 */

/**
 * Manages QWERTY keyboard-to-MIDI note input state, octave shifting,
 * layout switching, and held-note lifecycle against a DAW engine.
 */
export class SoftwareMidiInput {
  /**
   * Creates a SoftwareMidiInput controller.
   *
   * @param {DawEngineLike | null | undefined} engine - Target DAW engine
   */
  constructor(engine) {
    /** @type {DawEngineLike | null | undefined} */
    this.engine = engine;
    /** @type {number} */
    this.octave = 4;
    /** @type {string} */
    this.keyLayout = "ableton";
    /** @type {number} */
    this.velocity = 0.8;
    /** @type {Map<string, { pitch: number, trackId: string | null | undefined }>} */
    this._heldKeys = new Map();
    /** @type {Map<string, { trackId: string, pitch: number }>} */
    this._heldPitches = new Map();
    /** @type {Signal.State<SoftwareMidiInputState>} */
    this.state = new State({
      octave: this.octave,
      keyLayout: this.keyLayout,
      velocity: this.velocity,
    });
  }

  /**
   * Synchronizes reactive state signal with current octave, layout, and velocity.
   *
   * @returns {void}
   */
  _syncState() {
    this.state.set({
      octave: this.octave,
      keyLayout: this.keyLayout,
      velocity: this.velocity,
    });
  }

  /**
   * Returns the active QWERTY layout specification.
   *
   * @returns {QwertyLayoutDefinition} Active QWERTY layout
   */
  getLayout() {
    return QWERTY_LAYOUTS[this.keyLayout] || QWERTY_LAYOUTS.ableton;
  }

  /**
   * Sets the base MIDI octave (clamped to 0..7).
   *
   * @param {number | string} oct - Target octave number
   * @returns {number} Resulting clamped octave
   */
  setOctave(oct) {
    const parsed = Number(oct);
    const next = Number.isFinite(parsed) ? clamp(Math.round(parsed), 0, 7) : 4;
    this.octave = next;
    this._syncState();
    return this.octave;
  }

  /**
   * Shifts the current octave by the given delta.
   *
   * @param {number} delta - Octave delta (e.g. -1 or +1)
   * @returns {number} Resulting clamped octave
   */
  shiftOctave(delta) {
    return this.setOctave(this.octave + (Number(delta) || 0));
  }

  /**
   * Switches the active QWERTY layout and releases any currently held keys.
   *
   * @param {string} layoutId - Layout identifier ("ableton" or "two-octave")
   * @returns {string} Active layout identifier
   */
  setKeyLayout(layoutId) {
    const next = layoutId in QWERTY_LAYOUTS ? layoutId : "ableton";
    if (next !== this.keyLayout) {
      this.releaseHeldKeys();
      this.keyLayout = next;
      this._syncState();
    }
    return this.keyLayout;
  }

  /**
   * Toggles between the "ableton" and "two-octave" QWERTY layouts.
   *
   * @returns {string} Newly active layout identifier
   */
  toggleKeyLayout() {
    return this.setKeyLayout(
      this.keyLayout === "two-octave" ? "ableton" : "two-octave",
    );
  }

  /**
   * Sets the note-on velocity for software MIDI input (clamped to 0.05..1).
   *
   * @param {number} vel - Normalized velocity
   * @returns {number} Resulting clamped velocity
   */
  setVelocity(vel) {
    const parsed = Number(vel);
    this.velocity = clamp(Number.isFinite(parsed) ? parsed : 0.8, 0.05, 1);
    this._syncState();
    return this.velocity;
  }

  /**
   * Triggers a live MIDI note-on on the target or selected track.
   *
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {number} [velocity=this.velocity] - Normalized velocity
   * @param {string | null} [trackId=null] - Optional explicit target track ID
   * @returns {VoiceHandle | null} Voice handle or null if no track/engine
   */
  noteOn(pitch, velocity = this.velocity, trackId = null) {
    const p = clamp(Math.round(pitch), 0, 127);
    const targetId = trackId || this.engine?.selectedTrackId?.get();
    if (!targetId || !this.engine) return null;
    this._heldPitches.set(`${targetId}:${p}`, { trackId: targetId, pitch: p });
    return this.engine.liveNoteOn(targetId, p, velocity) ?? null;
  }

  /**
   * Triggers a live MIDI note-off on the target or selected track.
   *
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {string | null} [trackId=null] - Optional explicit target track ID
   * @returns {void}
   */
  noteOff(pitch, trackId = null) {
    const p = clamp(Math.round(pitch), 0, 127);
    const targetId = trackId || this.engine?.selectedTrackId?.get();
    if (!targetId || !this.engine) return;
    this._heldPitches.delete(`${targetId}:${p}`);
    this.engine.liveNoteOff(targetId, p);
  }

  /**
   * Finds the note mapping entry matching a keyboard key or code.
   *
   * @param {string | null | undefined} key
   * @param {string | null} [code=null]
   * @returns {QwertyNoteMapping | null}
   */
  _findNoteEntry(key, code = null) {
    const layout = this.getLayout();
    if (code) {
      const byCode = layout.notes.find((n) => n.code === code);
      if (byCode) return byCode;
    }
    if (key) {
      const normalized = String(key).toLowerCase();
      const byKey = layout.notes.find((n) => n.key === normalized);
      if (byKey) return byKey;
    }
    return null;
  }

  /**
   * Resolves a key/code pair to a MIDI pitch and layout offset.
   *
   * @param {string | null | undefined} key - KeyboardEvent.key
   * @param {{ code?: string | null }} [options={}] - Optional KeyboardEvent.code
   * @returns {ResolvedNotePitch | null} Resolved note info or null if unmapped
   */
  resolveNotePitch(key, { code = null } = {}) {
    const entry = this._findNoteEntry(key, code);
    if (!entry) return null;
    return {
      code: entry.code,
      offset: entry.offset,
      pitch: clamp((this.octave + 1) * 12 + entry.offset, 0, 127),
    };
  }

  /**
   * Resolves an octave shift delta (-1, 0, or 1) for a key/code pair.
   *
   * @param {string | null | undefined} key - KeyboardEvent.key
   * @param {{ code?: string | null }} [options={}] - Optional KeyboardEvent.code
   * @returns {number} Octave delta (-1, 0, or 1)
   */
  resolveOctaveDelta(key, { code = null } = {}) {
    const layout = this.getLayout();
    if (code) {
      if (layout.octaveDownCodes.includes(code)) return -1;
      if (layout.octaveUpCodes.includes(code)) return 1;
    }
    if (key) {
      const normalized = String(key).toLowerCase();
      if (layout.octaveDownKeys.includes(normalized)) return -1;
      if (layout.octaveUpKeys.includes(normalized)) return 1;
    }
    return 0;
  }

  /**
   * Checks whether a given MIDI pitch is currently held via QWERTY keys.
   *
   * @param {number} pitch - MIDI pitch (0..127)
   * @param {string | null} [trackId=null] - Optional track filter
   * @returns {boolean} True if pitch is currently held
   */
  isPitchHeldByKey(pitch, trackId = null) {
    for (const entry of this._heldKeys.values()) {
      if (entry.pitch === pitch && (!trackId || entry.trackId === trackId)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Handles a QWERTY keydown event, triggering note-on if mapped and not held.
   *
   * @param {string | null | undefined} key - KeyboardEvent.key
   * @param {{ code?: string | null, repeat?: boolean, trackId?: string | null }} [options={}] - Key event options
   * @returns {number | null} Triggered MIDI pitch or null if ignored
   */
  keyDown(key, { code = null, repeat = false, trackId = null } = {}) {
    if (repeat || (!key && !code)) return null;
    const resolved = this.resolveNotePitch(key, { code });
    if (!resolved) return null;
    if (this._heldKeys.has(resolved.code)) return null;

    const targetId = trackId || this.engine?.selectedTrackId?.get();
    this._heldKeys.set(resolved.code, {
      pitch: resolved.pitch,
      trackId: targetId,
    });
    this.noteOn(resolved.pitch, this.velocity, targetId);
    return resolved.pitch;
  }

  /**
   * Handles a QWERTY keyup event, releasing the note if no other key holds that pitch.
   *
   * @param {string | null | undefined} key - KeyboardEvent.key
   * @param {{ code?: string | null, trackId?: string | null, shouldReleasePitch?: ShouldReleasePitchFn | null }} [options={}] - Key event options
   * @returns {void}
   */
  keyUp(key, { code = null, trackId = null, shouldReleasePitch = null } = {}) {
    if (!key && !code) return;
    /** @type {string | null} */
    let id = null;
    if (code && this._heldKeys.has(code)) {
      id = code;
    } else {
      const entryMatch = this._findNoteEntry(key, code);
      if (entryMatch && this._heldKeys.has(entryMatch.code)) {
        id = entryMatch.code;
      } else if (key) {
        const normalized = String(key).toLowerCase();
        if (this._heldKeys.has(normalized)) id = normalized;
      }
    }
    if (!id) return;
    const entry = this._heldKeys.get(id);
    if (!entry) return;
    this._heldKeys.delete(id);

    const targetTrackId = trackId || entry.trackId || null;
    const stillHeld = this.isPitchHeldByKey(entry.pitch, targetTrackId);
    const allowRelease =
      typeof shouldReleasePitch === "function"
        ? shouldReleasePitch(entry.pitch)
        : true;
    if (!stillHeld && allowRelease) {
      this.noteOff(entry.pitch, targetTrackId);
    }
  }

  /**
   * Releases all currently held QWERTY keys.
   *
   * @param {{ shouldReleasePitch?: ShouldReleasePitchFn | null }} [options={}] - Release filter options
   * @returns {void}
   */
  releaseHeldKeys({ shouldReleasePitch = null } = {}) {
    const entries = Array.from(this._heldKeys.values());
    this._heldKeys.clear();
    /** @type {Set<string>} */
    const released = new Set();
    for (const entry of entries) {
      const dedupKey = `${entry.trackId}:${entry.pitch}`;
      if (released.has(dedupKey)) continue;
      released.add(dedupKey);
      if (!shouldReleasePitch || shouldReleasePitch(entry.pitch)) {
        this.noteOff(entry.pitch, entry.trackId || null);
      }
    }
  }

  /**
   * Immediately releases all held QWERTY keys and live pitches on the engine.
   *
   * @returns {void}
   */
  releaseAll() {
    for (const entry of this._heldKeys.values()) {
      this.engine?.liveNoteOff?.(
        /** @type {string} */ (entry.trackId),
        entry.pitch,
      );
    }
    this._heldKeys.clear();
    for (const entry of this._heldPitches.values()) {
      this.engine?.liveNoteOff?.(entry.trackId, entry.pitch);
    }
    this._heldPitches.clear();
  }
}
