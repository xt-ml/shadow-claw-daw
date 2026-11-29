/**
 * Parameters used to evaluate whether the synth Shadow DOM can be updated in-place.
 *
 * @typedef {object} ShouldPreserveSynthDomOptions
 * @property {string | null} [renderedTrackId=null]
 * @property {string | null} [targetTrackId=null]
 * @property {string | null} [renderedInstrument=null]
 * @property {string | null} [targetInstrument=null]
 * @property {string | null} [renderedSection=null]
 * @property {string | null} [targetSection=null]
 * @property {number | null} [renderedAlgorithm=null]
 * @property {number | null} [targetAlgorithm=null]
 * @property {string | null} [renderedLockSig=null]
 * @property {string | null} [targetLockSig=null]
 * @property {boolean} [hasContainer=false]
 */

/**
 * Determines whether the existing <shadow-claw-daw-synth> DOM can be synchronized in-place
 * without rebuilding Shadow DOM (preserves active knob pointer drags & scroll).
 *
 * @param {ShouldPreserveSynthDomOptions} [opts]
 * @returns {boolean}
 */
export function shouldPreserveSynthDom({
  renderedTrackId = null,
  targetTrackId = null,
  renderedInstrument = null,
  targetInstrument = null,
  renderedSection = null,
  targetSection = null,
  renderedAlgorithm = null,
  targetAlgorithm = null,
  renderedLockSig = null,
  targetLockSig = null,
  hasContainer = false,
} = {}) {
  if (!hasContainer) return false;
  if (!renderedTrackId || renderedTrackId !== targetTrackId) return false;
  if (renderedInstrument !== targetInstrument) return false;
  if (renderedSection !== targetSection) return false;
  if (
    targetInstrument === "tubular" &&
    Number(renderedAlgorithm) !== Number(targetAlgorithm)
  ) {
    return false;
  }
  if (targetSection === "mod" && renderedLockSig !== targetLockSig) {
    return false;
  }
  return true;
}
