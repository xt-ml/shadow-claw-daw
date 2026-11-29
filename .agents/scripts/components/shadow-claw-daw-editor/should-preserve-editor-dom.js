/**
 * @typedef {object} PreserveEditorDomOptions
 * @property {string | null} [renderedTrackId]
 * @property {string | null} [targetTrackId]
 * @property {number | null} [renderedSteps]
 * @property {number | null} [targetSteps]
 * @property {boolean} [hasSkeleton]
 */

/**
 * Determines whether the piano roll DOM skeleton can be updated in-place without re-rendering.
 *
 * @param {PreserveEditorDomOptions} [options]
 * @returns {boolean}
 */
export function shouldPreserveEditorDom({
  renderedTrackId = null,
  targetTrackId = null,
  renderedSteps = null,
  targetSteps = null,
  hasSkeleton = false,
} = {}) {
  if (!hasSkeleton) return false;
  if (!renderedTrackId || renderedTrackId !== targetTrackId) return false;
  if (!renderedSteps || renderedSteps !== targetSteps) return false;
  return true;
}
