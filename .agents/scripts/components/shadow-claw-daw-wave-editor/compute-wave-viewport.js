/**
 * Compute visible [viewStartSec, viewEndSec] window from zoom and scroll fraction.
 *
 * @param {{ durationSec?: number, zoom?: number, scrollFrac?: number }} [options={}]
 * @returns {{ viewStartSec: number, viewEndSec: number, viewDurSec: number }}
 */
export function computeWaveViewport({
  durationSec = 1,
  zoom = 1,
  scrollFrac = 0,
} = {}) {
  const dur = Math.max(0.01, Number(durationSec) || 1);
  const z = Math.max(1, Math.min(64, Number(zoom) || 1));
  const viewDurSec = dur / z;
  const maxStart = Math.max(0, dur - viewDurSec);
  const frac = Math.max(0, Math.min(1, Number(scrollFrac) || 0));
  const viewStartSec = maxStart * frac;
  const viewEndSec = Math.min(dur, viewStartSec + viewDurSec);
  return {
    viewStartSec: Number(viewStartSec.toFixed(6)),
    viewEndSec: Number(viewEndSec.toFixed(6)),
    viewDurSec: Number(viewDurSec.toFixed(6)),
  };
}
