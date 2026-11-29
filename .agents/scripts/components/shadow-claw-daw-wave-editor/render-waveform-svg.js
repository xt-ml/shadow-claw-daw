/** @import { DawAudioClip } from "../../types.js" */
/** @import { WaveSelection } from "../types.js" */

import { computeWaveformEnvelope } from "./compute-waveform-envelope.js";
import { evaluateClipGainEnvelope } from "../../shadow-claw-daw/evaluate-clip-gain-envelope.js";

/**
 * Options for rendering a waveform SVG with selection and envelope overlays.
 *
 * @typedef {object} RenderWaveformSvgOptions
 * @property {Float32Array[] | number[][]} [channels=[]]
 * @property {number} [durationSec=1]
 * @property {number} [viewStartSec=0]
 * @property {number | null} [viewEndSec=null]
 * @property {WaveSelection | null} [selection=null]
 * @property {DawAudioClip | null} [clip=null]
 * @property {number} [sampleRate=44100]
 * @property {number} [width=600]
 * @property {number} [height=160]
 */

/**
 * Render accessible SVG waveform, RMS core, selection highlight, fade wedges, and gain envelope handles.
 *
 * @param {RenderWaveformSvgOptions} [options={}]
 * @returns {string}
 */
export function renderWaveformSvg({
  channels = [],
  durationSec = 1,
  viewStartSec = 0,
  viewEndSec = null,
  selection = null,
  clip = null,
  sampleRate = 44100,
  width = 600,
  height = 160,
} = {}) {
  const dur = Math.max(0.01, Number(durationSec) || 1);
  const vStart = Math.max(0, Number(viewStartSec) || 0);
  const vEnd =
    viewEndSec === null || viewEndSec === undefined
      ? dur
      : Math.max(vStart + 0.001, Math.min(dur, Number(viewEndSec)));
  const vSpan = vEnd - vStart;
  const midY = height / 2;
  const ampScale = height * 0.44;

  const pcm = channels?.[0] || new Float32Array(0);
  const sr = Math.max(1, Number(sampleRate) || 44100);
  const startFrame = Math.floor(vStart * sr);
  const endFrame = Math.min(pcm.length, Math.ceil(vEnd * sr));
  const buckets = computeWaveformEnvelope(
    pcm,
    Math.min(240, Math.max(40, Math.round(width / 3))),
    { startFrame, endFrame },
  );

  let peakPolygon = "";
  let rmsPolygon = "";
  if (buckets.length > 0) {
    const topPts = [];
    const botPts = [];
    const rmsTop = [];
    const rmsBot = [];
    for (let i = 0; i < buckets.length; i++) {
      const x = (i / Math.max(1, buckets.length - 1)) * width;
      const yMax = midY - Math.max(-1, Math.min(1, buckets[i].max)) * ampScale;
      const yMin = midY - Math.max(-1, Math.min(1, buckets[i].min)) * ampScale;
      const yRmsT = midY - Math.min(1, buckets[i].rms) * ampScale;
      const yRmsB = midY + Math.min(1, buckets[i].rms) * ampScale;
      topPts.push(`${x.toFixed(1)},${yMax.toFixed(1)}`);
      botPts.unshift(`${x.toFixed(1)},${yMin.toFixed(1)}`);
      rmsTop.push(`${x.toFixed(1)},${yRmsT.toFixed(1)}`);
      rmsBot.unshift(`${x.toFixed(1)},${yRmsB.toFixed(1)}`);
    }
    peakPolygon = `<polygon class="scdaw-wave__peak" points="${topPts.concat(botPts).join(" ")}" fill="rgba(128, 212, 219, 0.35)" stroke="var(--accent, #80d4db)" stroke-width="1" />`;
    rmsPolygon = `<polygon class="scdaw-wave__rms" points="${rmsTop.concat(rmsBot).join(" ")}" fill="rgba(157, 240, 248, 0.55)" />`;
  }

  let selectionRect = "";
  const selLength = selection
    ? (selection.lengthSec ?? selection.endSec - selection.startSec)
    : 0;
  if (selection && selLength > 0.001) {
    const x1 = Math.max(
      0,
      Math.min(width, ((selection.startSec - vStart) / vSpan) * width),
    );
    const x2 = Math.max(
      0,
      Math.min(width, ((selection.endSec - vStart) / vSpan) * width),
    );
    if (x2 > x1) {
      selectionRect = `<rect class="scdaw-wave__selection" x="${x1.toFixed(1)}" y="0" width="${(x2 - x1).toFixed(1)}" height="${height}" fill="rgba(250, 204, 21, 0.18)" stroke="rgba(250, 204, 21, 0.75)" stroke-width="1" />`;
    }
  }

  let envOverlay = "";
  if (clip) {
    const envPts = Array.isArray(clip.gainEnvelope) ? clip.gainEnvelope : [];
    const hasFades =
      (Number(clip.fadeIn) || 0) > 0 || (Number(clip.fadeOut) || 0) > 0;
    if (hasFades || envPts.length > 0) {
      const curvePts = [];
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const t = vStart + (i / steps) * vSpan;
        const g = evaluateClipGainEnvelope(clip, t, dur);
        const x = (i / steps) * width;
        const y = height - Math.max(0, Math.min(1, g / 2)) * height;
        curvePts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      }
      envOverlay += `<polyline class="scdaw-wave__env-curve" points="${curvePts.join(" ")}" fill="none" stroke="#fde047" stroke-width="1.8" />`;
    }
    envOverlay += envPts
      .map((pt, idx) => {
        if (pt.time < vStart || pt.time > vEnd) return "";
        const cx = ((pt.time - vStart) / vSpan) * width;
        const cy = height - Math.max(0, Math.min(1, pt.value / 2)) * height;
        return `<circle class="scdaw-wave__env-point" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#fde047" stroke="#0f172a" stroke-width="1.5" data-index="${idx}" role="slider" tabindex="0" aria-label="Envelope point ${idx + 1} at ${pt.time.toFixed(2)} seconds, gain ${pt.value.toFixed(2)}" aria-valuemin="0" aria-valuemax="2" aria-valuenow="${pt.value.toFixed(2)}" />`;
      })
      .join("");
  }

  return `
    <svg class="scdaw-wave__svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Waveform display${clip ? ` for ${clip.name}` : ""}">
      <line x1="0" y1="${midY}" x2="${width}" y2="${midY}" stroke="rgba(255,255,255,0.18)" stroke-width="1" />
      ${peakPolygon}
      ${rmsPolygon}
      ${selectionRect}
      ${envOverlay}
    </svg>
  `.trim();
}
