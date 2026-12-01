import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { playChime } from '../lib/notify.js';
import Icon from './Icon.jsx';

// Bottom bar, in this order: Search (Explore), Chat (Instagram direct icon), Upload (+), Stories, iTribe. Swipe between these pages follows the same order (see lib/tabSwipe.js).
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
  const darkTabbar = ['/', '/following', '/live'].includes(pathname);
  const className = darkTabbar ? 'bottomnav bottomnav-dark' : 'bottomnav';
  return (
    <nav className={className} aria-label="Main navigation">
      <NavLink to="/search" replace aria-label="Search"><Icon name="search" /></NavLink>
      <NavLink to="/chat" replace aria-label={unread ? `Chat, ${unread} unread` : 'Chat'}>
        <Icon name="send" />
        {unread > 0 && <span className="tab-badge">{unread > 99 ? '99+' : unread}</span>}
      </NavLink>
      <NavLink to="/upload" replace aria-label="Create post"><Icon name="plus" size={28} /></NavLink>
      <NavLink to="/stories" replace aria-label="Stories"><Icon name="users" /></NavLink>
      <NavLink to="/" end replace aria-label="iTribe" className={itribeSection ? "active" : undefined}><Icon name="play" /></NavLink>
    </nav>
  );
}
