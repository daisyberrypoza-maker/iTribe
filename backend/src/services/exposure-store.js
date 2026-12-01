// Redis storage for the Discover exposure ledger (plan: docs/plans/discover-exposure-ledger.md).
// Every call fails open: a Redis error never breaks the feed. Off unless FEED_EXPOSURE_LEDGER=true.
const redis = require('../redis');
const { demoteRecentlyExposed, promoteUnseen, REPEAT_WINDOW_MS } = require('./exposure');

const MAX_ENTRIES = 500;
const TTL_SECONDS = 14 * 24 * 60 * 60;

function enabled() {
  return process.env.FEED_EXPOSURE_LEDGER === 'true';
}

function keyFor(surface, userId) {
  return `feed:exposed:${surface}:${userId}`;
}

// Returns the ranked ids with repeats demoted and unseen posts promoted. Returns the input unchanged on any error.
async function applyLedger(surface, userId, rankedIds, now = Date.now()) {
  if (!enabled()) return rankedIds;
  try {
    const rows = await redis.zrange(keyFor(surface, userId), 0, -1, 'WITHSCORES');
    const exposedAt = new Map();
    for (let i = 0; i < rows.length; i += 2) exposedAt.set(String(rows[i]), Number(rows[i + 1]));
    const demoted = demoteRecentlyExposed(rankedIds, exposedAt, now, REPEAT_WINDOW_MS);
    return promoteUnseen(demoted, exposedAt.keys());
  } catch (error) {
    console.error('Exposure ledger read failed; serving ranked order', error?.message || error);
    return rankedIds;
  }
}

// Records only the posts actually returned on the page. Fire-and-forget: errors are logged, never thrown.
function recordExposures(surface, userId, postIds, now = Date.now()) {
  if (!enabled() || !postIds.length) return;
  const key = keyFor(surface, userId);
  const args = [];
  for (const id of postIds) args.push(now, String(id));
  redis.pipeline()
    .zadd(key, ...args)
    .zremrangebyrank(key, 0, -(MAX_ENTRIES + 1))
    .expire(key, TTL_SECONDS)
    .exec()
    .catch((error) => console.error('Exposure ledger write failed', error?.message || error));
}

module.exports = { applyLedger, recordExposures, MAX_ENTRIES, TTL_SECONDS, enabled };
