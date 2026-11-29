/**
 * Gain envelope control point with optional internal drag marker.
 *
 * @typedef {{ time: number, value: number, _isDragged?: boolean }} DraggableEnvelopePoint
 */

/**
 * Options for `applyEnvelopePointDrag`.
 *
 * @typedef {object} EnvelopePointDragOptions
 * @property {number} [index=0]
 * @property {number} [timeSec=0]
 * @property {number} [value=1]
 * @property {number} [durationSec=Infinity]
 * @property {Array<{ time: number, value: number }> | null} [originalPoints=null]
 */

/**
 * Audacity 4 drag-eat/restore semantics for clip gain envelope control points.
 * Dragging a point past neighboring points consumes them; dragging back restores
 * them from originalPoints.
 *
 * @param {Array<{ time: number, value: number }>} [points=[]]
 * @param {EnvelopePointDragOptions} [options={}]
 * @returns {{ points: Array<{ time: number, value: number }>, draggedIndex: number }}
 */
export function applyEnvelopePointDrag(
  points = [],
  {
    index = 0,
    timeSec = 0,
    value = 1,
    durationSec = Infinity,
    originalPoints = null,
  } = {},
) {
  /** @type {DraggableEnvelopePoint[]} */
  const baseline = Array.isArray(originalPoints)
    ? originalPoints.map((p) => ({
        time: Number(p.time),
        value: Number(p.value),
      }))
    : (Array.isArray(points) ? points : []).map((p) => ({
        time: Number(p.time),
        value: Number(p.value),
      }));

  baseline.sort((a, b) => a.time - b.time);
  if (baseline.length === 0) {
    const t = Math.max(
      0,
      Number.isFinite(durationSec) ? Math.min(durationSec, timeSec) : timeSec,
    );
    const v = Math.max(0, Math.min(2, Number(value)));
    return { points: [{ time: t, value: v }], draggedIndex: 0 };
  }

  const origIdx = Math.max(0, Math.min(baseline.length - 1, Math.round(index)));
  const origTime = baseline[origIdx].time;
  const clampedTime = Math.max(
    0,
    Number.isFinite(durationSec)
      ? Math.min(durationSec, Number(timeSec) || 0)
      : Math.max(0, Number(timeSec) || 0),
  );
  const clampedValue = Math.max(0, Math.min(2, Number(value ?? 1)));

  const kept = baseline.filter((pt, i) => {
    if (i === origIdx) return false;
    // Any original point lying strictly between original position and current drag position is consumed ("eaten")
    if (clampedTime >= origTime) {
      return !(pt.time >= origTime && pt.time <= clampedTime);
    }
    return !(pt.time <= origTime && pt.time >= clampedTime);
  });

  /** @type {DraggableEnvelopePoint} */
  const movedPoint = {
    time: Number(clampedTime.toFixed(6)),
    value: Number(clampedValue.toFixed(6)),
    _isDragged: true,
  };

  /** @type {DraggableEnvelopePoint[]} */
  const next = [...kept, movedPoint].sort((a, b) => a.time - b.time);
  const draggedIndex = next.findIndex((p) => p._isDragged);
  const cleanPoints = next.map(({ time, value: val }) => ({
    time,
    value: val,
  }));

  return {
    points: cleanPoints,
    draggedIndex: draggedIndex === -1 ? 0 : draggedIndex,
  };
}
