import { mapSpectrogramColor } from "../../shadow-claw-daw-spectral-dsp/map-spectrogram-color.js";

/**
 * Column-major spectrogram matrix accepted by `renderSpectrogramSvg`.
 *
 * @typedef {object} SpectrogramMatrix
 * @property {number} columns
 * @property {number} rows
 * @property {Float32Array} data
 * @property {number} [minFreq]
 * @property {number} [maxFreq]
 */

/**
 * Frequency-band selection overlay bounds.
 *
 * @typedef {object} SpectrogramFreqSelection
 * @property {number} lowFreq
 * @property {number} highFreq
 * @property {number} [maxFreq]
 */

/**
 * Options for rendering a spectrogram SVG heatmap.
 *
 * @typedef {object} RenderSpectrogramSvgOptions
 * @property {SpectrogramMatrix | null} [spectrogram]
 * @property {string} [palette="roseus"]
 * @property {number} [width=600]
 * @property {number} [height=160]
 * @property {SpectrogramFreqSelection | null} [freqSelection=null]
 */

/**
 * Render an accessible SVG spectrogram heatmap with optional spectral selection overlay.
 *
 * @param {RenderSpectrogramSvgOptions} [options={}]
 * @returns {string}
 */
export function renderSpectrogramSvg({
  spectrogram,
  palette = "roseus",
  width = 600,
  height = 160,
  freqSelection = null,
} = {}) {
  const cols = Math.max(1, spectrogram?.columns || 1);
  const rows = Math.max(1, spectrogram?.rows || 1);
  const data = spectrogram?.data || new Float32Array(cols * rows);

  // Downsample horizontally to <= 64 columns so SVG stays lightweight
  const drawCols = Math.min(64, cols);
  const cellW = width / drawCols;
  const cellH = height / rows;
  const rects = [];

  for (let dc = 0; dc < drawCols; dc++) {
    const srcCol = Math.min(cols - 1, Math.floor((dc * cols) / drawCols));
    const x = dc * cellW;
    for (let r = 0; r < rows; r++) {
      const val = data[srcCol * rows + r] || 0;
      const [cr, cg, cb] = mapSpectrogramColor(val, palette);
      const y = height - (r + 1) * cellH;
      rects.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(cellW + 0.5).toFixed(1)}" height="${(cellH + 0.5).toFixed(1)}" fill="rgb(${cr},${cg},${cb})" />`,
      );
    }
  }

  let freqSelRect = "";
  if (
    freqSelection &&
    Number.isFinite(freqSelection.lowFreq) &&
    Number.isFinite(freqSelection.highFreq)
  ) {
    const fMin = spectrogram?.minFreq ?? 20;
    const fMax = freqSelection.maxFreq ?? spectrogram?.maxFreq ?? 22050;
    const lo = Math.max(
      fMin,
      Math.min(fMax, Math.min(freqSelection.lowFreq, freqSelection.highFreq)),
    );
    const hi = Math.max(
      fMin,
      Math.min(fMax, Math.max(freqSelection.lowFreq, freqSelection.highFreq)),
    );
    const span = Math.max(1, fMax - fMin);
    const yTop = height - ((hi - fMin) / span) * height;
    const yBot = height - ((lo - fMin) / span) * height;
    freqSelRect = `<rect class="scdaw-wave__freq-selection" x="0" y="${yTop.toFixed(1)}" width="${width}" height="${Math.max(2, yBot - yTop).toFixed(1)}" fill="rgba(250, 204, 21, 0.18)" stroke="#fde047" stroke-width="1" />`;
  }

  return `
    <svg class="scdaw-wave__svg scdaw-wave__svg--spectrogram" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Spectrogram view (${palette})">
      ${rects.join("")}
      ${freqSelRect}
    </svg>
  `.trim();
}
