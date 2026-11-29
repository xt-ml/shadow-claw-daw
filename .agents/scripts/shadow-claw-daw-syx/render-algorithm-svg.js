import { describeDx7Algorithm } from "./describe-dx7-algorithm.js";

/**
 * Generates an accessible SVG topology diagram for any of the 32 DX7 algorithms.
 *
 * @param {number} [algorithm=1]
 * @param {number|null} [activeOp=null]
 * @returns {string}
 */
export function renderAlgorithmSvg(algorithm = 1, activeOp = null) {
  const desc = describeDx7Algorithm(algorithm);

  // Assign tree depth (distance above carrier row) for clean top-down layout
  /** @type {Map<number, number>} */
  const depthMap = new Map();
  /**
   * @param {number} op
   * @param {number} depth
   * @returns {void}
   */
  const assignDepth = (op, depth) => {
    const prev = depthMap.get(op) ?? -1;
    if (depth > prev) depthMap.set(op, depth);
    const info = desc.operators[op - 1];
    for (const modOp of info.modulatedBy) {
      assignDepth(modOp, depth + 1);
    }
  };
  for (const c of desc.carriers) {
    assignDepth(c, 0);
  }

  // Group operators by depth layer (0 = bottom carriers, higher = modulators above)
  let maxDepth = 0;
  for (const d of depthMap.values()) {
    if (d > maxDepth) maxDepth = d;
  }

  /** @type {number[][]} */
  const layers = Array.from({ length: maxDepth + 1 }, () => []);
  for (let op = 1; op <= 6; op++) {
    const d = depthMap.get(op) ?? 0;
    layers[d].push(op);
  }

  const width = 260;
  const height = 114;
  const boxW = 28;
  const boxH = 18;
  const bottomY = height - 28;
  const layerStepY = maxDepth > 0 ? Math.min(28, Math.floor(68 / maxDepth)) : 0;

  /** @type {Map<number, { x: number, y: number }>} */
  const coords = new Map();
  layers.forEach((opsInLayer, d) => {
    const y = bottomY - d * layerStepY;
    const count = opsInLayer.length;
    const spacing = Math.min(42, Math.floor((width - 24) / Math.max(1, count)));
    const totalW = (count - 1) * spacing;
    const startX = width / 2 - totalW / 2;
    opsInLayer.forEach((op, i) => {
      coords.set(op, { x: startX + i * spacing, y });
    });
  });

  const edgeLines = desc.edges
    .map(({ from, to }) => {
      const a = coords.get(from);
      const b = coords.get(to);
      if (!a || !b) return "";
      return `<line x1="${a.x.toFixed(1)}" y1="${(a.y + boxH / 2).toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${(b.y - boxH / 2).toFixed(1)}" stroke="rgba(128, 212, 219, 0.7)" stroke-width="1.5" />`;
    })
    .join("");

  const carrierBusY = height - 6;
  const carrierDrops = desc.carriers
    .map((op) => {
      const c = coords.get(op) || { x: 0, y: 0 };
      return `<line x1="${c.x.toFixed(1)}" y1="${(c.y + boxH / 2).toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${carrierBusY}" stroke="#80d4db" stroke-width="1.5" />`;
    })
    .join("");

  const carrierMinX = Math.min(
    ...desc.carriers.map((op) => (coords.get(op) || { x: 0 }).x),
  );
  const carrierMaxX = Math.max(
    ...desc.carriers.map((op) => (coords.get(op) || { x: 0 }).x),
  );

  const boxes = desc.operators
    .map((info) => {
      const c = coords.get(info.op) || { x: 0, y: 0 };
      const x = c.x - boxW / 2;
      const y = c.y - boxH / 2;
      const isSelected = Number(activeOp) === info.op;
      const fill = info.isCarrier ? "#1b3b3e" : "#1d2426";
      const stroke = isSelected
        ? "#f59e0b"
        : info.isCarrier
          ? "#80d4db"
          : "#64748b";
      const fbArc = info.hasFeedback
        ? `<path d="M ${(x + boxW).toFixed(1)} ${(c.y - 3).toFixed(1)} C ${(x + boxW + 10).toFixed(1)} ${(c.y - 10).toFixed(1)}, ${(x + boxW + 10).toFixed(1)} ${(c.y + 10).toFixed(1)}, ${(x + boxW).toFixed(1)} ${(c.y + 3).toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.4" />`
        : "";
      return `
        ${fbArc}
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${boxW}" height="${boxH}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${isSelected ? "2" : "1.2"}" />
        <text x="${c.x.toFixed(1)}" y="${(c.y + 3.5).toFixed(1)}" text-anchor="middle" font-size="9" font-family="monospace" font-weight="700" fill="${info.isCarrier ? "#a5f3fc" : "#cbd5e1"}">OP${info.op}</text>
      `;
    })
    .join("");

  return `<svg class="scdaw-synth__algo-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="DX7 Algorithm ${desc.algorithm}: carriers ${desc.carriers.join(", ")}; modulators ${desc.modulators.join(", ") || "none"}">
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="rgba(8, 13, 15, 0.7)" stroke="rgba(255,255,255,0.1)" />
    ${edgeLines}
    ${carrierDrops}
    <line x1="${Math.max(12, carrierMinX).toFixed(1)}" y1="${carrierBusY}" x2="${Math.min(width - 12, carrierMaxX).toFixed(1)}" y2="${carrierBusY}" stroke="#80d4db" stroke-width="2" />
    ${boxes}
    <text x="8" y="13" font-size="9" font-family="monospace" fill="#94a3b8">ALG ${String(desc.algorithm).padStart(2, "0")}</text>
  </svg>`;
}
