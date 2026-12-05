const test = require('node:test');
const assert = require('node:assert/strict');
const { demoteRecentlyExposed, promoteUnseen, REPEAT_WINDOW_MS } = require('../src/services/exposure');

const NOW = 1_000_000_000_000;

test('demotes posts shown inside the repeat window and keeps everything', () => {
  const exposed = new Map([['b', NOW - 1000], ['d', NOW - REPEAT_WINDOW_MS - 1]]);
  const out = demoteRecentlyExposed(['a', 'b', 'c', 'd'], exposed, NOW);
  assert.deepEqual(out, ['a', 'c', 'd', 'b']);
  assert.equal(out.length, 4);
});

test('a page of only repeats is still returned in full', () => {
  const exposed = new Map([['a', NOW - 10], ['b', NOW - 10]]);
  assert.deepEqual(demoteRecentlyExposed(['a', 'b'], exposed, NOW), ['a', 'b']);
});

test('promotes unseen posts without duplicating any id', () => {
  const ranked = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  const seen = new Set(['1', '2', '3', '4', '5', '6']);
  const out = promoteUnseen(ranked, seen, 5);
  assert.equal(new Set(out).size, ranked.length);
  assert.equal(out.length, ranked.length);
  assert.ok(out.includes('7') && out.includes('8'));
});

test('with everything seen the order is unchanged', () => {
  const ranked = ['a', 'b', 'c'];
  assert.deepEqual(promoteUnseen(ranked, new Set(ranked), 2), ranked);
});
