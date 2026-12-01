const test = require('node:test');
const assert = require('node:assert/strict');
const { nextEpisodeNumber, parseSeriesInput, canBecomeEpisode } = require('../src/services/series');

test('next episode number is max + 1, starting at 1', () => {
  assert.equal(nextEpisodeNumber(null), 1);
  assert.equal(nextEpisodeNumber(undefined), 1);
  assert.equal(nextEpisodeNumber(0), 1);
  assert.equal(nextEpisodeNumber(4), 5);
  assert.equal(nextEpisodeNumber('7'), 8);
});

test('series title is required, trimmed and length-limited', () => {
  assert.throws(() => parseSeriesInput({ title: '   ' }), (e) => e.status === 400);
  assert.throws(() => parseSeriesInput({}), (e) => e.status === 400);
  assert.throws(() => parseSeriesInput({ title: 'x'.repeat(121) }), (e) => e.status === 400);
  assert.deepEqual(parseSeriesInput({ title: '  Pilot Season  ' }), { title: 'Pilot Season' });
});

test('partial updates only return the fields that were sent', () => {
  assert.deepEqual(parseSeriesInput({ description: '  ' }, { partial: true }), { description: null });
  assert.deepEqual(parseSeriesInput({}, { partial: true }), {});
  assert.throws(() => parseSeriesInput({ title: '' }, { partial: true }), (e) => e.status === 400);
});

test('cover URL must be an http(s) link', () => {
  assert.throws(() => parseSeriesInput({ title: 'A', coverUrl: 'javascript:alert(1)' }), (e) => e.status === 400);
  assert.deepEqual(parseSeriesInput({ title: 'A', coverUrl: 'https://cdn.example.com/c.jpg' }).coverUrl, 'https://cdn.example.com/c.jpg');
});

test('only the owner can add a live video as an episode', () => {
  const video = { id: 'p1', authorId: 'u1', kind: 'video', status: 'live', isStory: false, seriesId: null };
  assert.equal(canBecomeEpisode(video, { userId: 'u1', seriesId: 's1' }).ok, true);
  assert.equal(canBecomeEpisode(null, { userId: 'u1', seriesId: 's1' }).status, 404);
  assert.equal(canBecomeEpisode({ ...video, authorId: 'u2' }, { userId: 'u1', seriesId: 's1' }).status, 403);
  assert.equal(canBecomeEpisode({ ...video, kind: 'photo' }, { userId: 'u1', seriesId: 's1' }).status, 400);
  assert.equal(canBecomeEpisode({ ...video, status: 'removed' }, { userId: 'u1', seriesId: 's1' }).status, 400);
  assert.equal(canBecomeEpisode({ ...video, isStory: true }, { userId: 'u1', seriesId: 's1' }).status, 400);
});

test('a video already in a series cannot be added again or moved', () => {
  const video = { id: 'p1', authorId: 'u1', kind: 'video', status: 'live', isStory: false };
  assert.equal(canBecomeEpisode({ ...video, seriesId: 's1' }, { userId: 'u1', seriesId: 's1' }).status, 409);
  assert.equal(canBecomeEpisode({ ...video, seriesId: 's2' }, { userId: 'u1', seriesId: 's1' }).status, 409);
});
