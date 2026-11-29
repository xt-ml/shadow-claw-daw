/** @import { DawAudioClip } from "../../types.js" */

import { evaluateClipGainEnvelope } from "../../shadow-claw-daw/evaluate-clip-gain-envelope.js";

/**
 * Renders an SVG overlay showing fade-in/fade-out wedges and gain envelope curves on a timeline clip.
 *
 * @param {Partial<DawAudioClip> | null | undefined} clip
 * @param {number} [bpm=120]
 * @returns {string}
 */
export function renderClipFadeOverlaySvg(clip, bpm = 120) {
  if (!clip) return "";
  const clipDurSec = (Number(clip.duration || 4) * 60) / (Number(bpm) || 120);
  const fadeIn = Math.max(0, Number(clip.fadeIn) || 0);
  const fadeOut = Math.max(0, Number(clip.fadeOut) || 0);
  const env = Array.isArray(clip.gainEnvelope) ? clip.gainEnvelope : [];
  if (fadeIn <= 0 && fadeOut <= 0 && env.length === 0) return "";
  if (clipDurSec <= 0) return "";

  const parts = [];
  if (fadeIn > 0) {
    const endPct = Math.min(100, (fadeIn / clipDurSec) * 100);
    const pts = ["0,0"];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const t = frac * fadeIn;
      const g = evaluateClipGainEnvelope(
        { gain: 1, fadeIn, fadeInType: clip.fadeInType || "linear" },
        t,
        clipDurSec,
      );
      const x = frac * endPct;
      const y = (1 - Math.max(0, Math.min(1, g))) * 100;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    pts.push(`${endPct.toFixed(1)},0`);
    parts.push(
      `<path d="M ${pts.join(" L ")} Z" fill="rgba(15, 23, 42, 0.45)" />`,
    );
  }

  if (fadeOut > 0) {
    const startPct = Math.max(0, 100 - (fadeOut / clipDurSec) * 100);
    const pts = [`${startPct.toFixed(1)},0`];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const t = clipDurSec - fadeOut + frac * fadeOut;
      const g = evaluateClipGainEnvelope(
        { gain: 1, fadeOut, fadeOutType: clip.fadeOutType || "linear" },
        t,
        clipDurSec,
      );
      const x = startPct + frac * (100 - startPct);
      const y = (1 - Math.max(0, Math.min(1, g))) * 100;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    pts.push("100,0");
    parts.push(
      `<path d="M ${pts.join(" L ")} Z" fill="rgba(15, 23, 42, 0.45)" />`,
    );
  }

  if (env.length > 0) {
    const polyPts = [];
    const envSteps = 20;
    for (let i = 0; i <= envSteps; i++) {
      const t = (i / envSteps) * clipDurSec;
      const g = evaluateClipGainEnvelope(
        { gain: 1, gainEnvelope: env },
        t,
        clipDurSec,
      );
      const x = (i / envSteps) * 100;
      const y = (1 - Math.max(0, Math.min(1, g / 2))) * 100;
      polyPts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    parts.push(
      `<polyline points="${polyPts.join(" ")}" fill="none" stroke="rgba(253, 224, 71, 0.85)" stroke-width="1.8" vector-effect="non-scaling-stroke" />`,
    );
  }

  return `<svg class="scdaw-timeline__clip-fade-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${parts.join("")}</svg>`;
}
