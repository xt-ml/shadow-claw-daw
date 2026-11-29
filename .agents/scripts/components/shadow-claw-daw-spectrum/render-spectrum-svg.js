/**
 * @typedef {object} RenderSpectrumSvgOptions
 * @property {Float32Array | number[]} [frequencies]
 * @property {Float32Array | number[]} [magnitudesDb]
 * @property {"log" | "linear" | string} [scale]
 * @property {number} [minFreq]
 * @property {number} [maxFreq]
 * @property {number} [minDb]
 * @property {number} [maxDb]
 * @property {number} [peakFreq]
 * @property {number} [peakDb]
 * @property {string} [peakNote]
 * @property {number | null} [cursorFreq]
 * @property {number} [width]
 * @property {number} [height]
 */

/**
 * Render an accessible SVG magnitude spectrum plot (log or linear frequency axis).
 *
 * @param {RenderSpectrumSvgOptions} [options]
 * @returns {string}
 */
export function renderSpectrumSvg({
  frequencies = [],
  magnitudesDb = [],
  scale = "log",
  minFreq = 20,
  maxFreq = 20000,
  minDb = -90,
  maxDb = 0,
  peakFreq = 0,
  peakDb = -90,
  peakNote = "--",
  cursorFreq = null,
  width = 600,
  height = 180,
} = {}) {
  const len = Math.min(frequencies.length, magnitudesDb.length);
  const fMin = Math.max(20, Number(minFreq) || 20);
  const fMax = Math.max(fMin + 10, Number(maxFreq) || 20000);
  const dbMin = Number(minDb ?? -90);
  const dbMax = Math.max(dbMin + 10, Number(maxDb ?? 0));

  /** @param {number} f */
  const freqToX = (f) => {
    const clamped = Math.max(fMin, Math.min(fMax, f));
    if (scale === "linear") {
      return ((clamped - fMin) / (fMax - fMin)) * width;
    }
    const logMin = Math.log10(fMin);
    const logMax = Math.log10(fMax);
    return ((Math.log10(clamped) - logMin) / (logMax - logMin)) * width;
  };

  /** @param {number} db */
  const dbToY = (db) => {
    const norm = Math.max(0, Math.min(1, (db - dbMin) / (dbMax - dbMin)));
    return height - norm * (height - 18) - 10;
  };

  let pathD = "";
  let fillD = "";
  if (len > 1) {
    /** @type {string[]} */
    const pts = [];
    const stride = Math.max(1, Math.floor(len / 240));
    for (let i = 1; i < len; i += stride) {
      const f = frequencies[i];
      if (f < fMin || f > fMax) continue;
      const x = freqToX(f);
      const y = dbToY(magnitudesDb[i]);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    if (pts.length > 0) {
      pathD = `M ${pts.join(" L ")}`;
      const firstX = pts[0].split(",")[0];
      const lastX = pts[pts.length - 1].split(",")[0];
      fillD = `${pathD} L ${lastX},${height} L ${firstX},${height} Z`;
    }
  }

  const gridFreqs =
    scale === "linear"
      ? [2000, 5000, 10000, 15000]
      : [50, 100, 200, 500, 1000, 2000, 5000, 10000];
  const gridHtml = gridFreqs
    .filter((f) => f >= fMin && f <= fMax)
    .map((f) => {
      const x = freqToX(f);
      const label = f >= 1000 ? `${f / 1000}k` : String(f);
      return `<line x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${height}" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
        <text x="${(x + 3).toFixed(1)}" y="${height - 3}" fill="rgba(148,163,184,0.8)" font-size="9">${label}</text>`;
    })
    .join("");

  const peakX = peakFreq >= fMin ? freqToX(peakFreq) : 0;
  const peakY = dbToY(peakDb);
  const peakMarker =
    peakFreq >= fMin
      ? `<circle cx="${peakX.toFixed(1)}" cy="${peakY.toFixed(1)}" r="4" fill="#fde047" stroke="#0f172a" stroke-width="1.2" />
         <text x="${Math.min(width - 95, peakX + 6).toFixed(1)}" y="${Math.max(12, peakY - 4).toFixed(1)}" fill="#fde047" font-size="10">${Math.round(peakFreq)} Hz (${peakNote})</text>`
      : "";

  const cursorLine =
    cursorFreq && cursorFreq >= fMin && cursorFreq <= fMax
      ? `<line x1="${freqToX(cursorFreq).toFixed(1)}" y1="0" x2="${freqToX(cursorFreq).toFixed(1)}" y2="${height}" stroke="rgba(255,255,255,0.45)" stroke-dasharray="3 3" stroke-width="1" />`
      : "";

  return `
    <svg class="scdaw-spectrum__svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Frequency spectrum plot, peak ${Math.round(peakFreq)} Hz (${peakNote}) at ${peakDb.toFixed(1)} dB">
      ${gridHtml}
      ${fillD ? `<path d="${fillD}" fill="rgba(128, 212, 219, 0.2)" />` : ""}
      ${pathD ? `<path d="${pathD}" fill="none" stroke="var(--accent, #80d4db)" stroke-width="1.8" />` : ""}
      ${cursorLine}
      ${peakMarker}
    </svg>
  `.trim();
}
