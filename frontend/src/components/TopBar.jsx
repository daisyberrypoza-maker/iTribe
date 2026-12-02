import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';
import { api } from '../api.js';
import './ReelsReference.css';
import { useAppStore } from '../store.js';
import { goBack } from '../lib/goBack.js';

// Sliders with a heart on each track, as in the reference (22 dp, two tracks, hearts on the right).
function SlidersHeartsIcon() {
  const heart = 'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8h10M3 16h10" />
      <path d={heart} transform="translate(13.2 3.2) scale(0.4)" fill="none" />
      <path d={heart} transform="translate(13.2 11.2) scale(0.4)" fill="none" />
    </svg>
  );
}

export default function TopBar({ immersive, title }) {
  const location = useLocation();
  const navigate = useNavigate();
  const me = useAppStore((st) => st.user);
  const [friendAvatars, setFriendAvatars] = useState([]);
  useEffect(() => {
    if (!me?.username) { setFriendAvatars([]); return undefined; }
    let alive = true;
    api(`/v1/users/${encodeURIComponent(me.username)}/following`)
      .then((data) => {
        if (!alive) return;
        const people = Array.isArray(data) ? data : (data.items || data.users || data.following || []);
        setFriendAvatars(people.slice(0, 3));
      })
      .catch(() => { if (alive) setFriendAvatars([]); });
    return () => { alive = false; };
  }, [me?.username]);
  const nested = location.pathname.startsWith('/p/') || location.pathname.startsWith('/creator/live/') || location.pathname === '/creator' || location.pathname === '/upload' || location.pathname === '/friends' || (location.pathname.startsWith('/u/') && location.pathname !== '/u/me');

  const reelsHeader = immersive && !nested && location.pathname !== '/live';
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    if (!reelsHeader) return undefined;
    let timer;
    const onScroll = () => {
      setScrolling(true);
      clearTimeout(timer);
      timer = setTimeout(() => setScrolling(false), 200);
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll, { capture: true });
      setScrolling(false);
    };
  }, [reelsHeader]);

  if (location.pathname === '/live') {
    return <header className="topbar overlay live-top">
      <span className="live-top-spacer" aria-hidden="true" />
      <nav className="live-tabs" aria-label="LIVE sections"><NavLink to="/" end replace>iTribe<span className="live-tab-badge">LIVE</span></NavLink><NavLink to="/live" replace>LIVE</NavLink></nav>
      <button className="live-top-icon" onClick={() => navigate('/live?search=1')} aria-label="Search who is live">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      </button>
    </header>;
  }

  if (reelsHeader) {
    const avatars = friendAvatars.slice(0, 3);
    const placeholders = Math.max(0, 3 - avatars.length);
    return <header className={`topbar overlay tribe-reels-top${scrolling ? ' is-hidden' : ''}`}>
      <button type="button" className="tribe-reels-plus" onClick={() => navigate('/upload')} aria-label="Create post"><Icon name="plus" size={20} strokeWidth={2.8} color="#fff" /></button>
      <nav className="tribe-reels-tabs" aria-label="Feed sections">
        <NavLink to="/" end replace className={({ isActive }) => `tribe-reels-title${isActive ? ' active' : ''}`}>
          <span>Tribes</span><Icon name="chevron-down" size={10} strokeWidth={3} />
        </NavLink>
        <NavLink to="/following" replace className={({ isActive }) => `tribe-reels-friends${isActive ? ' active' : ''}`}>
          <span>Friends</span>
          <span className="tribe-avatar-stack" aria-hidden="true">
            {avatars.map((person) => <Avatar key={person.id || person.username} user={person} size={26} />)}
            {Array.from({ length: placeholders }, (_, i) => <span key={`ph-${i}`} className="tribe-avatar-ph" />)}
          </span>
        </NavLink>
      </nav>
      <button type="button" className="tribe-reels-filter" onClick={() => navigate('/algorithm')} aria-label="Your algorithm"><SlidersHeartsIcon /></button>
    </header>;
  }
  return <header className={`topbar ${immersive ? 'overlay' : ''}`}>
    {nested ? <><button className="topbar-back" onClick={() => { if (window.history.length > 1) goBack(navigate); else navigate('/'); }} aria-label="Go back"><Icon name="arrow-left" size={22} /></button><div className="topbar-title">{title || 'Back'}</div></> : <div className="brand">{title || 'iTribe'}</div>}
  </header>;
}
