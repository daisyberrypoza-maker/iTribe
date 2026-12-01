const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const { sequelize, User, Post, Series } = require('../src/db');
const seriesRouter = require('../src/routes/series');

const app = express();
app.use(express.json());
app.use('/v1/series', seriesRouter);
app.use((error, req, res, next) => {
  res.status(error.status || 500).json({ error: error.expose ? error.message : (error.status ? error.message : 'Server error'), code: error.code });
});

let server;
let baseUrl;
let owner;
let viewer;
let outsider;
let tokens;

function tokenFor(user) {
  return jwt.sign({ id: user.id, country: user.country }, config.jwtSecret);
}
async function call(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.as) headers.Authorization = 'Bearer ' + tokens[options.as];
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    method: options.method || 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  return { status: response.status, data: await response.json() };
}

test.before(async () => {
  if (process.env.RUN_SERIES_INTEGRATION !== 'true') return;
  assert.ok(config.jwtSecret.length >= 32, 'test JWT_SECRET must be configured');
  await sequelize.authenticate();
  // This suite runs only against the dedicated ephemeral CI MySQL database.
  await sequelize.sync({ force: true });

  // Exercise the real SQL migration against a schema where the new objects are absent.
  const mysql = require('mysql2/promise');
  const fs = require('node:fs');
  const path = require('node:path');
  const migration = fs.readFileSync(path.join(__dirname, '../migrations/048-series-episodes.sql'), 'utf8');
  const migrationDb = await mysql.createConnection({
    ...config.db,
    multipleStatements: true,
  });
  try {
    await migrationDb.query('DROP TABLE IF EXISTS series');
    await migrationDb.query('ALTER TABLE posts DROP INDEX IF EXISTS posts_series_episode');
    await migrationDb.query('ALTER TABLE posts DROP COLUMN IF EXISTS seriesId');
    await migrationDb.query('ALTER TABLE posts DROP COLUMN IF EXISTS episodeNumber');
    await migrationDb.query(migration);
    const [seriesTables] = await migrationDb.query("SHOW TABLES LIKE 'series'");
    const [postColumns] = await migrationDb.query("SHOW COLUMNS FROM posts WHERE Field IN ('seriesId', 'episodeNumber')");
    const [seriesIndexes] = await migrationDb.query("SHOW INDEX FROM posts WHERE Key_name='posts_series_episode'");
    assert.equal(seriesTables.length, 1, 'migration creates series table');
    assert.equal(postColumns.length, 2, 'migration adds both episode columns');
    assert.ok(seriesIndexes.length > 0, 'migration adds unique series/episode index');
  } finally {
    await migrationDb.end();
  }

  const makeUser = (username) => User.create({
    username, email: username + '@example.test', passwordHash: 'not-used-in-this-test',
    displayName: username, country: 'NG', termsAcceptedAt: new Date(),
  });
  [owner, viewer, outsider] = await Promise.all([
    makeUser('series-owner'), makeUser('series-viewer'), makeUser('series-outsider'),
  ]);
  tokens = { owner: tokenFor(owner), viewer: tokenFor(viewer), outsider: tokenFor(outsider) };
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
});

test('series lifecycle enforces creator ownership, episode eligibility, numbering and viewer privacy', {
  skip: process.env.RUN_SERIES_INTEGRATION !== 'true',
}, async () => {
  const noAuth = await call('/v1/series', { method: 'POST', body: { title: 'Unauthenticated' } });
  assert.equal(noAuth.status, 401);

  const created = await call('/v1/series', {
    method: 'POST', as: 'owner', body: { title: '  First Season  ', description: 'A test series' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.title, 'First Season');
  const seriesId = created.data.id;

  const missingTermsUser = await User.create({
    username: 'series-no-terms', email: 'series-no-terms@example.test',
    passwordHash: 'not-used', displayName: 'No Terms', country: 'NG',
  });
  tokens.noTerms = tokenFor(missingTermsUser);
  const blocked = await call('/v1/series', {
    method: 'POST', as: 'noTerms', body: { title: 'Blocked Series' },
  });
  assert.equal(blocked.status, 428);

  const firstPost = await Post.create({
    authorId: owner.id, kind: 'video', mediaUrl: 'https://example.test/episode-1.mp4',
    status: 'live', isStory: false, visibility: 'public',
  });
  const secondPost = await Post.create({
    authorId: owner.id, kind: 'video', mediaUrl: 'https://example.test/episode-2.mp4',
    status: 'live', isStory: false, visibility: 'private',
  });
  const photo = await Post.create({
    authorId: owner.id, kind: 'photo', mediaUrl: 'https://example.test/photo.jpg',
    status: 'live', isStory: false,
  });
  const otherUsersVideo = await Post.create({
    authorId: outsider.id, kind: 'video', mediaUrl: 'https://example.test/outsider.mp4',
    status: 'live', isStory: false,
  });

  const firstEpisode = await call('/v1/series/' + seriesId + '/episodes', {
    method: 'POST', as: 'owner', body: { postId: firstPost.id },
  });
  assert.equal(firstEpisode.status, 201);
  assert.equal(firstEpisode.data.episodeNumber, 1);

  const secondEpisode = await call('/v1/series/' + seriesId + '/episodes', {
    method: 'POST', as: 'owner', body: { postId: secondPost.id },
  });
  assert.equal(secondEpisode.status, 201);
  assert.equal(secondEpisode.data.episodeNumber, 2);

  const rejectPhoto = await call('/v1/series/' + seriesId + '/episodes', {
    method: 'POST', as: 'owner', body: { postId: photo.id },
  });
  assert.equal(rejectPhoto.status, 400);

  const rejectForeignPost = await call('/v1/series/' + seriesId + '/episodes', {
    method: 'POST', as: 'owner', body: { postId: otherUsersVideo.id },
  });
  assert.equal(rejectForeignPost.status, 403);

  const rejectNonOwnerEdit = await call('/v1/series/' + seriesId, {
    method: 'PATCH', as: 'viewer', body: { title: 'Hijacked' },
  });
  assert.equal(rejectNonOwnerEdit.status, 403);

  const ownerView = await call('/v1/series/' + seriesId, { as: 'owner' });
  assert.equal(ownerView.status, 200);
  assert.deepEqual(ownerView.data.episodes.map((episode) => episode.id), [firstPost.id, secondPost.id]);

  const publicView = await call('/v1/series/' + seriesId, { as: 'viewer' });
  assert.equal(publicView.status, 200);
  assert.deepEqual(publicView.data.episodes.map((episode) => episode.id), [firstPost.id]);

  const mine = await call('/v1/series/mine', { as: 'owner' });
  assert.equal(mine.status, 200);
  assert.equal(mine.data.series[0].episodeCount, 2);

  const removedEpisode = await call('/v1/series/' + seriesId + '/episodes/' + firstPost.id, {
    method: 'DELETE', as: 'owner',
  });
  assert.equal(removedEpisode.status, 200);
  const afterRemoval = await Post.findByPk(firstPost.id);
  assert.equal(afterRemoval.seriesId, null);
  assert.equal(afterRemoval.episodeNumber, null);

  const deleted = await call('/v1/series/' + seriesId, { method: 'DELETE', as: 'owner' });
  assert.equal(deleted.status, 200);
  const removedSeries = await Series.findByPk(seriesId);
  assert.equal(removedSeries.status, 'removed');
  const detachedSecondEpisode = await Post.findByPk(secondPost.id);
  assert.equal(detachedSecondEpisode.seriesId, null);
  assert.equal(detachedSecondEpisode.episodeNumber, null);
});
