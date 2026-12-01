const test = require('node:test');
const assert = require('node:assert/strict');

// The flag is off by default: the ledger must not change the ranked order or touch Redis.
test('with the flag off the ranked order is returned unchanged', async () => {
  delete process.env.FEED_EXPOSURE_LEDGER;
  const store = require('../src/services/exposure-store');
  const ranked = ['a', 'b', 'c'];
  const out = await store.applyLedger('feed:discover', 'u1', ranked);
  assert.equal(out, ranked);
  assert.doesNotThrow(() => store.recordExposures('feed:discover', 'u1', ['a']));
  assert.equal(store.enabled(), false);
});
