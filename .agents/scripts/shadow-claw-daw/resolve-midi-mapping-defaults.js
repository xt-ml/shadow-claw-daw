/** @import { DawProject } from "../types.js" */
import { INSTRUMENT_SCHEMAS } from "../shadow-claw-daw-schema/instrument-schemas.js";
import { MAX_BPM } from "../shadow-claw-daw-schema/max-bpm.js";
import { MIN_BPM } from "../shadow-claw-daw-schema/min-bpm.js";
import { SYNTH_PARAM_SCHEMA } from "../shadow-claw-daw-schema/synth-param-schema.js";

const TRANSPORT_TRIGGER_PARAMS = new Set(["play", "stop", "pause", "panic"]);
const TRANSPORT_TOGGLE_PARAMS = new Set(["toggle_play", "record", "metronome"]);
const TRACK_TOGGLE_PARAMS = new Set(["mute", "solo", "recordArm"]);

/**
 * Resolves canonical trackId, parameter name, min/max bounds, scaling curve,
 * and button/fader mode for a MIDI Learn mapping target.
 *
 * @param {Record<string, any>} [params={}]
 * @param {DawProject | null} [project=null]
 * @returns {{
 *   trackId: string,
 *   param: string,
 *   min: number,
 *   max: number,
 *   scaling: string,
 *   mode: string
 * }}
 */
export function resolveMidiMappingDefaults(params = {}, project = null) {
  const rawParam = String(params.param || "");
  const param = rawParam === "armed" ? "recordArm" : rawParam;
  let trackId = params.trackId;

  let defaultMin = 0;
  let defaultMax = 1;
  let defaultScaling = "linear";
  let defaultMode = "continuous";

  if (TRANSPORT_TRIGGER_PARAMS.has(param)) {
    if (!trackId || trackId === "transport") trackId = "transport";
    defaultMode = "trigger";
  } else if (TRANSPORT_TOGGLE_PARAMS.has(param)) {
    if (!trackId || trackId === "transport") trackId = "transport";
    defaultMode = "toggle";
  } else if (param === "bpm") {
    if (!trackId || trackId === "transport") trackId = "transport";
    defaultMin = MIN_BPM;
    defaultMax = MAX_BPM;
  } else if (param === "swing") {
    if (!trackId || trackId === "transport") trackId = "transport";
    defaultMin = 0;
    defaultMax = 0.5;
  } else if (trackId === "master" && param === "volume") {
    defaultMin = 0;
    defaultMax = 1;
  } else if (TRACK_TOGGLE_PARAMS.has(param)) {
    defaultMode = "toggle";
  } else if (param === "volume" && trackId !== "master") {
    defaultMin = 0;
    defaultMax = 1.5;
  } else if (param === "pan") {
    defaultMin = -1;
    defaultMax = 1;
  } else {
    const track = project?.tracks?.find?.((t) => t.id === trackId);
    const inst = String(
      track?.instrument || (track?.kind === "drums" ? "drums" : "synth"),
    ).toLowerCase();
    const spec = INSTRUMENT_SCHEMAS[inst]?.[param] || SYNTH_PARAM_SCHEMA[param];
    if (spec) {
      defaultMin = spec.min ?? 0;
      defaultMax = spec.max ?? 1;
      defaultScaling = spec.scaling || "linear";
      defaultMode = spec.type === "boolean" ? "toggle" : "continuous";
    }
  }

  const min =
    params.min !== undefined && params.min !== null
      ? Number(params.min)
      : defaultMin;
  const max =
    params.max !== undefined && params.max !== null
      ? Number(params.max)
      : defaultMax;
  const scaling = params.scaling || defaultScaling;
  const mode = params.mode || defaultMode;

  return {
    trackId,
    param,
    min,
    max,
    scaling,
    mode,
  };
}
