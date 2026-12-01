import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import Avatar from './Avatar.jsx';
import { api } from '../api.js';
import './ReelsReference.css';
import { useAppStore } from '../store.js';
import { goBack } from '../lib/goBack.js';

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
    return <header className={`topbar overlay reels-top tribe-reels-top${scrolling ? ' is-hidden' : ''}`}>
      <div className="tribe-reels-brand"><span>Tribe</span><Icon name="chevron-down" size={15} /></div>
      <nav className="reels-tabs tribe-reels-tabs" aria-label="Feed sections">
        <NavLink to="/following" replace className={({ isActive }) => isActive ? 'tribe-feed-tab active' : 'tribe-feed-tab'}>
          <span>Friends</span><span className="tribe-avatar-stack" aria-hidden="true">{friendAvatars.map((person) => <Avatar key={person.id || person.username} user={person} size={19} />)}</span>
        </NavLink>
        <NavLink to="/" end replace className={({ isActive }) => isActive ? 'tribe-feed-tab active' : 'tribe-feed-tab'}>
          <span>iTribe</span><span className="tribe-avatar-stack" aria-hidden="true">{friendAvatars.map((person) => <Avatar key={person.id || person.username} user={person} size={19} />)}</span>
        </NavLink>
      </nav>
      <div className="snap-right tribe-reels-actions">
        <button className="snap-circle" onClick={() => navigate('/search')} aria-label="Search"><Icon name="search" size={22} /></button>
        <button className="snap-square" onClick={() => navigate('/upload')} aria-label="Create post"><Icon name="plus" size={26} /></button>
      </div>
    </header>;
  }
  return <header className={`topbar ${immersive ? 'overlay' : ''}`}>
    {nested ? <><button className="topbar-back" onClick={() => { if (window.history.length > 1) goBack(navigate); else navigate('/'); }} aria-label="Go back"><Icon name="arrow-left" size={22} /></button><div className="topbar-title">{title || 'Back'}</div></> : <div className="brand">{title || 'iTribe'}</div>}
  </header>;
}
