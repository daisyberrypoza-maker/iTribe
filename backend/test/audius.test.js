// Audius mapping against a real trending sample, plus deterministic discovery-node mocks.
const test = require('node:test');
const assert = require('node:assert/strict');
const audius = require('../src/services/audius');

const SAMPLE = [
  { id: 'V66vyPP', title: 'Xsetra - Fragments', genre: 'Drum & Bass', duration: 212, license: null,
    is_downloadable: false, is_streamable: true, access: { stream: true, download: true },
    user: { id: 'M33MVx', name: 'Xsetra', handle: 'Xsetra' },
    artwork: { '150x150': 'a150', '480x480': 'a480' } },
  { id: '6kPrmyl', title: 'Overkill', genre: 'Techno', duration: 291, license: null,
    is_downloadable: true, is_streamable: true, access: { stream: true, download: false },
    user: { id: 'QNmw6yw', name: 'Rubberband$', handle: 'rubberbands' },
    artwork: { '150x150': 'b150' } },
  { id: 'myP1vZv', title: 'OBSESSION - THORNHILL (MORTALA. REMIX)', genre: 'Dubstep', duration: 168, license: null,
    is_downloadable: false, is_streamable: true, access: { stream: true, download: true },
    user: { id: 'vYEXGpY', name: 'Mortala.', handle: 'Mortala.' }, artwork: null },
];

test('maps Audius tracks to app shape', () => {
  const [a, b, c] = SAMPLE.map(audius.toTrack);
  assert.equal(a.id, 'V66vyPP');
  assert.equal(a.artist, 'Xsetra');
  assert.equal(a.duration, 212);
  assert.equal(a.artwork, 'a480');
  assert.equal(a.streamable, true);
  assert.equal(b.artwork, 'b150');
  assert.equal(c.artwork, null);
  assert.equal(c.title, 'OBSESSION - THORNHILL (MORTALA. REMIX)');
});

test('only downloadable and licensed tracks can be mixed', () => {
  for (const raw of SAMPLE) assert.equal(audius.toTrack(raw).canMix, false);
  const licensed = audius.toTrack({ ...SAMPLE[1], license: 'CC-BY' });
  assert.equal(licensed.canMix, false, 'access.download false blocks mixing');
  const ok = audius.toTrack({ ...SAMPLE[0], license: 'CC-BY', is_downloadable: true });
  assert.equal(ok.canMix, true);
});

test('trending and search return paged playable tracks and send app_name', async () => {
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    const unstreamable = { ...SAMPLE[0], id: 'nope', is_streamable: false, access: { stream: false, download: false } };
    return { ok: true, json: async () => ({ data: [...SAMPLE, unstreamable] }) };
  };
  try {
    const trending = await audius.trending(3);
    assert.equal(trending.items.length, 3);
    assert.equal(trending.nextOffset, 4);
    assert.equal(trending.hasMore, false);
    assert.ok(calls[0].startsWith(audius.API_NODES[0] + '/tracks/trending?'));
    assert.ok(calls[0].includes('app_name=RimSocial'));
    assert.ok(calls[0].includes('limit=50'));
    const found = await audius.search('overkill', 5);
    assert.equal(found.items.length, 3);
    assert.ok(calls[1].includes('/tracks/search?'));
    assert.ok(calls[1].includes('query=overkill'));
    assert.ok(calls[1].includes('app_name=RimSocial'));
  } finally {
    global.fetch = realFetch;
  }
});

test('Audius pagination resumes after the last returned playable track', async () => {
  const realFetch = global.fetch;
  const tracks = Array.from({ length: 50 }, (_, index) => ({
    id: 'track-' + index,
    title: 'Track ' + index,
    is_streamable: index < 40,
    access: { stream: index < 40 },
    user: { name: 'Artist' },
  }));
  const offsets = [];
  global.fetch = async (url) => {
    const parsed = new URL(String(url));
    const offset = Number(parsed.searchParams.get('offset') || 0);
    offsets.push(offset);
    return { ok: true, json: async () => ({ data: tracks.slice(offset, offset + 50) }) };
  };
  try {
    const first = await audius.trending(30, 0);
    assert.equal(first.items.length, 30);
    assert.equal(first.nextOffset, 30);
    assert.equal(first.hasMore, true);
    const second = await audius.trending(30, first.nextOffset);
    assert.equal(second.items.length, 10);
    assert.equal(second.items[0].id, 'track-30');
    assert.equal(second.items[9].id, 'track-39');
    assert.equal(second.nextOffset, 50);
    assert.equal(second.hasMore, false);
    assert.deepEqual(offsets, [0, 30]);
  } finally {
    global.fetch = realFetch;
  }
});

test('streamLinks returns redirected CDN URLs from healthy discovery nodes', async () => {
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    const nodeIndex = audius.API_NODES.findIndex((node) => String(url).startsWith(node));
    return {
      ok: nodeIndex !== 1,
      url: nodeIndex !== 1 ? 'https://cdn.example/audio-' + nodeIndex + '?signature=fresh' : String(url),
      body: { cancel: async () => {} },
    };
  };
  try {
    const urls = await audius.streamLinks('V66vyPP');
    assert.deepEqual(urls, [
      'https://cdn.example/audio-0?signature=fresh',
      'https://cdn.example/audio-2?signature=fresh',
    ]);
    assert.equal(calls.length, audius.API_NODES.length);
    assert.ok(calls.every(({ options }) => options.headers.Range === 'bytes=0-0'));
    assert.ok(calls.every(({ url }) => url.includes('/tracks/V66vyPP/stream?app_name=RimSocial')));
  } finally {
    global.fetch = realFetch;
  }
});

test('streamLink resolves a fresh signed URL for each playback request', async () => {
  const realFetch = global.fetch;
  let requestNumber = 0;
  global.fetch = async (url) => {
    const nodeIndex = audius.API_NODES.findIndex((node) => String(url).startsWith(node));
    requestNumber += 1;
    return {
      ok: nodeIndex === 0,
      url: nodeIndex === 0 ? 'https://cdn.example/track?signature=' + requestNumber : String(url),
      body: { cancel: async () => {} },
    };
  };
  try {
    const first = await audius.streamLink('V66vyPP');
    const second = await audius.streamLink('V66vyPP');
    assert.equal(first, 'https://cdn.example/track?signature=1');
    assert.equal(second, 'https://cdn.example/track?signature=4');
    assert.notEqual(first, second);
  } finally {
    global.fetch = realFetch;
  }
});
