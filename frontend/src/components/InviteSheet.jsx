import { useState } from 'react';
import Icon from './Icon.jsx';
import { toast } from '../toast.js';
import { inviteMessage } from '../lib/invites.js';
import './InviteSheet.css';

// Invite friends: shareable link to /invite/:username, native share, WhatsApp, SMS, email,
// and invites from the phone's contacts where the browser supports the Contact Picker API.
export function inviteLinkFor(username) {
  return `${window.location.origin}/invite/${encodeURIComponent(username)}`;
}

export default function InviteSheet({ username, onClose }) {
  const link = inviteLinkFor(username);
  const message = inviteMessage(link);
  const [busy, setBusy] = useState(false);
  const canPickContacts = typeof navigator !== 'undefined' && Boolean(navigator.contacts?.select);

  async function copy() {
    try { await navigator.clipboard.writeText(link); toast('Invite link copied'); }
    catch { toast('Could not copy the link'); }
  }

  async function share() {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: 'Join me on iTribe', text: 'Join me on iTribe', url: link }); }
    catch { /* share cancelled */ }
  }

  async function inviteContacts() {
    if (!canPickContacts || busy) return;
    setBusy(true);
    try {
      const picked = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      const numbers = picked.flatMap((c) => c.tel || []).map((n) => String(n).replace(/[^\d+]/g, '')).filter(Boolean);
      if (!numbers.length) { toast('No phone numbers selected'); return; }
      window.location.href = `sms:${numbers.join(',')}?body=${encodeURIComponent(message)}`;
    } catch { /* picker cancelled or not allowed */ }
    finally { setBusy(false); }
  }

  return (
    <div className="inv-backdrop" role="presentation" onClick={onClose}>
      <section className="inv-sheet" role="dialog" aria-modal="true" aria-label="Invite friends" onClick={(e) => e.stopPropagation()}>
        <header className="inv-head">
          <h2>Invite friends</h2>
          <button type="button" className="inv-close" onClick={onClose} aria-label="Close"><Icon name="x" size={22} /></button>
        </header>
        <p className="inv-sub">Share your invite link so friends can join iTribe and follow you.</p>
        <div className="inv-link-row">
          <input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="inv-primary" onClick={copy}>Copy</button>
        </div>
        <div className="inv-actions">
          <button type="button" className="inv-action" onClick={share}><span className="inv-action-icon"><Icon name="share" size={22} /></span>Share</button>
          <a className="inv-action" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer"><span className="inv-action-icon"><Icon name="message-circle" size={22} /></span>WhatsApp</a>
          <a className="inv-action" href={`sms:?body=${encodeURIComponent(message)}`}><span className="inv-action-icon"><Icon name="message-circle" size={22} /></span>SMS</a>
          <a className="inv-action" href={`mailto:?subject=${encodeURIComponent('Join me on iTribe')}&body=${encodeURIComponent(message)}`}><span className="inv-action-icon"><Icon name="at-sign" size={22} /></span>Email</a>
        </div>
        {canPickContacts && <button type="button" className="inv-primary inv-wide" onClick={inviteContacts} disabled={busy}>Invite from contacts</button>}
      </section>
    </div>
  );
}
