const test = require('node:test');
const assert = require('node:assert/strict');

const redis = require('../src/redis');
const store = require('../src/services/exposure-store');

const original = {};
for (const name of ['zrange', 'pipeline']) original[name] = redis[name];
const oldFlag = process.env.FEED_EXPOSURE_LEDGER;

test.after(() => {
  for (const [name, value] of Object.entries(original)) redis[name] = value;
  if (oldFlag === undefined) delete process.env.FEED_EXPOSURE_LEDGER;
  else process.env.FEED_EXPOSURE_LEDGER = oldFlag;
});

test('flag off leaves ranked order unchanged and makes no Redis calls', async () => {
  delete process.env.FEED_EXPOSURE_LEDGER;
  let calls = 0;
  redis.zrange = () => { calls += 1; throw new Error('must not be called'); };
  redis.pipeline = () => { calls += 1; throw new Error('must not be called'); };
  const ranked = ['a', 'b', 'c'];
  assert.equal(await store.applyLedger('discover', 'u1', ranked), ranked);
  store.recordExposures('discover', 'u1', ['a']);
  assert.equal(calls, 0);
});

test('read failure returns the original ranked ids', async () => {
  process.env.FEED_EXPOSURE_LEDGER = 'true';
  redis.zrange = async () => { throw new Error('redis unavailable'); };
  const ranked = ['a', 'b'];
  assert.equal(await store.applyLedger('discover', 'u1', ranked), ranked);
});

test('keys are versioned and isolated by normalized surface', () => {
  assert.equal(store.keyFor(' Discover ', 'u1'), 'feed:exposure:v1:discover:u1');
  assert.notEqual(store.keyFor('discover', 'u1'), store.keyFor('explore', 'u1'));
  assert.throws(() => store.keyFor('unknown', 'u1'), /Unsupported/);
});

test('synchronous pipeline failures never escape', () => {
  process.env.FEED_EXPOSURE_LEDGER = 'true';
  redis.pipeline = () => { throw new Error('pipeline creation failed'); };
  assert.doesNotThrow(() => store.recordExposures('discover', 'u1', ['a']));
});

test('synchronous command failures never escape', () => {
  process.env.FEED_EXPOSURE_LEDGER = 'true';
  redis.pipeline = () => ({
    zadd() { throw new Error('zadd failed'); },
  });
  assert.doesNotThrow(() => store.recordExposures('discover', 'u1', ['a']));
});

test('rejected pipeline execution never escapes', async () => {
  process.env.FEED_EXPOSURE_LEDGER = 'true';
  redis.pipeline = () => ({
    zadd() { return this; },
    zremrangebyrank() { return this; },
    expire() { return this; },
    exec() { return Promise.reject(new Error('exec failed')); },
  });
  assert.doesNotThrow(() => store.recordExposures('discover', 'u1', ['a']));
  await new Promise((resolve) => setImmediate(resolve));
});

test('records only the hydrated page ids supplied by the feed', () => {
  process.env.FEED_EXPOSURE_LEDGER = 'true';
  let commands;
  redis.pipeline = () => {
    commands = [];
    const pipe = {};
    for (const name of ['zadd', 'zremrangebyrank', 'expire']) {
      pipe[name] = (...args) => { commands.push([name, ...args]); return pipe; };
    }
    pipe.exec = () => Promise.resolve([]);
    return pipe;
  };
  store.recordExposures('explore', 'u2', ['returned-1', 'returned-2'], 123);
  const zadd = commands.find((command) => command[0] === 'zadd');
  assert.deepEqual(zadd, ['zadd', 'feed:exposure:v1:explore:u2', 123, 'returned-1', 123, 'returned-2']);
});
