const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldBootstrapEmptyDatabase } = require('../src/services/bootstrap');

test('bootstrap runs only when explicitly enabled and the database has no tables', () => {
  assert.equal(shouldBootstrapEmptyDatabase({ flag: 'true', existingTableCount: 0 }), true);
  assert.equal(shouldBootstrapEmptyDatabase({ flag: 'TRUE', existingTableCount: 0 }), true);
});

test('bootstrap never runs on an existing schema or without the flag', () => {
  assert.equal(shouldBootstrapEmptyDatabase({ flag: 'true', existingTableCount: 1 }), false);
  assert.equal(shouldBootstrapEmptyDatabase({ flag: undefined, existingTableCount: 0 }), false);
  assert.equal(shouldBootstrapEmptyDatabase({ flag: 'false', existingTableCount: 0 }), false);
});
