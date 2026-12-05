// Invite messages and accept-through-sign-up. A visitor who opens /invite/:username and accepts
// is signed in, then follows the inviter automatically. The pending inviter is kept in localStorage
// (per browser) only until it is used.
const KEY = 'itribe_pending_invite';

export function inviteMessage(link) {
  return `I want to add you to my iTribe. Tap the link to accept: ${link}`;
}

export function savePendingInvite(username) {
  try { localStorage.setItem(KEY, username); } catch { /* storage blocked */ }
}

// Call after sign-in. Returns the inviter's user object if the follow was made, else null.
export async function acceptPendingInvite(api) {
  let username = null;
  try {
    username = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
  } catch { return null; }
  if (!username) return null;
  try {
    const user = await api(`/v1/users/${encodeURIComponent(username)}`);
    if (!user?.id) return null;
    await api(`/v1/users/${user.id}/follow`, { method: 'POST' });
    return user;
  } catch {
    return null;
  }
}
