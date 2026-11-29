/**
 * Generates an openDAW-style multi-equation waveshaper transfer curve.
 * Equations: "hardclip" | "softclip" | "sigmoid" | "atan" | "sin" | "foldback"
 *
 * @param {string} equation - Transfer function type.
 * @param {number} driveDb - Input drive in dB (0 to 30 dB).
 * @param {number} numSamples - Curve resolution (default: 1024).
 * @returns {Float32Array<ArrayBuffer>}
 */
export function createWaveshaperCurve(
  equation = "softclip",
  driveDb = 6,
  numSamples = 1024,
) {
  const curve = new Float32Array(numSamples);
  const gain = Math.pow(10, (driveDb || 0) / 20);
  const eq = String(equation || "softclip").toLowerCase();

  for (let i = 0; i < numSamples; i++) {
    const x = (i * 2) / (numSamples - 1) - 1;
    const d = x * gain;
    let y = d;
    if (eq === "hardclip") {
      y = Math.max(-1, Math.min(1, d));
    } else if (eq === "sigmoid") {
      y = 2 / (1 + Math.exp(-2 * d)) - 1;
    } else if (eq === "atan") {
      y = (2 / Math.PI) * Math.atan(d);
    } else if (eq === "sin") {
      y = Math.sin(Math.max(-Math.PI, Math.min(Math.PI, d)));
    } else if (eq === "foldback") {
      y = Math.sin(d * (Math.PI / 2));
    } else {
      // softclip (tanh)
      y = Math.tanh(d);
    }
    curve[i] = Math.max(-1, Math.min(1, y));
  }
  return curve;
}
