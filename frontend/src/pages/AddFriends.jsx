import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';
import InviteSheet from '../components/InviteSheet.jsx';
import { useAppStore } from '../store.js';
import { toast, logError } from '../toast.js';
import { openAppShare } from '../lib/appShare.js';
import './AddFriends.css';

const GOAL = 20;

function InstaGlyph() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".8" fill="#fff" /></svg>;
}

function TikTokGlyph() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M16.6 2.5h-3.1v13.1a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.7a6 6 0 1 0 5.1 5.9V8.9a7.3 7.3 0 0 0 4.2 1.3V7.1a4.2 4.2 0 0 1-4.2-4.6z" /></svg>;
}

function GhostGlyph() {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="#000" aria-hidden="true"><path d="M12 2.5c-3.3 0-5.6 2.6-5.6 5.9v2.2c0 .6-.3 1-.9 1.3-.4.2-.9.4-1 .8-.1.5.3.9 1.1 1.2.6.2.8.7.6 1.2-.4.9-.6 1.5-.6 1.5h13.2s-.2-.6-.6-1.5c-.2-.5 0-1 .6-1.2.8-.3 1.2-.7 1.1-1.2-.1-.4-.6-.6-1-.8-.6-.3-.9-.7-.9-1.3V8.4C17.6 5.1 15.3 2.5 12 2.5z" /></svg>;
}

// "Add your friends": search, find friends from other apps (invite link), suggestions with Add, and Continue.
export default function AddFriends() {
  const navigate = useNavigate();
  const me = useAppStore((s) => s.user);
  const [query, setQuery] = useState('');
  const [suggested, setSuggested] = useState([]);
  const [results, setResults] = useState([]);
  const [added, setAdded] = useState(() => new Set());
  const [busy, setBusy] = useState({});
  const [inviteOpen, setInviteOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    api('/v1/users/suggestions').then((d) => { if (alive) setSuggested(d.suggested || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) { setResults([]); return undefined; }
    let alive = true;
    const timer = setTimeout(() => {
      api(`/v1/search?q=${encodeURIComponent(q)}&type=people`)
        .then((d) => { if (alive) setResults(d.people || []); })
        .catch(() => { if (alive) setResults([]); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [query]);

  async function add(person) {
    if (!person?.id || added.has(person.id) || busy[person.id]) return;
    setBusy((b) => ({ ...b, [person.id]: true }));
    try {
      await api(`/v1/users/${person.id}/follow`, { method: 'POST' });
      setAdded((set) => new Set(set).add(person.id));
    } catch (error) {
      logError(error);
      toast(`Could not add ${person.displayName || person.username}`);
    } finally {
      setBusy((b) => ({ ...b, [person.id]: false }));
    }
  }

  // Opens the chosen app's share screen with the invite link; falls back to the invite sheet.
  async function shareTo(key) {
    if (!me?.username) { setInviteOpen(true); return; }
    const link = `${window.location.origin}/invite/${encodeURIComponent(me.username)}`;
    await openAppShare(key, link, {
      onFallback: () => setInviteOpen(true),
      onCopied: (label) => toast(`Invite link copied. Paste it in ${label}.`),
    });
  }

  const shown = query.trim() ? results : suggested;

  return (
    <main className="af-page">
      <header className="af-head">
        <h1>Add your friends</h1>
        <p>{added.size} out of {GOAL} friends added</p>
      </header>

      <label className="af-search">
        <Icon name="search" size={20} />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Add a new friend" aria-label="Add a new friend" />
      </label>

      <section className="af-section">
        <h2>Find friends from other apps</h2>
        <div className="af-apps">
          <button type="button" className="af-app" onClick={() => shareTo('instagram')} aria-label="Invite from Instagram">
            <span className="af-app-icon af-insta"><InstaGlyph /></span><span>Insta</span>
          </button>
          <button type="button" className="af-app" onClick={() => shareTo('snapchat')} aria-label="Invite from Snapchat">
            <span className="af-app-icon af-snap"><GhostGlyph /></span><span>Snap</span>
          </button>
          <button type="button" className="af-app" onClick={() => shareTo('facebook')} aria-label="Invite from Facebook">
            <span className="af-app-icon af-fb"><span className="af-fb-f">f</span></span><span>Facebook</span>
          </button>
          <button type="button" className="af-app" onClick={() => shareTo('tiktok')} aria-label="Invite from TikTok">
            <span className="af-app-icon af-tt"><TikTokGlyph /></span><span>TikTok</span>
          </button>
          <button type="button" className="af-app" onClick={() => setInviteOpen(true)} aria-label="Invite on WhatsApp">
            <span className="af-app-icon af-wa"><Icon name="message-circle" size={26} /></span><span>WhatsApp</span>
          </button>
          <button type="button" className="af-app" onClick={() => setInviteOpen(true)} aria-label="Invite from contacts">
            <span className="af-app-icon af-other"><Icon name="at-sign" size={26} /></span><span>Contacts</span>
          </button>
          <button type="button" className="af-app" onClick={() => setInviteOpen(true)} aria-label="Other ways to invite">
            <span className="af-app-icon af-other"><Icon name="share" size={26} /></span><span>Others</span>
          </button>
        </div>
      </section>

      <section className="af-section">
        <h2>{query.trim() ? 'Results' : 'Suggestions'}</h2>
        {shown.length === 0 && <p className="af-empty">{query.trim() ? 'No people found.' : 'No suggestions right now. Search for a friend above.'}</p>}
        <ul className="af-list">
          {shown.map((person) => {
            const done = added.has(person.id);
            return (
              <li key={person.id} className="af-row">
                <Avatar user={person} size={56} />
                <div className="af-meta">
                  <strong>{person.displayName || person.username}</strong>
                  {person.username && <span>@{person.username}</span>}
                </div>
                <button type="button" className={done ? 'af-add af-added' : 'af-add'} onClick={() => add(person)} disabled={done || busy[person.id]} aria-label={done ? 'Added' : `Add ${person.displayName || person.username}`}>
                  {done ? 'Added' : busy[person.id] ? '…' : '+ Add'}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="af-continue-wrap">
        <button type="button" className="af-continue" onClick={() => navigate('/', { replace: true })}>Continue <Icon name="arrow-right" size={20} /></button>
      </div>

      {inviteOpen && me?.username && <InviteSheet username={me.username} onClose={() => setInviteOpen(false)} />}
    </main>
  );
}
