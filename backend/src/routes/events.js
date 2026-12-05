const router = require('express').Router();
const https = require('https');
const { requireAuth } = require('../middleware/auth');

const CITY_MAP = Object.freeze({
  Abuja: 'Abuja', Lagos: 'Lagos', 'Port Harcourt': 'Port Harcourt',
  Kano: 'Kano', Ibadan: 'Ibadan', Enugu: 'Enugu', Jos: 'Jos', 'Benin City': 'Benin City',
});
const responseCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 64;
const MAX_PROVIDER_RESPONSE_BYTES = 2 * 1024 * 1024;
const GENRES = Object.freeze({
  Afrobeats: 'Afrobeats', 'Hip-Hop': 'Hip-Hop', 'R&B': 'R&B', Pop: 'Pop',
  Rock: 'Rock', Jazz: 'Jazz', Gospel: 'Gospel', Electronic: 'Electronic', 'World Music': 'World',
});

function cacheResponse(key, payload) {
  const now = Date.now();
  for (const [entryKey, entry] of responseCache) {
    if (entry.expiresAt <= now) responseCache.delete(entryKey);
  }
  if (responseCache.has(key)) responseCache.delete(key);
  while (responseCache.size >= CACHE_MAX_ENTRIES) {
    responseCache.delete(responseCache.keys().next().value);
  }
  responseCache.set(key, { payload, expiresAt: now + CACHE_TTL_MS });
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      let body = '';
      let bytes = 0;
      response.setEncoding('utf8');
      response.on('data', (chunk) => {
        bytes += Buffer.byteLength(chunk, 'utf8');
        if (bytes > MAX_PROVIDER_RESPONSE_BYTES) {
          request.destroy(new Error('Events provider response exceeded the size limit'));
          return;
        }
        body += chunk;
      });
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(new Error('Events provider returned ' + response.statusCode));
          return;
        }
        try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
      });
    });
    request.setTimeout(10000, () => request.destroy(new Error('Events provider timed out')));
    request.on('error', reject);
  });
}

router.get('/concerts', requireAuth, async (req, res) => {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return res.status(503).json({ error: 'Concert listings provider is not configured yet.' });

  const requestedCity = String(req.query.city || 'Abuja');
  if (!Object.prototype.hasOwnProperty.call(CITY_MAP, requestedCity)) {
    return res.status(400).json({ error: 'Unsupported event city.' });
  }
  const city = CITY_MAP[requestedCity];
  const genre = String(req.query.genre || 'All genres');
  if (genre !== 'All genres' && !Object.prototype.hasOwnProperty.call(GENRES, genre)) {
    return res.status(400).json({ error: 'Unsupported music genre.' });
  }
  const period = String(req.query.period || 'upcoming');
  if (!['upcoming', 'new'].includes(period)) {
    return res.status(400).json({ error: 'Unsupported event period.' });
  }

  const cacheKey = [requestedCity, genre, period].join(':');
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    responseCache.delete(cacheKey);
    responseCache.set(cacheKey, cached);
    return res.json(cached.payload);
  }
  if (cached) responseCache.delete(cacheKey);

  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86400000);
  const params = new URLSearchParams({
    apikey: key,
    city,
    countryCode: 'NG',
    classificationName: 'music',
    sort: 'date,asc',
    size: '100',
    startDateTime: now.toISOString().slice(0, 19) + 'Z',
  });
  if (period === 'new') params.set('endDateTime', weekAhead.toISOString().slice(0, 19) + 'Z');
  if (genre !== 'All genres') params.set('keyword', GENRES[genre]);

  try {
    const data = await getJson('https://app.ticketmaster.com/discovery/v2/events.json?' + params);
    const events = (data._embedded?.events || []).map((event) => {
      const venue = event._embedded?.venues?.[0];
      const start = event.dates?.start;
      return {
        id: event.id,
        name: event.name,
        artist: event._embedded?.attractions?.map((attraction) => attraction.name).join(', ') || event.name,
        city: venue?.city?.name || city,
        venue: venue?.name || null,
        date: start?.dateTime || start?.date || null,
        genre: event.classifications?.[0]?.genre?.name || null,
        status: event.dates?.status?.code || 'confirmed',
        image: event.images?.find((image) => image.ratio === '16_9' && image.width > 600)?.url || event.images?.[0]?.url || null,
        ticketUrl: event.url || null,
        sourceUrl: event.url || null,
      };
    }).filter((event) => {
      if (!event.date) return true;
      const date = new Date(event.date);
      return !Number.isNaN(date.getTime()) && date >= now && (period !== 'new' || date <= weekAhead);
    });

    const payload = { events, updatedAt: now.toISOString(), provider: 'Ticketmaster Discovery API' };
    cacheResponse(cacheKey, payload);
    return res.json(payload);
  } catch (error) {
    return res.status(502).json({ error: 'Concert listings are temporarily unavailable.' });
  }
});

module.exports = router;
