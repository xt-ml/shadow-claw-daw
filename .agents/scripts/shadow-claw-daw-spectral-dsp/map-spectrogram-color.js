/**
 * Map normalized amplitude [0..1] to [r, g, b] for Audacity spectrogram palettes.
 * @param {number} norm01
 * @param {string} [palette="roseus"]
 * @returns {[number, number, number]}
 */
export function mapSpectrogramColor(norm01, palette = "roseus") {
  const t = Math.max(0, Math.min(1, Number(norm01) || 0));
  const p = String(palette || "roseus");

  if (p === "grayscale") {
    const v = Math.round(t * 255);
    return [v, v, v];
  }
  if (p === "inverseGrayscale") {
    const v = Math.round((1 - t) * 255);
    return [v, v, v];
  }
  if (p === "classic") {
    // Audacity classic: dark navy -> blue -> magenta -> red -> yellow -> white
    if (t < 0.25) {
      const k = t / 0.25;
      return [Math.round(k * 60), Math.round(k * 30), Math.round(40 + k * 140)];
    }
    if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      return [
        Math.round(60 + k * 140),
        Math.round(30 - k * 20),
        Math.round(180 - k * 40),
      ];
    }
    if (t < 0.75) {
      const k = (t - 0.5) / 0.25;
      return [
        Math.round(200 + k * 55),
        Math.round(10 + k * 160),
        Math.round(140 * (1 - k)),
      ];
    }
    const k = (t - 0.75) / 0.25;
    return [255, Math.round(170 + k * 85), Math.round(k * 255)];
  }
  // Roseus (Audacity 4 default): deep obsidian -> indigo -> rose -> amber -> cream
  if (t < 0.3) {
    const k = t / 0.3;
    return [
      Math.round(14 + k * 56),
      Math.round(16 + k * 20),
      Math.round(28 + k * 92),
    ];
  }
  if (t < 0.65) {
    const k = (t - 0.3) / 0.35;
    return [
      Math.round(70 + k * 155),
      Math.round(36 + k * 44),
      Math.round(120 - k * 10),
    ];
  }
  const k = (t - 0.65) / 0.35;
  return [
    Math.round(225 + k * 30),
    Math.round(80 + k * 165),
    Math.round(110 + k * 115),
  ];
}
