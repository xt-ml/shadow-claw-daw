/**
 * Parameter schemas for all built-in Audio FX and MIDI/Note FX devices.
 *
 * @type {Readonly<Record<string, Readonly<Record<string, Record<string, any>>>>>}
 */
export const FX_SCHEMAS = Object.freeze({
  fold: Object.freeze({
    driveDb: { default: 0, min: 0, max: 24, step: 0.5, unit: "dB" },
    mix: { default: 1.0, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  crusher: Object.freeze({
    bits: { default: 16, min: 4, max: 16, step: 1, unit: "bits" },
    downsample: { default: 1, min: 1, max: 32, step: 1, unit: "x" },
    mix: { default: 1.0, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  stereoTool: Object.freeze({
    width: { default: 1.0, min: 0, max: 2.0, step: 0.01, unit: "" },
    pan: { default: 0.0, min: -1.0, max: 1.0, step: 0.01, unit: "pan" },
  }),
  delay: Object.freeze({
    timeStepsL: { default: 3, min: 1, max: 16, step: 1, unit: "steps" },
    timeStepsR: { default: 4, min: 1, max: 16, step: 1, unit: "steps" },
    feedback: { default: 0.35, min: 0, max: 0.9, step: 0.01, unit: "" },
    wet: { default: 0.3, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  reverb: Object.freeze({
    decay: { default: 1.5, min: 0.1, max: 5.0, step: 0.1, unit: "s" },
    damping: { default: 0.5, min: 0, max: 1.0, step: 0.01, unit: "" },
    preDelayMs: { default: 8, min: 0, max: 120, step: 1, unit: "ms" },
    wet: { default: 0.25, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  compressor: Object.freeze({
    threshold: { default: -12, min: -60, max: 0, step: 1, unit: "dB" },
    ratio: { default: 4, min: 1, max: 20, step: 0.5, unit: "" },
    attack: { default: 0.005, min: 0.001, max: 0.5, step: 0.001, unit: "s" },
    release: { default: 0.15, min: 0.01, max: 1.0, step: 0.01, unit: "s" },
    wet: { default: 1.0, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  revamp: Object.freeze({
    hpFreq: { default: 20, min: 20, max: 4000, step: 10, unit: "Hz" },
    lowGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    midFreq: { default: 1200, min: 200, max: 8000, step: 10, unit: "Hz" },
    midQ: { default: 1.2, min: 0.2, max: 12.0, step: 0.1, unit: "Q" },
    midGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    highGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    lpFreq: { default: 18000, min: 1000, max: 20000, step: 50, unit: "Hz" },
  }),
  eq: Object.freeze({
    hpFreq: { default: 20, min: 20, max: 4000, step: 10, unit: "Hz" },
    lowGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    midFreq: { default: 1200, min: 200, max: 8000, step: 10, unit: "Hz" },
    midQ: { default: 1.2, min: 0.2, max: 12.0, step: 0.1, unit: "Q" },
    midGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    highGainDb: { default: 0, min: -18, max: 18, step: 0.5, unit: "dB" },
    lpFreq: { default: 18000, min: 1000, max: 20000, step: 50, unit: "Hz" },
  }),
  waveshaper: Object.freeze({
    equation: {
      default: "softclip",
      type: "enum",
      values: ["hardclip", "softclip", "sigmoid", "atan", "sin", "foldback"],
    },
    driveDb: { default: 6, min: 0, max: 30, step: 0.5, unit: "dB" },
    mix: { default: 1.0, min: 0, max: 1.0, step: 0.01, unit: "" },
  }),
  arpeggio: Object.freeze({
    mode: {
      default: "up",
      type: "enum",
      values: ["up", "down", "up-down", "random"],
    },
    rateSteps: { default: 1, min: 1, max: 4, step: 1, unit: "steps" },
    gate: { default: 0.8, min: 0.1, max: 1.0, step: 0.05, unit: "" },
  }),
  pitch: Object.freeze({
    semitones: { default: 0, min: -24, max: 24, step: 1, unit: "st" },
  }),
  velocity: Object.freeze({
    drive: { default: 0, min: -1.0, max: 1.0, step: 0.01, unit: "" },
    random: { default: 0, min: 0, max: 0.5, step: 0.01, unit: "" },
  }),
  autotune: Object.freeze({
    key: {
      default: "C",
      type: "enum",
      values: ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
    },
    scale: {
      default: "chromatic",
      type: "enum",
      values: [
        "chromatic",
        "major",
        "minor",
        "pentatonic",
        "blues",
        "dorian",
        "mixolydian",
      ],
    },
    retune: { default: 0.8, min: 0.0, max: 1.0, step: 0.01, unit: "" },
    amount: { default: 1.0, min: 0.0, max: 1.0, step: 0.01, unit: "" },
    shift: { default: 0, min: -12, max: 12, step: 1, unit: "st" },
  }),
  vocoder: Object.freeze({
    bands: { default: 16, min: 8, max: 16, step: 4, unit: "bands" },
    release: { default: 0.04, min: 0.01, max: 0.2, step: 0.01, unit: "s" },
    carrierGain: { default: 1.0, min: 0.0, max: 2.0, step: 0.05, unit: "" },
    modulatorGain: { default: 1.0, min: 0.0, max: 2.0, step: 0.05, unit: "" },
  }),
  maximizer: Object.freeze({
    threshold: { default: -6.0, min: -24.0, max: 0.0, step: 0.5, unit: "dB" },
    ceiling: { default: -0.1, min: -6.0, max: 0.0, step: 0.1, unit: "dB" },
    release: { default: 0.15, min: 0.02, max: 1.0, step: 0.01, unit: "s" },
    lookahead: { default: true, type: "boolean" },
  }),
  tidal: Object.freeze({
    rate: { default: 4, min: 0.1, max: 16.0, step: 0.1, unit: "Hz" },
    depth: { default: 0.8, min: 0.0, max: 1.0, step: 0.01, unit: "" },
    slope: { default: 0.0, min: -1.0, max: 1.0, step: 0.05, unit: "" },
    symmetry: { default: 0.5, min: 0.01, max: 0.99, step: 0.01, unit: "" },
    channelOffset: { default: 90, min: -180, max: 180, step: 1, unit: "°" },
    mix: { default: 1.0, min: 0.0, max: 1.0, step: 0.01, unit: "" },
  }),
  transient: Object.freeze({
    attack: { default: 0.0, min: -1.0, max: 1.0, step: 0.05, unit: "" },
    sustain: { default: 0.0, min: -1.0, max: 1.0, step: 0.05, unit: "" },
  }),
  sidechain: Object.freeze({
    triggerTrackId: { default: "", type: "string" },
    thresholdDb: { default: -18, min: -40, max: 0, step: 1, unit: "dB" },
    depthDb: { default: 18, min: 0, max: 36, step: 1, unit: "dB" },
    attackMs: { default: 5, min: 0.5, max: 50, step: 0.5, unit: "ms" },
    releaseMs: { default: 80, min: 10, max: 500, step: 5, unit: "ms" },
  }),
  zeitgeist: Object.freeze({
    template: {
      default: "swing16",
      type: "enum",
      values: [
        "straight",
        "swing16",
        "mpc60",
        "sp1200",
        "shuffle",
        "laidback",
        "rushed",
        "scurve",
        "power",
      ],
    },
    amount: { default: 0.5, min: 0.0, max: 1.0, step: 0.01, unit: "" },
  }),
  notefilter: Object.freeze({
    minPitch: { default: 0, min: 0, max: 127, step: 1, unit: "st" },
    maxPitch: { default: 127, min: 0, max: 127, step: 1, unit: "st" },
    minVelocity: { default: 1, min: 1, max: 127, step: 1, unit: "" },
    maxVelocity: { default: 127, min: 1, max: 127, step: 1, unit: "" },
  }),
  chord: Object.freeze({
    type: {
      default: "triad",
      type: "enum",
      values: [
        "octave",
        "power",
        "triad",
        "minor",
        "major",
        "7th",
        "maj7",
        "min7",
        "sus2",
        "sus4",
      ],
    },
    strumTicks: { default: 0, min: 0, max: 120, step: 5, unit: "ticks" },
    direction: { default: "up", type: "enum", values: ["up", "down"] },
  }),
  humanize: Object.freeze({
    timingTicks: { default: 15, min: 0, max: 120, step: 1, unit: "ticks" },
    velocity: { default: 10, min: 0, max: 64, step: 1, unit: "" },
    seed: { default: 42, min: 0, max: 999999, step: 1, unit: "" },
  }),
});
