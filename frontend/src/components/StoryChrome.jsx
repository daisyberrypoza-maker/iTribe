// Shared story-creation chrome: the right-side tool rail used by the text story composer (screen 1)
// and the photo/video story editor (screen 2). Positions are measured from the reference screens (CSS px,
// relative to the top of the 640px story frame).
import Icon from './Icon.jsx';

function Glyph({ name }) {
  const common = { width: 26, height: 26, viewBox: '0 0 26 26', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'gear': return <svg {...common}><path d="M13 2.5l2 2.2 3-.5.9 2.9 2.9.9-.5 3 2.2 2-2.2 2 .5 3-2.9.9-.9 2.9-3-.5-2 2.2-2-2.2-3 .5-.9-2.9-2.9-.9.5-3L2.5 13l2.2-2 -.5-3 2.9-.9.9-2.9 3 .5z" /><circle cx="13" cy="13" r="3.6" /></svg>;
    case 'sticker': return <svg {...common}><path d="M4 3h14l4 4v12a4 4 0 0 1-4 4H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M9 11h.01M15 11h.01" strokeWidth="3.2" /><path d="M8.5 15.5a4.5 4.5 0 0 0 5 0" /></svg>;
    case 'effects': return <svg {...common}><circle cx="13" cy="8.5" r="5" /><circle cx="8.5" cy="16.5" r="5" /><circle cx="17.5" cy="16.5" r="5" /></svg>;
    case 'instagram': return <svg {...common}><rect x="3" y="3" width="20" height="20" rx="6" /><circle cx="13" cy="13" r="4.4" /><circle cx="18.4" cy="7.6" r=".6" fill="currentColor" /></svg>;
    case 'music': return <svg {...common}><path d="M10 20.5V6l11-2.5v14" /><circle cx="6.8" cy="20.5" r="3.3" /><circle cx="17.8" cy="17.5" r="3.3" /></svg>;
    case 'chevron': return <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 2l10 10L23 2" /></svg>;
    case 'mic': return <Icon name="mic" size={24} strokeWidth={2.2} />;
    case 'sound': return <Icon name="volume-2" size={24} strokeWidth={2.2} />;
    case 'mute': return <Icon name="volume-x" size={24} strokeWidth={2.2} />;
    case 'x': return <Icon name="x" size={22} strokeWidth={2.4} />;
    default: return null;
  }
}

// items: [{ key, label, glyph|text, top, onClick, active?, hidden? }] or { divider: true, top }
export function StoryToolbar({ items, collapsed = false, onToggleCollapsed, className = '' }) {
  return (
    <nav className={`st-tools ${className}`.trim()} aria-label="Story tools">
      {items.map((item, i) => {
        if (item.divider) return <span key={`d${i}`} className="st-divider" style={{ top: item.top }} aria-hidden="true" />;
        if (collapsed && item.key !== 'chevron') return null;
        return (
          <button
            key={item.key}
            type="button"
            className={`st-tool${item.active ? ' on' : ''}`}
            style={{ top: item.top, height: item.height || 26 }}
            onClick={item.key === 'chevron' ? onToggleCollapsed : item.onClick}
            aria-label={item.label}
            aria-pressed={item.active === undefined ? undefined : item.active}
          >
            {item.text ? <span className="st-tool-text">{item.text}</span> : <Glyph name={item.glyph} />}
          </button>
        );
      })}
    </nav>
  );
}

export function StoryBack({ onClick }) {
  return <button type="button" className="st-back" onClick={onClick} aria-label="Back"><Icon name="arrow-left" size={24} strokeWidth={2.4} /></button>;
}

// Reference "Your Story" pill: white, full width inside 12px gutters, avatar with a teal ring on the left.
export function StoryPill({ user, onClick, disabled = false, label = 'Your Story', busy = false, ariaLabel }) {
  const initial = String(user?.displayName || user?.username || 'You').trim().charAt(0).toUpperCase();
  return (
    <button type="button" className="st-pill" onClick={onClick} disabled={disabled} aria-label={ariaLabel || label}>
      {busy ? <span className="st-spin" role="status" aria-label="Posting story" /> : <>
        <span className="st-avatar-ring" aria-hidden="true"><span className="st-avatar-core">{initial}</span></span>
        <span className="st-pill-label">{label}</span>
      </>}
    </button>
  );
}
