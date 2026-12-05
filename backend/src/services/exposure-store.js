const redis = require('../redis');
const { demoteRecentlyExposed, promoteUnseen, REPEAT_WINDOW_MS } = require('./exposure');

const MAX_ENTRIES = 500;
const TTL_SECONDS = 14 * 24 * 60 * 60;
const SURFACES = new Set(['discover', 'explore']);

function enabled() {
  return process.env.FEED_EXPOSURE_LEDGER === 'true';
}

function normalizeSurface(surface) {
  const normalized = String(surface || '').trim().toLowerCase();
  if (!SURFACES.has(normalized)) throw new TypeError('Unsupported exposure-ledger surface');
  return normalized;
}

function keyFor(surface, userId) {
  if (userId == null || String(userId).trim() === '') throw new TypeError('Exposure-ledger userId is required');
  return `feed:exposure:v1:${normalizeSurface(surface)}:${String(userId)}`;
}

async function applyLedger(surface, userId, rankedIds, now = Date.now()) {
  if (!enabled() || !Array.isArray(rankedIds) || rankedIds.length === 0) return rankedIds;
  try {
    const rows = await redis.zrange(keyFor(surface, userId), 0, -1, 'WITHSCORES');
    if (!Array.isArray(rows)) return rankedIds;
    const exposedAt = new Map();
    for (let i = 0; i + 1 < rows.length; i += 2) {
      const score = Number(rows[i + 1]);
      if (Number.isFinite(score)) exposedAt.set(String(rows[i]), score);
    }
    const demoted = demoteRecentlyExposed(rankedIds, exposedAt, now, REPEAT_WINDOW_MS);
    return promoteUnseen(demoted, exposedAt.keys());
  } catch (error) {
    console.error('Exposure ledger read failed; serving ranked order', error?.message || error);
    return rankedIds;
  }
}

function recordExposures(surface, userId, postIds, now = Date.now()) {
  if (!enabled() || !Array.isArray(postIds) || postIds.length === 0) return;
  try {
    const key = keyFor(surface, userId);
    const args = [];
    for (const id of postIds) args.push(now, String(id));
    const pipeline = redis.pipeline();
    pipeline.zadd(key, ...args);
    pipeline.zremrangebyrank(key, 0, -(MAX_ENTRIES + 1));
    pipeline.expire(key, TTL_SECONDS);
    const result = pipeline.exec();
    Promise.resolve(result).catch((error) => {
      console.error('Exposure ledger write failed', error?.message || error);
    });
  } catch (error) {
    console.error('Exposure ledger write failed', error?.message || error);
  }
}

module.exports = { applyLedger, recordExposures, keyFor, normalizeSurface, MAX_ENTRIES, TTL_SECONDS, enabled };
