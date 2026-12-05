import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { playChime } from '../lib/notify.js';
import Icon from './Icon.jsx';
import './BottomNav.css';

// Five consistent outline icons: Home, Chat, Create, Stories, Search.
export default function BottomNav() {
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const lastCount = useRef(null);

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

  const itribeSection = ['/', '/following', '/live'].includes(pathname);
  return (
    <nav className={`bottomnav bn-tabs ${['/', '/upload'].includes(pathname) ? 'bn-dark' : 'bn-light'}`} aria-label="Main navigation">
      <NavLink to="/" end replace aria-label="Home" className={itribeSection ? 'active' : undefined}><Icon name="home" className="bn-home-icon" /></NavLink>
      <NavLink to="/chat" replace aria-label={unread ? `Chat, ${unread} unread` : 'Chat'}>
        <Icon name="message-circle" />
        {unread > 0 && <span className="tab-badge">{unread > 99 ? '99+' : unread}</span>}
      </NavLink>
      <NavLink to="/upload" replace aria-label="Create post" className="bn-post"><Icon name="plus" size={27} strokeWidth={2.4} /></NavLink>
      <NavLink to="/stories" replace aria-label="Stories"><Icon name="circle-play" /></NavLink>
      <NavLink to="/search" replace aria-label="Search"><Icon name="search" /></NavLink>
    </nav>
  );
}
