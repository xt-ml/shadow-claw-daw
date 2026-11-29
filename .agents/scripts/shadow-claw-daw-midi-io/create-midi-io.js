/** @import { DawEngineLike } from "../types.js" */
/** @import { MidiIoManagerOptions } from "./midi-io-manager.js" */
import { MidiIoManager } from "./midi-io-manager.js";

/**
 * Creates a {@link MidiIoManager} bound to the given DAW engine.
 *
 * @param {DawEngineLike | null | undefined} engine - DAW engine instance
 * @param {MidiIoManagerOptions} [options={}] - MIDI I/O configuration options
 * @returns {MidiIoManager} Configured MIDI I/O manager
 */
export function createMidiIo(engine, options = {}) {
  return new MidiIoManager(engine, options);
}
