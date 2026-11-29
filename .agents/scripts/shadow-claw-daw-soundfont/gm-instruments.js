/**
 * General MIDI instrument slug to program number (0..127) lookup map.
 * @type {Readonly<Record<string, number>>}
 */
export const GM_INSTRUMENTS = Object.freeze({
  // Pianos (0-7)
  "acoustic-grand": 0,
  "bright-acoustic": 1,
  "electric-grand": 2,
  "honky-tonk": 3,
  "electric-piano-1": 4,
  "electric-piano-2": 5,
  harpsichord: 6,
  clavi: 7,

  // Chromatic Percussion (8-15)
  celesta: 8,
  glockenspiel: 9,
  "music-box": 10,
  vibraphone: 11,
  marimba: 12,
  xylophone: 13,
  "tubular-bells": 14,
  dulcimer: 15,

  // Organs (16-23)
  "drawbar-organ": 16,
  "percussive-organ": 17,
  "rock-organ": 18,
  "church-organ": 19,
  "reed-organ": 20,
  accordion: 21,
  harmonica: 22,
  "tango-accordion": 23,

  // Guitars (24-31)
  "acoustic-guitar-nylon": 24,
  "acoustic-guitar-steel": 25,
  "electric-guitar-jazz": 26,
  "electric-guitar-clean": 27,
  "clean-electric-guitar": 27,
  "clean-guitar": 27,
  "electric-guitar": 27,
  guitar: 27,
  "electric-guitar-muted": 28,
  "overdriven-guitar": 29,
  "lead-guitar": 29,
  "rock-guitar": 29,
  "slide-guitar": 29,
  "distortion-guitar": 30,
  "guitar-harmonics": 31,

  // Basses (32-39)
  "acoustic-bass": 32,
  "electric-bass": 33,
  "electric-bass-finger": 33,
  "finger-bass": 33,
  bass: 33,
  "bass-guitar": 33,
  "electric-bass-pick": 34,
  "pick-bass": 34,
  "fretless-bass": 35,
  "slap-bass": 36,
  "slap-bass-1": 36,
  "slap-bass-2": 37,
  "synth-bass-1": 38,
  "synth-bass-2": 39,

  // Strings / Orchestral (40-47)
  violin: 40,
  viola: 41,
  cello: 42,
  contrabass: 43,
  "tremolo-strings": 44,
  "pizzicato-strings": 45,
  "orchestral-harp": 46,
  timpani: 47,

  // Ensemble / Choir / Vocal (48-55)
  "string-ensemble-1": 48,
  "string-ensemble-2": 49,
  "synth-strings-1": 50,
  "synth-strings-2": 51,
  "choir-aahs": 52,
  choir: 52,
  "voice-oohs": 53,
  "synth-voice": 54,
  "orchestra-hit": 55,

  // Brass (56-63)
  trumpet: 56,
  trombone: 57,
  tuba: 58,
  "muted-trumpet": 59,
  "french-horn": 60,
  "brass-section": 61,
  "synth-brass-1": 62,
  "synth-brass-2": 63,

  // Reeds (64-71)
  "soprano-sax": 64,
  "alto-sax": 65,
  "tenor-sax": 66,
  "baritone-sax": 67,
  oboe: 68,
  "english-horn": 69,
  bassoon: 70,
  clarinet: 71,

  // Pipes / Woodwinds (72-79)
  piccolo: 72,
  flute: 73,
  recorder: 74,
  "pan-flute": 75,
  "blown-bottle": 76,
  shakuhachi: 77,
  whistle: 78,
  ocarina: 79,

  // Synth Leads & Pads (80-95)
  "lead-square": 80,
  "lead-sawtooth": 81,
  "lead-calliope": 82,
  "lead-chiff": 83,
  "pad-new-age": 88,
  "pad-warm": 89,
  "pad-polysynth": 90,
  "pad-choir": 91,
  "pad-halo": 94,

  // Ethnic / World / Folk (104-111)
  sitar: 104,
  banjo: 105,
  shamisen: 106,
  koto: 107,
  kalimba: 108,
  bagpipe: 109,
  fiddle: 110,
  shanai: 111,

  // Percussive (112-119)
  "tinkle-bell": 112,
  agogo: 113,
  "steel-drums": 114,
  woodblock: 115,
  "taiko-drum": 116,
  "melodic-tom": 117,
  "synth-drum": 118,
});
