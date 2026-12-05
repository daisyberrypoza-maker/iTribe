import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';
import { toast } from '../toast.js';
import { useAppStore } from '../store.js';
import './GroupInfoSheet.css';

// Group info: photo, name, members and leave. Any member can change the photo and name.
export default function GroupInfoSheet({ groupId, group, meId, onClose, onChanged, onLeave }) {
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(group?.name || '');
  const [busy, setBusy] = useState(false);
  const members = group?.members || [];
  const me = useAppStore((st) => st.user);
  const isCreator = String(group?.createdById) === String(meId);
  const [adding, setAdding] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [addRecents, setAddRecents] = useState([]);
  const [addPeople, setAddPeople] = useState([]);
  const [addSelected, setAddSelected] = useState([]);
  const [addBusy, setAddBusy] = useState(false);

  // Candidates: people I follow or follow me (or search results), minus current members
  useEffect(() => {
    if (!adding) return undefined;
    const memberIds = new Set(members.map((m) => String(m.id)));
    const keep = (rows) => rows.filter((p) => String(p.id) !== String(meId) && !memberIds.has(String(p.id)));
    const q = addQuery.trim();
    if (!q) { setAddPeople(keep(addRecents)); return undefined; }
    let alive = true;
    const timer = setTimeout(() => {
      api(`/v1/search?q=${encodeURIComponent(q)}&type=people`)
        .then((data) => { if (alive) setAddPeople(keep(data.people || [])); })
        .catch(() => { if (alive) setAddPeople([]); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adding, addQuery, addRecents, group, meId]);

  async function openAdd() {
    setAddQuery('');
    setAddSelected([]);
    setAdding(true);
    if (!me?.username) return;
    const results = await Promise.allSettled([
      api(`/v1/users/${encodeURIComponent(me.username)}/following`),
      api(`/v1/users/${encodeURIComponent(me.username)}/followers`),
    ]);
    const byId = new Map();
    results.forEach((r) => { if (r.status === 'fulfilled') (r.value.items || []).forEach((p) => byId.set(String(p.id), p)); });
    setAddRecents([...byId.values()]);
  }

  function toggleAdd(person) {
    setAddSelected((current) => current.some((row) => row.id === person.id) ? current.filter((row) => row.id !== person.id) : [...current, person]);
  }

  async function addMembers() {
    if (!addSelected.length || addBusy) return;
    setAddBusy(true);
    try {
      const data = await api(`/v1/messages/groups/${groupId}/members`, { method: 'POST', body: { memberIds: addSelected.map((p) => p.id) } });
      onChanged({ members: [...members, ...(data.added || [])] });
      setAdding(false);
    } catch (e) { toast(e.message || 'Could not add people'); }
    finally { setAddBusy(false); }
  }

  // Only the creator can remove someone else (the server enforces this too)
  async function removeMember(person) {
    if (!window.confirm(`Remove ${person.displayName || person.username || 'this member'} from the group?`)) return;
    try {
      await api(`/v1/messages/groups/${groupId}/members/${person.id}`, { method: 'DELETE' });
      onChanged({ members: members.filter((m) => String(m.id) !== String(person.id)) });
    } catch (e) { toast(e.message || 'Could not remove member'); }
  }

  async function saveName() {
    const next = name.trim();
    if (!next || busy) return;
    setBusy(true);
    try {
      const data = await api(`/v1/messages/groups/${groupId}`, { method: 'PATCH', body: { name: next } });
      onChanged({ name: data.group.name });
      setEditing(false);
    } catch (e) { toast(e.message || 'Could not rename the group'); }
    finally { setBusy(false); }
  }

  async function changePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const form = new FormData();
    form.append('media', file);
    setBusy(true);
    try {
      const data = await api(`/v1/messages/groups/${groupId}/avatar`, { method: 'POST', body: form });
      onChanged({ avatarUrl: data.group.avatarUrl });
    } catch (e) { toast(e.message || 'Could not change the photo'); }
    finally { setBusy(false); }
  }

  return (
    <div className="gi-backdrop" role="dialog" aria-modal="true" aria-label="Group info">
      <div className="gi-top">
        <button type="button" className="gi-close" onClick={onClose} aria-label="Close">
          <Icon name="x" size={24} strokeWidth={2.2} />
        </button>
        <strong>Group info</strong>
        <span className="gi-spacer" aria-hidden="true" />
      </div>

      <div className="gi-body">
        <div className="gi-hero">
          <button type="button" className="gi-photo" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Change group photo">
            {group?.avatarUrl ? <img src={group.avatarUrl} alt="" /> : <Icon name="users" size={40} strokeWidth={1.8} />}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={changePhoto} />
          <button type="button" className="gi-link" onClick={() => fileRef.current?.click()} disabled={busy}>Change photo</button>
        </div>

        <div className="gi-name-block">
          {editing ? (
            <form className="gi-name-edit" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Group name" autoFocus />
              <button type="submit" className="gi-save" disabled={!name.trim() || busy}>Save</button>
              <button type="button" className="gi-cancel" onClick={() => { setEditing(false); setName(group?.name || ''); }}>Cancel</button>
            </form>
          ) : (
            <button type="button" className="gi-name" onClick={() => { setName(group?.name || ''); setEditing(true); }}>
              <strong>{group?.name || 'Group chat'}</strong>
              <small>Tap to change the name</small>
            </button>
          )}
        </div>

        <div className="gi-section-row">
          <h3 className="gi-section">{members.length} {members.length === 1 ? 'member' : 'members'}</h3>
          {!adding && <button type="button" className="gi-add-btn" onClick={openAdd}>Add people</button>}
        </div>

        {adding && (
          <div className="gi-add-panel">
            <div className="gi-add-top">
              <button type="button" className="gi-cancel" onClick={() => setAdding(false)}>Cancel</button>
              <button type="button" className="gi-save" onClick={addMembers} disabled={!addSelected.length || addBusy}>
                {addBusy ? 'Adding…' : `Add${addSelected.length ? ` (${addSelected.length})` : ''}`}
              </button>
            </div>
            <input className="gi-add-search" value={addQuery} onChange={(e) => setAddQuery(e.target.value)} placeholder="Search people" aria-label="Search people to add" />
            <ul className="gi-members">
              {addPeople.map((person) => {
                const on = addSelected.some((row) => row.id === person.id);
                return (
                  <li key={person.id}>
                    <button type="button" className="gi-member" role="checkbox" aria-checked={on} onClick={() => toggleAdd(person)}>
                      <Avatar user={person} size={40} />
                      <span className="gi-member-text">
                        <strong>{person.displayName || person.username}</strong>
                        {person.username && <small>{person.username}</small>}
                      </span>
                      <em className={on ? 'gi-check gi-check-on' : 'gi-check'}>{on ? '✓' : ''}</em>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!addPeople.length && <p className="gi-add-empty">{addQuery.trim() ? 'No matching people' : 'Follow people to add them here'}</p>}
          </div>
        )}

        <ul className="gi-members">
          {members.map((person) => {
            const isMe = String(person.id) === String(meId);
            const isOwner = String(person.id) === String(group?.createdById);
            return (
              <li key={person.id}>
                <button type="button" className="gi-member" onClick={() => person.username && navigate(`/u/${person.username}`)}>
                  <Avatar user={person} size={44} />
                  <span className="gi-member-text">
                    <strong>{isMe ? 'You' : (person.displayName || person.username)}</strong>
                    {person.username && <small>{person.username}</small>}
                  </span>
                  {isOwner && <em className="gi-owner">Admin</em>}
                </button>
                {isCreator && !isMe && (
                  <button type="button" className="gi-remove" onClick={() => removeMember(person)} aria-label={`Remove ${person.displayName || person.username || 'member'}`}>Remove</button>
                )}
              </li>
            );
          })}
        </ul>

        <button type="button" className="gi-leave" onClick={onLeave}>Leave group</button>
      </div>
    </div>
  );
}
