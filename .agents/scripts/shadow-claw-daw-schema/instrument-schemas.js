import { CUBED_SCHEMA } from "./cubed-schema.js";
import { DRUM_PARAM_SCHEMA } from "./drum-param-schema.js";
import { KORPUS_SCHEMA } from "./korpus-schema.js";
import { NANO_SCHEMA } from "./nano-schema.js";
import { NEON_SCHEMA } from "./neon-schema.js";
import { NOISE_PAD_SCHEMA } from "./noise-pad-schema.js";
import { PLUCK_SCHEMA } from "./pluck-schema.js";
import { PSG_SCHEMA } from "./psg-schema.js";
import { SOUNDFONT_SCHEMA } from "./soundfont-schema.js";
import { SYNTH_808_SCHEMA } from "./synth-808-schema.js";
import { SYNTH_PARAM_SCHEMA } from "./synth-param-schema.js";
import { TUBULAR_SCHEMA } from "./tubular-schema.js";

/**
 * Registry mapping instrument identifiers to their parameter schemas.
 *
 * @type {Readonly<Record<string, Readonly<Record<string, Record<string, any>>>>>}
 */
export const INSTRUMENT_SCHEMAS = Object.freeze({
  vaporisateur: SYNTH_PARAM_SCHEMA,
  synth: SYNTH_PARAM_SCHEMA,
  playfield: DRUM_PARAM_SCHEMA,
  drums: DRUM_PARAM_SCHEMA,
  808: SYNTH_808_SCHEMA,
  cubed: CUBED_SCHEMA,
  pluck: PLUCK_SCHEMA,
  tubular: TUBULAR_SCHEMA,
  neon: NEON_SCHEMA,
  "noise-pad": NOISE_PAD_SCHEMA,
  korpus: KORPUS_SCHEMA,
  nano: NANO_SCHEMA,
  psg: PSG_SCHEMA,
  soundfont: SOUNDFONT_SCHEMA,
});
