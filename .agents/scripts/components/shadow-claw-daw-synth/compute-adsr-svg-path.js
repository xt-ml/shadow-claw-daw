/**
 * Options for computing an ADSR envelope SVG path.
 *
 * @typedef {object} AdsrSvgPathOptions
 * @property {number} [attack=0.01]
 * @property {number} [decay=0.2]
 * @property {number} [sustain=0.5]
 * @property {number} [release=0.2]
 * @property {number} [width=260]
 * @property {number} [height=96]
 */

/**
 * Builds an SVG path string visualizing an ADSR envelope inside `width x height`.
 *
 * @param {AdsrSvgPathOptions} [opts]
 * @returns {string}
 */
export function computeAdsrSvgPath({
  attack = 0.01,
  decay = 0.2,
  sustain = 0.5,
  release = 0.2,
  width = 260,
  height = 96,
} = {}) {
  const padX = 10;
  const padY = 10;
  const innerW = Math.max(40, width - padX * 2);
  const innerH = Math.max(20, height - padY * 2);
  const baseY = padY + innerH;

  const atk = Math.max(0.002, Number(attack || 0.01));
  const dec = Math.max(0.01, Number(decay || 0.2));
  const sus = Math.max(0, Math.min(1, Number(sustain ?? 0.5)));
  const rel = Math.max(0.01, Number(release || 0.2));

  const sustainHold = 0.35;
  const totalTime = Math.max(0.1, atk + dec + sustainHold + rel);

  const x0 = padX;
  const x1 = x0 + (atk / totalTime) * innerW;
  const x2 = x1 + (dec / totalTime) * innerW;
  const x3 = x2 + (sustainHold / totalTime) * innerW;
  const x4 = padX + innerW;

  const yPeak = padY;
  const ySus = baseY - sus * innerH;

  return `M ${x0.toFixed(1)} ${baseY.toFixed(1)} L ${x1.toFixed(1)} ${yPeak.toFixed(1)} L ${x2.toFixed(1)} ${ySus.toFixed(1)} L ${x3.toFixed(1)} ${ySus.toFixed(1)} L ${x4.toFixed(1)} ${baseY.toFixed(1)}`;
}
