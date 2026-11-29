/**
 * @typedef {object} BrowserCatalogItem
 * @property {string} [id]
 * @property {string} name
 * @property {string} [rawName]
 * @property {string} [type]
 * @property {string} [category]
 * @property {string} [kind]
 * @property {string} [format]
 * @property {string} [fxType]
 * @property {number} [size]
 * @property {any} [data]
 * @property {boolean} [isProject]
 * @property {boolean} [isAudio]
 */

/**
 * Filters browser catalog items by search query and category tab.
 *
 * @param {BrowserCatalogItem[]} items
 * @param {string} [query]
 * @param {string} [tab]
 * @returns {BrowserCatalogItem[]}
 */
export function filterBrowserItems(items, query = "", tab = "all") {
  const cleanQ = query.trim().toLowerCase();
  const cleanTab = tab.toLowerCase();
  const tabSingular = cleanTab.endsWith("s") ? cleanTab.slice(0, -1) : cleanTab;

  return items.filter((item) => {
    if (cleanTab !== "all") {
      const itemType = (item.type || "").toLowerCase();
      const itemCat = (item.category || "").toLowerCase();
      const matchesType = itemType === cleanTab || itemType === tabSingular;
      const matchesCat = itemCat === cleanTab || itemCat === tabSingular;
      if (!matchesType && !matchesCat) {
        return false;
      }
    }
    if (!cleanQ) return true;
    return (
      item.name.toLowerCase().includes(cleanQ) ||
      (item.category && item.category.toLowerCase().includes(cleanQ))
    );
  });
}
