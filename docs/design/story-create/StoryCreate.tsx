// Story creation for React.js (TypeScript + Tailwind CSS). Standalone component, not wired into the app.
// Every measurement is an arbitrary Tailwind value taken from docs/design/story-create/TOKENS.md.
// Tailwind must scan this file: add its folder to the `content` globs of tailwind.config.js.
import React, { useMemo, useState } from 'react';

export type StoryGradient = { key: string; colors: [string, string, string] };
export const STORY_GRADIENTS: StoryGradient[] = [
  { key: 'sunset', colors: ['#FFCF70', '#FF9B9B', '#A78BFA'] },
  { key: 'ocean', colors: ['#A5E8FF', '#73C8E8', '#477FAE'] },
  { key: 'mint', colors: ['#BAF4D2', '#75D9BA', '#3C9D91'] },
  { key: 'peach', colors: ['#FFD0A8', '#FF9C86', '#D96D79'] },
  { key: 'lavender', colors: ['#D8D7FF', '#AAA9ED', '#7775B5'] },
  { key: 'lemon', colors: ['#FFF4A8', '#E8DC68', '#A7A64C'] },
  { key: 'rose', colors: ['#FFD5E3', '#F5A8C6', '#C77EAA'] },
  { key: 'sky', colors: ['#D7F1FF', '#A6D7F4', '#78A9D0'] },
  { key: 'lime', colors: ['#E8F6A8', '#C4DC69', '#7E9B4C'] },
  { key: 'lilac', colors: ['#EADCFF', '#C4A9F2', '#9279C6'] },
];

export type MusicTrack = { title: string; artist: string; artwork?: string };
export type StoryUser = { username?: string; displayName?: string };
export type GalleryItem = { id: string; url: string; type: 'photo' | 'video' };

function randomGradient() {
  return STORY_GRADIENTS[Math.floor(Math.random() * STORY_GRADIENTS.length)];
}

const frameGradient = (g: StoryGradient) => `linear-gradient(180deg, ${g.colors[0]} 0%, ${g.colors[1]} 50%, ${g.colors[2]} 100%)`;

function Glyph({ name }: { name: 'gear' | 'sticker' | 'effects' | 'instagram' | 'music' | 'chevron' | 'back' | 'close' | 'mic' | 'camera' }) {
  const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'gear': return <svg width="26" height="26" viewBox="0 0 26 26" {...stroke} strokeWidth={2.2} aria-hidden="true"><path d="M23.40 13.00 L23.35 14.02 L21.73 14.74 L21.52 15.58 L22.61 16.98 L22.17 17.90 L20.40 17.94 L19.88 18.65 L20.35 20.35 L19.60 21.04 L17.94 20.40 L17.20 20.85 L16.98 22.61 L16.02 22.95 L14.74 21.73 L13.87 21.86 L13.00 23.40 L11.98 23.35 L11.26 21.73 L10.42 21.52 L9.02 22.61 L8.10 22.17 L8.06 20.40 L7.35 19.88 L5.65 20.35 L4.96 19.60 L5.60 17.94 L5.15 17.20 L3.39 16.98 L3.05 16.02 L4.27 14.74 L4.14 13.87 L2.60 13.00 L2.65 11.98 L4.27 11.26 L4.48 10.42 L3.39 9.02 L3.83 8.10 L5.60 8.06 L6.12 7.35 L5.65 5.65 L6.40 4.96 L8.06 5.60 L8.80 5.15 L9.02 3.39 L9.98 3.05 L11.26 4.27 L12.13 4.14 L13.00 2.60 L14.02 2.65 L14.74 4.27 L15.58 4.48 L16.98 3.39 L17.90 3.83 L17.94 5.60 L18.65 6.12 L20.35 5.65 L21.04 6.40 L20.40 8.06 L20.85 8.80 L22.61 9.02 L22.95 9.98 L21.73 11.26 L21.86 12.13 Z" /><circle cx="13" cy="13" r="3.6" /></svg>;
    case 'sticker': return <svg width="26" height="26" viewBox="0 0 26 26" {...stroke} strokeWidth={2.2} aria-hidden="true"><path d="M4 3h14l4 4v12a4 4 0 0 1-4 4H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M8.5 15.5a4.5 4.5 0 0 0 5 0" /></svg>;
    case 'effects': return <svg width="26" height="26" viewBox="0 0 26 26" {...stroke} strokeWidth={2.2} aria-hidden="true"><circle cx="13" cy="8.5" r="5" /><circle cx="8.5" cy="16.5" r="5" /><circle cx="17.5" cy="16.5" r="5" /></svg>;
    case 'instagram': return <svg width="26" height="26" viewBox="0 0 26 26" {...stroke} strokeWidth={2.2} aria-hidden="true"><rect x="3" y="3" width="20" height="20" rx="6" /><circle cx="13" cy="13" r="4.4" /></svg>;
    case 'music': return <svg width="26" height="26" viewBox="0 0 26 26" {...stroke} strokeWidth={2.2} aria-hidden="true"><path d="M10 20.5V6l11-2.5v14" /><circle cx="6.8" cy="20.5" r="3.3" /><circle cx="17.8" cy="17.5" r="3.3" /></svg>;
    case 'chevron': return <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 2l10 10L23 2" /></svg>;
    case 'back': return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>;
    case 'close': return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case 'mic': return <svg width="24" height="24" viewBox="0 0 24 24" {...stroke} strokeWidth={2.2} aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
    case 'camera': return <svg width="34" height="34" viewBox="0 0 24 24" {...stroke} strokeWidth={2} aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
  }
}

// Frame: 360 px wide reference; full width, 640 px tall, 20 px radius, starts 50 px from the top.
function Frame({ gradient, children }: { gradient?: StoryGradient; children: React.ReactNode }) {
  return (
    <div
      className="relative h-[640px] w-full overflow-hidden rounded-[20px] bg-black"
      style={gradient ? { background: frameGradient(gradient) } : undefined}
    >
      {children}
    </div>
  );
}

// Right-hand rail, centre x 331.5 in the frame; tops in px from the frame top.
function Rail({ children }: { children: React.ReactNode }) {
  return <nav className="absolute right-0 top-0 h-full w-[63px] text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.35)]" aria-label="Story tools">{children}</nav>;
}

function RailButton({ top, label, onClick, children }: { top: number; label: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="absolute left-0 flex h-[26px] w-[63px] items-center justify-center bg-transparent p-0" style={{ top }}>
      {children}
    </button>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  return <button type="button" aria-label="Back" onClick={onClick} className="absolute left-[3px] top-[10px] z-[3] flex h-11 w-11 items-center justify-center bg-transparent p-0 text-white"><Glyph name="back" /></button>;
}

export function YourStoryPill({ user, onClick, disabled, busy }: { user?: StoryUser; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  const initial = (user?.displayName || user?.username || 'You').trim().charAt(0).toUpperCase();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Your Story"
      className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[22px] bg-white px-4 text-[17px] font-semibold text-[#111111] shadow-[0_2px_6px_rgba(0,0,0,0.12)] disabled:opacity-50"
    >
      {busy ? 'Posting…' : <>
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#14F0DC_0%,#0AC8FF_100%)] p-[3px]">
          <span className="flex h-full w-full items-center justify-center rounded-full bg-[#0B4F8F] text-[14px] font-bold text-white">{initial}</span>
        </span>
        <span>Your Story</span>
      </>}
    </button>
  );
}

// Screen 1: text story composer.
export function TextStoryScreen({ user, track, onBack, onShare, onAddMusic, busy = false }: {
  user?: StoryUser; track?: MusicTrack | null; onBack: () => void;
  onShare: (text: string, gradient: StoryGradient) => void; onAddMusic: () => void; busy?: boolean;
}) {
  const [gradient, setGradient] = useState<StoryGradient>(() => randomGradient());
  const [text, setText] = useState('');
  const [railOpen, setRailOpen] = useState(true);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[360px] flex-col bg-black pb-4 pt-[50px] text-white">
      <Frame gradient={gradient}>
        <Back onClick={onBack} />
        {railOpen && <Rail>
          <RailButton top={25} label="Change background" onClick={() => setGradient(randomGradient())}><Glyph name="gear" /></RailButton>
          <span className="absolute left-[21.5px] top-[70px] h-[1.5px] w-5 rounded-[1px] bg-white" aria-hidden="true" />
          <RailButton top={89} label="Add text"><span className="text-[28px] font-bold leading-[28px] tracking-[-0.5px]">Aa</span></RailButton>
          <RailButton top={142} label="Add music" onClick={onAddMusic}><Glyph name="sticker" /></RailButton>
          <RailButton top={194} label="Voice note"><Glyph name="mic" /></RailButton>
        </Rail>}
        <button type="button" aria-label="Hide or show tools" onClick={() => setRailOpen((v) => !v)} className="absolute right-0 top-[240px] flex w-[63px] justify-center text-white"><Glyph name="chevron" /></button>
        {track && <div className="absolute left-[72px] top-[calc(320px_-_138.5px)] w-[216px] overflow-hidden rounded-[12px]">
          {track.artwork ? <img src={track.artwork} alt="" className="h-[216px] w-[216px] bg-[#222222] object-cover" /> : <div className="h-[216px] w-[216px] bg-[#222222]" />}
          <div className="relative h-[61.5px] bg-black/45">
            <p className="absolute left-[29px] top-3 right-11 m-0 truncate text-[15px] font-bold leading-[18px] text-white">{track.title}</p>
            <p className="absolute left-[18px] top-[33px] right-11 m-0 truncate text-[12px] font-medium uppercase leading-[14px] text-white/90">{track.artist}</p>
            <span className="absolute right-[19px] top-[21.5px] flex h-[18px] w-[18px] items-center justify-between" aria-hidden="true">
              {[6, 14, 18, 10, 16].map((h, i) => <i key={i} className="block w-[2px] rounded-[1px] bg-white/75" style={{ height: h }} />)}
            </span>
          </div>
        </div>}
        <div className="absolute bottom-[300px] left-6 right-6 top-[110px] flex items-end justify-center">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={200}
            placeholder="Type a status"
            aria-label="Story text"
            disabled={busy}
            className="w-full resize-none border-0 bg-transparent p-0 text-center text-[30px] font-bold text-white placeholder:text-white/75 focus:outline-none"
          />
        </div>
      </Frame>
      <div className="mx-3 mt-4">
        <YourStoryPill user={user} onClick={() => onShare(text.trim(), gradient)} disabled={busy || (!text.trim() && !track)} busy={busy} />
      </div>
    </main>
  );
}

// Screen 2: photo/video editor. Media fills the frame; same rail and pill as screen 1.
export function MediaStoryEditorScreen({ user, media, track, onBack, onPublish, busy = false }: {
  user?: StoryUser; media: { url: string; type: 'photo' | 'video' }; track?: MusicTrack | null;
  onBack: () => void; onPublish: () => void; busy?: boolean;
}) {
  const [soundOn, setSoundOn] = useState(true);
  const [railOpen, setRailOpen] = useState(true);
  const isVideo = media.type === 'video';
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[360px] flex-col bg-black pb-4 pt-[50px] text-white">
      <Frame>
        {isVideo
          ? <video src={media.url} className="absolute inset-0 h-full w-full object-cover" autoPlay loop muted={!soundOn} playsInline />
          : <img src={media.url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <Back onClick={onBack} />
        {railOpen && <Rail>
          <RailButton top={25} label="Crop"><Glyph name="gear" /></RailButton>
          <span className="absolute left-[21.5px] top-[70px] h-[1.5px] w-5 rounded-[1px] bg-white" aria-hidden="true" />
          <RailButton top={77} label="Add text"><span className="text-[28px] font-bold leading-[28px]">Aa</span></RailButton>
          <RailButton top={129} label="Stickers"><Glyph name="sticker" /></RailButton>
          <RailButton top={149} label="Draw"><Glyph name="instagram" /></RailButton>
          <RailButton top={182} label="Add music"><Glyph name="music" /></RailButton>
          <RailButton top={234} label="Loop"><Glyph name="effects" /></RailButton>
          {isVideo && <RailButton top={262} label={soundOn ? 'Mute' : 'Turn sound on'} onClick={() => setSoundOn((v) => !v)}><span className="text-[12px] font-bold">{soundOn ? 'On' : 'Off'}</span></RailButton>}
        </Rail>}
        <button type="button" aria-label="Hide or show tools" onClick={() => setRailOpen((v) => !v)} className="absolute right-0 top-[284px] flex w-[63px] justify-center text-white"><Glyph name="chevron" /></button>
        {track && <div className="absolute left-3 top-[58px] z-[4] flex h-9 max-w-[60%] items-center gap-1.5 rounded-[18px] bg-black/45 px-3 text-[13px] font-semibold text-white">
          <Glyph name="music" /><span className="truncate">{track.title}</span>
        </div>}
      </Frame>
      <div className="mx-3 mt-4">
        <YourStoryPill user={user} onClick={onPublish} disabled={busy} busy={busy} />
      </div>
    </main>
  );
}

// Screen 3: "Add to Story" gallery.
export function AddToStoryGalleryScreen({ items, onClose, onCamera, onPick }: {
  items: GalleryItem[]; onClose: () => void; onCamera: () => void; onPick: (item: GalleryItem) => void;
}) {
  const [album, setAlbum] = useState<'Recents' | 'Memories'>('Recents');
  const [tab, setTab] = useState<'All' | 'Photos' | 'Videos'>('All');
  const [selectMode, setSelectMode] = useState(false);
  const shown = useMemo(() => items.filter((i) => tab === 'All' || (tab === 'Videos' ? i.type === 'video' : i.type === 'photo')), [items, tab]);
  const tabIndex = ['All', 'Photos', 'Videos'].indexOf(tab);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[360px] flex-col bg-black pt-[42px] text-white">
      <header className="relative flex h-11 items-center justify-center">
        <button type="button" aria-label="Close" onClick={onClose} className="absolute left-3 top-0 flex h-11 w-11 items-center justify-center bg-transparent p-0 text-white"><Glyph name="close" /></button>
        <h1 className="m-0 text-[17px] font-bold leading-none">Add to Story</h1>
      </header>
      <div className="mx-4 mt-2.5 flex h-8 items-center justify-between">
        <button type="button" aria-label="Change album" onClick={() => setAlbum((a) => (a === 'Recents' ? 'Memories' : 'Recents'))} className="flex items-center gap-1.5 bg-transparent p-0 text-[17px] font-semibold">
          {album} <span className="text-[14px]">⌄</span>
        </button>
        <button type="button" aria-pressed={selectMode} onClick={() => setSelectMode((v) => !v)} className="flex h-8 min-w-[153px] items-center gap-2.5 rounded-[16px] bg-[#262626] px-3 text-[15px] font-medium">
          <span className={`h-[15px] w-[15px] rounded-full border-[1.5px] ${selectMode ? 'border-[#0095F6] bg-[#0095F6]' : 'border-[#8A8A8A]'}`} aria-hidden="true" />
          Select multiple
        </button>
      </div>
      <div role="tablist" className="relative mx-[15px] mt-2 grid h-10 grid-cols-3">
        {(['All', 'Photos', 'Videos'] as const).map((name) => (
          <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={`bg-transparent p-0 text-[17px] font-semibold ${tab === name ? 'text-white' : 'text-[#8C8C8C]'}`}>{name}</button>
        ))}
        <span className="absolute bottom-0 left-0 h-[2px] w-1/3 bg-white transition-transform duration-200" style={{ transform: `translateX(${Math.max(0, tabIndex) * 100}%)` }} aria-hidden="true" />
      </div>
      <div className="grid flex-1 grid-cols-3 gap-px bg-black">
        <button type="button" aria-label="Open camera" onClick={onCamera} className="flex aspect-[4/7] items-center justify-center bg-[#111111] text-white"><Glyph name="camera" /></button>
        {shown.map((item) => (
          <button key={item.id} type="button" aria-label="Select this media" onClick={() => onPick(item)} className="relative aspect-[4/7] overflow-hidden bg-[#1C1C1C] p-0">
            {item.type === 'video' ? <video src={item.url} muted playsInline preload="metadata" className="h-full w-full object-cover" /> : <img src={item.url} alt="" className="h-full w-full object-cover" />}
          </button>
        ))}
      </div>
    </main>
  );
}
