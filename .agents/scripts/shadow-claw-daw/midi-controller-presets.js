/**
 * Built-in hardware MIDI controller mapping presets (track strip CCs and global bindings).
 *
 * @type {Readonly<Record<string, any>>}
 */
export const MIDI_CONTROLLER_PRESETS = Object.freeze({
  "smc-mixer": Object.freeze({
    id: "smc-mixer",
    name: "M-VAVE SMC-Mixer (8-Ch + Master + Transport)",
    channel: "omni",
    strips: 7,
    trackMappings: Object.freeze([
      Object.freeze({
        offset: 40,
        param: "volume",
        min: 0,
        max: 1.5,
        scaling: "linear",
        mode: "continuous",
      }),
      Object.freeze({
        offset: 30,
        param: "pan",
        min: -1,
        max: 1,
        scaling: "linear",
        mode: "continuous",
      }),
      Object.freeze({
        offset: 70,
        param: "mute",
        min: 0,
        max: 1,
        scaling: "linear",
        mode: "toggle",
      }),
      Object.freeze({
        offset: 78,
        param: "solo",
        min: 0,
        max: 1,
        scaling: "linear",
        mode: "toggle",
      }),
    ]),
    globalMappings: Object.freeze([
      Object.freeze({
        cc: 47,
        trackId: "master",
        param: "volume",
        min: 0,
        max: 1,
        scaling: "linear",
        mode: "continuous",
      }),
      Object.freeze({
        cc: 102,
        trackId: "transport",
        param: "play",
        min: 0,
        max: 1,
        scaling: "linear",
        mode: "trigger",
      }),
      Object.freeze({
        cc: 103,
        trackId: "transport",
        param: "stop",
        min: 0,
        max: 1,
        scaling: "linear",
        mode: "trigger",
      }),
    ]),
  }),
});
