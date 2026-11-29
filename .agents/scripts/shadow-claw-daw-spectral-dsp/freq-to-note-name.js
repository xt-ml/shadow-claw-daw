const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
/**
 * Convert frequency in Hz to nearest equal-temperament MIDI note name (e.g., 440 -> "A4").
 * @param {number} freqHz
 * @returns {string}
 */
export function freqToNoteName(freqHz) {
  const f = Number(freqHz);
  if (!Number.isFinite(f) || f <= 0) return "--";
  const midi = Math.round(69 + 12 * Math.log2(f / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}
