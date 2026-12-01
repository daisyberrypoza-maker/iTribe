import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { playChime } from '../lib/notify.js';
import Icon from './Icon.jsx';

// Reference-matched iTribe bar: Explore pin, Chat bubble, camera, friends, and play.
// No text labels. The active icon is filled. Profile opens from the Stories header avatar.
export default function BottomNav() {
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const lastCount = useRef(null);

  // Unread chat messages: badge on Chat, and a chime when the count goes up
  useEffect(() => {
    let alive = true;
    const load = () => api('/v1/messages/unread-count')
      .then((data) => {
        if (!alive) return;
        const count = data.count || 0;
        if (lastCount.current !== null && count > lastCount.current) playChime();
        lastCount.current = count;
        setUnread(count);
      })
      .catch(() => {});
    load();
    const timer = setInterval(load, 6000);
    const onChat = (e) => { if (e.detail && e.detail.kind) load(); };
    window.addEventListener('rs-chat', onChat);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('rs-chat', onChat); };
  }, []);

  // iTribe, Following and LIVE are one section and share the iTribe tab state.
  const itribeSection = ['/', '/following', '/live'].includes(pathname);
  // The iTribe app tab bar stays black across every tab and screen.
  const className = 'bottomnav bottomnav-dark';
  return (
    <nav className={className} aria-label="Main navigation">
      <NavLink to="/search" replace aria-label="Explore"><Icon name="map-pin" size={30} strokeWidth={2} /></NavLink>
      <NavLink to="/chat" replace aria-label={unread ? `Chat, ${unread} unread` : 'Chat'}>
        <Icon name="message-circle" size={30} strokeWidth={2} />
        {unread > 0 && <span className="tab-badge">{unread > 99 ? '99+' : unread}</span>}
      </NavLink>
      <NavLink to="/upload" replace aria-label="Create post"><Icon name="camera" size={30} strokeWidth={2} /></NavLink>
      <NavLink to="/stories" replace aria-label="Stories"><Icon name="users" size={30} strokeWidth={2} /></NavLink>
      <NavLink to="/" end replace aria-label="iTribe" className={itribeSection ? "active" : undefined}><Icon name="play" size={30} strokeWidth={2} /></NavLink>
    </nav>
  );
}
