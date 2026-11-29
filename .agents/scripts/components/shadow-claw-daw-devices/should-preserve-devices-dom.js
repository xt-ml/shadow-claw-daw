/** @import { TrackDeviceChainItem } from "./get-device-chain-for-track.js" */

/**
 * @typedef {object} PreserveDevicesDomOptions
 * @property {string | null} [renderedTrackId]
 * @property {string | null} [targetTrackId]
 * @property {TrackDeviceChainItem[]} [renderedChain]
 * @property {TrackDeviceChainItem[]} [targetChain]
 * @property {boolean} [hasContainer]
 */

/**
 * Determines whether the device rack DOM can be synced in-place instead of re-rendered.
 *
 * @param {PreserveDevicesDomOptions} [options]
 * @returns {boolean}
 */
export function shouldPreserveDevicesDom({
  renderedTrackId = null,
  targetTrackId = null,
  renderedChain = [],
  targetChain = [],
  hasContainer = false,
} = {}) {
  if (!hasContainer) return false;
  if (!renderedTrackId || renderedTrackId !== targetTrackId) return false;
  if (!Array.isArray(renderedChain) || !Array.isArray(targetChain))
    return false;
  if (renderedChain.length !== targetChain.length) return false;
  for (let i = 0; i < renderedChain.length; i++) {
    const r = renderedChain[i];
    const t = targetChain[i];
    if (!r || !t) return false;
    if (r.role !== t.role || r.type !== t.type) return false;
    if ((r.params?.id || "") !== (t.params?.id || "")) return false;
  }
  return true;
}
