// Pure helpers for series and episodes (migration 048). Kept free of I/O so they can be unit tested.
const httpError = require('../utils/httpError');

const TITLE_MAX = 120;
const DESCRIPTION_MAX = 1000;
const URL_MAX = 512;

// Episode numbers are 1-based and contiguous per series: the next one is max + 1 (0 when the series is empty).
function nextEpisodeNumber(maxEpisodeNumber) {
  const max = Number(maxEpisodeNumber);
  return (Number.isFinite(max) && max > 0 ? Math.floor(max) : 0) + 1;
}

// Validates create/update input. Only the fields present in `body` are returned, so PATCH can change one field.
function parseSeriesInput(body = {}, { partial = false } = {}) {
  const out = {};
  if (body.title !== undefined || !partial) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) throw httpError(400, 'Series title is required');
    if (title.length > TITLE_MAX) throw httpError(400, `Series title must be ${TITLE_MAX} characters or fewer`);
    out.title = title;
  }
  if (body.description !== undefined) {
    const description = body.description == null ? '' : String(body.description).trim();
    if (description.length > DESCRIPTION_MAX) throw httpError(400, `Series description must be ${DESCRIPTION_MAX} characters or fewer`);
    out.description = description || null;
  }
  if (body.coverUrl !== undefined) {
    const coverUrl = body.coverUrl == null ? '' : String(body.coverUrl).trim();
    if (coverUrl.length > URL_MAX) throw httpError(400, 'Cover URL is too long');
    if (coverUrl && !/^https?:\/\//i.test(coverUrl)) throw httpError(400, 'Cover URL must be an http or https link');
    out.coverUrl = coverUrl || null;
  }
  return out;
}

// True when a video post can be added as the next episode of a series.
function canBecomeEpisode(post, { userId, seriesId }) {
  if (!post) return { ok: false, status: 404, message: 'Video not found' };
  if (post.authorId !== userId) return { ok: false, status: 403, message: 'You can only add your own videos' };
  if (post.status !== 'live' || post.isStory) return { ok: false, status: 400, message: 'Only live videos can be episodes' };
  if (post.kind !== 'video') return { ok: false, status: 400, message: 'Only videos can be episodes' };
  if (post.seriesId && post.seriesId === seriesId) return { ok: false, status: 409, message: 'Video is already in this series' };
  if (post.seriesId) return { ok: false, status: 409, message: 'Video already belongs to another series' };
  return { ok: true };
}

module.exports = { nextEpisodeNumber, parseSeriesInput, canBecomeEpisode };
