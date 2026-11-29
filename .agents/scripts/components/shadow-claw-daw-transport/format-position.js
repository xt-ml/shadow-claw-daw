/**
 * Formats musical transport position as `BBB : B : S`.
 *
 * @param {number} [bar=1]
 * @param {number} [beat=1]
 * @param {number} [step=0]
 * @returns {string}
 */
export function formatPosition(bar = 1, beat = 1, step = 0) {
  const padBar = String(bar).padStart(3, "0");
  const subStep = (step % 4) + 1;
  return `${padBar} : ${beat} : ${subStep}`;
}
