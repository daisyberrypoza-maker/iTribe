const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const EventEmitter = require('node:events');
const https = require('node:https');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const router = require('../src/routes/events');

const app = express();
app.use('/v1/events', router);
app.use((error, req, res, next) => res.status(500).json({ error: 'Server error' }));
let server;
let baseUrl;
let originalGet;
let requestCount = 0;
const token = jwt.sign({ id: 'events-test-user', country: 'NG' }, config.jwtSecret);
const auth = { Authorization: 'Bearer ' + token };

function providerEvent(id, city, date) {
  return {
    id,
    name: 'Test Live Show ' + city,
    url: 'https://tickets.example.test/' + id,
    dates: { start: { dateTime: date }, status: { code: 'onsale' } },
    classifications: [{ genre: { name: 'Rock' } }],
    images: [{ ratio: '16_9', width: 800, url: 'https://images.example.test/' + id + '.jpg' }],
    _embedded: {
      venues: [{ name: 'Test Arena', city: { name: city } }],
      attractions: [{ name: 'Test Artist' }],
    },
  };
}

function mockProvider(handler) {
  https.get = (rawUrl, callback) => {
    requestCount += 1;
    const req = new EventEmitter();
    req.setTimeout = () => req;
    req.destroy = (error) => { if (error) queueMicrotask(() => req.emit('error', error)); };
    const res = new EventEmitter();
    res.setEncoding = () => {};
    queueMicrotask(() => {
      const result = handler(new URL(rawUrl));
      res.statusCode = result.status || 200;
      callback(res);
      if (result.body !== undefined) res.emit('data', JSON.stringify(result.body));
      res.emit('end');
    });
    return req;
  };
}

async function call(path, headers = auth) {
  const response = await fetch(baseUrl + path, { headers });
  return { status: response.status, data: await response.json() };
}

test.before(async () => {
  if (process.env.RUN_EVENTS_INTEGRATION !== 'true') return;
  assert.ok(config.jwtSecret.length >= 32, 'test JWT_SECRET must be configured');
  originalGet = https.get;
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
});

test.after(async () => {
  if (originalGet) https.get = originalGet;
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('concert endpoint requires authentication and provider configuration', {
  skip: process.env.RUN_EVENTS_INTEGRATION !== 'true',
}, async () => {
  delete process.env.TICKETMASTER_API_KEY;
  const unauthenticated = await call('/v1/events/concerts', {});
  assert.equal(unauthenticated.status, 401);
  const unconfigured = await call('/v1/events/concerts');
  assert.equal(unconfigured.status, 503);
  assert.match(unconfigured.data.error, /TICKETMASTER_API_KEY/);
});

test('concert endpoint validates filters and returns normalized Abuja listings', {
  skip: process.env.RUN_EVENTS_INTEGRATION !== 'true',
}, async () => {
  process.env.TICKETMASTER_API_KEY = 'ci-test-ticketmaster-key';
  const invalidArea = await call('/v1/events/concerts?city=Unknown');
  assert.equal(invalidArea.status, 400);
  const invalidGenre = await call('/v1/events/concerts?genre=Classical');
  assert.equal(invalidGenre.status, 400);
  const invalidPeriod = await call('/v1/events/concerts?period=all');
  assert.equal(invalidPeriod.status, 400);

  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  mockProvider((url) => {
    assert.equal(url.searchParams.get('apikey'), 'ci-test-ticketmaster-key');
    assert.equal(url.searchParams.get('city'), 'Abuja');
    assert.equal(url.searchParams.get('countryCode'), 'NG');
    assert.equal(url.searchParams.get('classificationName'), 'music');
    assert.equal(url.searchParams.get('keyword'), 'Rock');
    return { body: { _embedded: { events: [providerEvent('abuja-test-1', 'Abuja', tomorrow)] } } };
  });
  const result = await call('/v1/events/concerts?city=Abuja&genre=Rock&period=upcoming');
  assert.equal(result.status, 200);
  assert.equal(result.data.events.length, 1);
  assert.equal(result.data.events[0].artist, 'Test Artist');
  assert.equal(result.data.events[0].venue, 'Test Arena');
  assert.equal(result.data.events[0].ticketUrl, 'https://tickets.example.test/abuja-test-1');
  assert.equal(result.data.provider, 'Ticketmaster Discovery API');
  const beforeCache = requestCount;
  const cached = await call('/v1/events/concerts?city=Abuja&genre=Rock&period=upcoming');
  assert.equal(cached.status, 200);
  assert.equal(requestCount, beforeCache, 'repeated query uses the server cache');
});

test('nearby searches deduplicate events and report partial provider failures', {
  skip: process.env.RUN_EVENTS_INTEGRATION !== 'true',
}, async () => {
  process.env.TICKETMASTER_API_KEY = 'ci-test-ticketmaster-key';
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  mockProvider((url) => {
    const city = url.searchParams.get('city');
    if (city === 'Keffi') return { status: 503, body: { errors: ['temporary'] } };
    return { body: { _embedded: { events: [providerEvent('shared-event-' + city, city, tomorrow), providerEvent('shared-event-Abuja', city, tomorrow)] } } };
  });
  const result = await call('/v1/events/concerts?city=Nearby&genre=All%20genres&period=upcoming');
  assert.equal(result.status, 200);
  assert.equal(result.data.partial, true);
  assert.equal(result.data.events.filter((event) => event.id === 'shared-event-Abuja').length, 1);
  assert.equal(result.data.events.length, 6);
});

test('concert endpoint reports provider outage when every city request fails', {
  skip: process.env.RUN_EVENTS_INTEGRATION !== 'true',
}, async () => {
  process.env.TICKETMASTER_API_KEY = 'ci-test-ticketmaster-key';
  mockProvider(() => ({ status: 503, body: { errors: ['unavailable'] } }));
  const result = await call('/v1/events/concerts?city=Abuja&genre=All%20genres&period=next7days');
  assert.equal(result.status, 502);
  assert.match(result.data.error, /temporarily unavailable/);
});
