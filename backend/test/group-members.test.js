const test = require('node:test');
const assert = require('node:assert/strict');
const { planMemberAdds, canRemoveMember, MAX_GROUP_MEMBERS } = require('../src/services/groupMembers');

test('adds only people who are not already members', () => {
  const plan = planMemberAdds({ requestedIds: ['a', 'b', 'a'], existingIds: ['b'] });
  assert.deepEqual(plan.toAdd, ['a']);
});

test('rejects an empty request and blocked accounts', () => {
  assert.equal(planMemberAdds({ requestedIds: [] }).error[0], 400);
  const blocked = planMemberAdds({ requestedIds: ['x'], blockedIds: new Set(['x']) });
  assert.equal(blocked.error[0], 403);
});

test('enforces the 200-member cap including existing members', () => {
  const existing = Array.from({ length: MAX_GROUP_MEMBERS }, (_, i) => `e${i}`);
  assert.equal(planMemberAdds({ requestedIds: ['new'], existingIds: existing }).error[0], 400);
  assert.deepEqual(planMemberAdds({ requestedIds: ['e1'], existingIds: existing }).toAdd, []);
});

test('only the creator removes others, and nobody removes the creator through this route', () => {
  assert.equal(canRemoveMember({ creatorId: 'c', actorId: 'c', targetId: 'm' }).ok, true);
  assert.equal(canRemoveMember({ creatorId: 'c', actorId: 'm', targetId: 'x' }).status, 403);
  assert.equal(canRemoveMember({ creatorId: 'c', actorId: 'c', targetId: 'c' }).status, 400);
});
