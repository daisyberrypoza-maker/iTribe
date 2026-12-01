// Pure rules for the Discover exposure ledger (see docs/plans/discover-exposure-ledger.md).
// No Redis or database access here, so these functions can be tested directly. Storage and the feature flag come later.

const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;
const UNSEEN_EVERY = 5; // at most one unseen post promoted per five positions

// Keeps the ranked order, but moves posts shown to this viewer inside the repeat window to the end.
// Nothing is dropped, so a page is never shorter than the ranker produced.
// exposedAt: Map of postId -> shownAt (ms since epoch)
function demoteRecentlyExposed(rankedIds, exposedAt, now = Date.now(), windowMs = REPEAT_WINDOW_MS) {
  const fresh = [];
  const repeated = [];
  for (const id of rankedIds) {
    const shownAt = exposedAt.get(String(id));
    if (shownAt != null && now - shownAt < windowMs) repeated.push(id);
    else fresh.push(id);
  }
  return [...fresh, ...repeated];
}

// Gives posts the viewer has never been shown a first showing: one unseen post is moved into every
// UNSEEN_EVERY-th slot, taken from further down the list, in the order they were ranked. Ids are never duplicated.
function promoteUnseen(rankedIds, seenIds, every = UNSEEN_EVERY) {
  const seen = new Set([...seenIds].map(String));
  const unseen = rankedIds.filter((id) => !seen.has(String(id)));
  const out = [];
  const used = new Set();
  let unseenIndex = 0;
  for (const id of rankedIds) {
    if (used.has(String(id))) continue;
    if (out.length > 0 && out.length % every === 0 && unseenIndex < unseen.length) {
      const pick = unseen[unseenIndex++];
      if (!used.has(String(pick))) { out.push(pick); used.add(String(pick)); }
    }
    if (!used.has(String(id))) { out.push(id); used.add(String(id)); }
  }
  return out;
}

module.exports = { REPEAT_WINDOW_MS, UNSEEN_EVERY, demoteRecentlyExposed, promoteUnseen };
