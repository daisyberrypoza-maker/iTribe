// Pure rules for adding and removing group members (routes/messages.js). Kept free of I/O so they can be tested.
const MAX_GROUP_MEMBERS = 200;

// Works out which requested people can be added. Existing members are skipped, not errors.
function planMemberAdds({ requestedIds = [], existingIds = [], blockedIds = new Set() }) {
  const requested = [...new Set(requestedIds.map(String))];
  if (!requested.length) return { error: [400, 'Choose at least one person to add'] };
  const existing = new Set(existingIds.map(String));
  const toAdd = requested.filter((id) => !existing.has(id));
  if (existing.size + toAdd.length > MAX_GROUP_MEMBERS) return { error: [400, `A group can have at most ${MAX_GROUP_MEMBERS} members`] };
  if (toAdd.some((id) => blockedIds.has(id))) return { error: [403, 'Remove blocked accounts before adding them to this group'] };
  return { toAdd };
}

// Only the creator can remove someone else, and the creator cannot remove themselves (they use leave).
function canRemoveMember({ creatorId, actorId, targetId }) {
  if (String(creatorId) !== String(actorId)) return { ok: false, status: 403, message: 'Only the group creator can remove members' };
  if (String(targetId) === String(actorId)) return { ok: false, status: 400, message: 'Use leave group to remove yourself' };
  return { ok: true };
}

module.exports = { MAX_GROUP_MEMBERS, planMemberAdds, canRemoveMember };
