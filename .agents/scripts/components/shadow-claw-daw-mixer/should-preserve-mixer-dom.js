/**
 * @typedef {object} PreserveMixerDomOptions
 * @property {string[]} [renderedTrackIds]
 * @property {string[]} [targetTrackIds]
 * @property {boolean} [hasContainer]
 */

/**
 * Determines whether the mixer DOM can be updated in-place rather than re-rendered.
 *
 * @param {PreserveMixerDomOptions} options
 * @returns {boolean}
 */
export function shouldPreserveMixerDom({
  renderedTrackIds = [],
  targetTrackIds = [],
  hasContainer = false,
}) {
  if (!hasContainer) return false;
  if (renderedTrackIds.length !== targetTrackIds.length) return false;
  for (let i = 0; i < renderedTrackIds.length; i++) {
    if (renderedTrackIds[i] !== targetTrackIds[i]) return false;
  }
  return true;
}
