import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { playChime } from '../lib/notify.js';
import Icon from './Icon.jsx';
import './BottomNav.css';

// Bottom bar, in this order: Home (iTribe), Chat, Post (+), Stories, Search. Swipe between these pages follows the same order (see lib/tabSwipe.js).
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

  // iTribe, Following and LIVE are one section and share the Home tab state.
  const itribeSection = ['/', '/following', '/live'].includes(pathname);
  // Black bar on Home and Post; white bar on Chat, Stories and Search.
  const darkTabbar = itribeSection || pathname === '/upload';
  const className = `bottomnav bn-tabs ${darkTabbar ? 'bn-dark bottomnav-dark' : 'bn-light'}`;
  return (
    <nav className={className} aria-label="Main navigation">
      <NavLink to="/" end replace aria-label="Home" className={itribeSection ? 'active' : undefined}><Icon name="home" className="bn-home-icon" /></NavLink>
      <NavLink to="/chat" replace aria-label={unread ? `Chat, ${unread} unread` : 'Chat'}>
        <Icon name="message-circle" />
        {unread > 0 && <span className="tab-badge">{unread > 99 ? '99+' : unread}</span>}
      </NavLink>
      <NavLink to="/upload" replace aria-label="Create post" className="bn-post"><Icon name="plus" size={34} strokeWidth={2.4} style={{ color: "#fff", stroke: "#fff", fill: "none" }} /></NavLink>
      <NavLink to="/stories" replace aria-label="Stories"><Icon name="circle-play" /></NavLink>
      <NavLink to="/search" replace aria-label="Search"><Icon name="search" /></NavLink>
    </nav>
  );
}
