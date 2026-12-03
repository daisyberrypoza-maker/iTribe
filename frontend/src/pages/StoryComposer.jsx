import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Avatar from '../components/Avatar.jsx';
import Icon from '../components/Icon.jsx';
import StoryAudioControls from '../components/StoryAudioControls.jsx';
import { StoryBack, StoryPill, StoryToolbar } from '../components/StoryChrome.jsx';
import '../components/StoryCreate.css';
import { goBack } from '../lib/goBack.js';
import { STORY_BACKGROUNDS, backgroundCss } from '../lib/storyBackgrounds.js';
import { refreshMyThumb } from '../lib/myThumb.js';
import { useAppStore } from '../store.js';
import { toast, logError } from '../toast.js';
import { appendStoryMusic } from '../lib/storyMusic.js';
import { STORY_AUDIENCE_LABEL, nextStoryAudience } from '../lib/storyAudience.js';
import './StoryComposer.css';

// Text story: type on a background, add a music track and/or a voice note, then share.
export default function StoryComposer() {
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const isPost = pathname.startsWith('/post/text');
  const [text, setText] = useState('');
  // Story backgrounds start random (the post composer keeps its fixed first background)
  const [bgKey, setBgKey] = useState(() => (isPost ? STORY_BACKGROUNDS[0].key : STORY_BACKGROUNDS[Math.floor(Math.random() * STORY_BACKGROUNDS.length)].key));
  const [musicRequest, setMusicRequest] = useState(0);
  // Story audience: everyone, friends or close friends only
  const [audience, setAudience] = useState('public');
  const [toolsCollapsed, setToolsCollapsed] = useState(false);
  const textRef = useRef(null);
  const [track, setTrack] = useState(() => location.state?.storyTrack || null);
  const [voice, setVoice] = useState(null);
  const [posting, setPosting] = useState(false);
  const me = useAppStore((st) => st.user);

  // The circle cycles through the backgrounds, like the editor reference
  function cycleBackground() {
    const index = STORY_BACKGROUNDS.findIndex((bg) => bg.key === bgKey);
    setBgKey(STORY_BACKGROUNDS[(index + 1) % STORY_BACKGROUNDS.length].key);
  }

  async function share() {
    if (posting || (!text.trim() && !voice && !track)) return;
    setPosting(true);
    if (isPost) {
      try {
        await api('/v1/posts/text', { method: 'POST', body: { text: text.trim(), background: bgKey, visibility: 'public', ...(track?.source === 'audius' ? { audiusTrackId: track.id } : track?.id ? { musicId: track.id } : {}) } });
        refreshMyThumb();
        toast('Post published');
        navigate('/', { replace: true });
      } catch (error) {
        logError(error);
        toast(`Post not published: ${error?.message || 'try again'}`);
        setPosting(false);
      }
      return;
    }
    try {
      const current = await api('/v1/auth/me');
      if (!current.user?.termsAcceptedAt) {
        const accepted = window.confirm('Terms of Service\\n\\nBefore publishing your first story, review and accept the iTribe Terms of Service. Select OK to accept and continue.');
        if (!accepted) throw new Error('Accept the Terms of Service before publishing');
        await api('/v1/auth/accept-terms', { method: 'POST' });
      }
      const form = new FormData();
      form.append('text', text.trim());
      form.append('background', bgKey);
      if (audience !== 'public') form.append('audience', audience);
      appendStoryMusic(form, track);
      if (voice) form.append('voice', voice.file);
      await api('/v1/stories/composed', { method: 'POST', body: form });
      api('/v1/stories/rail').then((rail) => useAppStore.getState().setStoryRail(rail.items || [])).catch(() => {});
      refreshMyThumb();
      toast('Story posted. It disappears in 24 hours.');
      navigate('/stories', { replace: true });
    } catch (error) {
      logError(error);
      toast(`Story not posted: ${error?.message || 'try again'}`);
      setPosting(false);
    }
  }

  const canShare = Boolean(text.trim() || voice || track) && !posting;

  if (!isPost) {
    // Screen 1 (reference): random background frame, music card, right-hand tools, "Your Story" pill.
    const tools = [
      { key: 'bg', label: 'Change background', glyph: 'gear', top: 25, onClick: cycleBackground },
      { divider: true, top: 70 },
      { key: 'text', label: 'Add text', text: 'Aa', top: 89, onClick: () => textRef.current?.focus() },
      { key: 'sticker', label: 'Add music', glyph: 'sticker', top: 142, onClick: () => setMusicRequest((n) => n + 1) },
      { key: 'chevron', label: toolsCollapsed ? 'Show tools' : 'Hide tools', glyph: 'chevron', top: 245, height: 14 },
    ];
    return (
      <main className="st-screen">
        <div className="st-frame" style={{ background: backgroundCss(bgKey) }}>
          <StoryBack onClick={() => goBack(navigate, '/upload?story=1')} />
          <button type="button" className={`st-audience-chip${audience === 'close_friends' ? ' is-close' : ''}`} onClick={() => setAudience(nextStoryAudience)} aria-label={`Story audience: ${STORY_AUDIENCE_LABEL[audience]}. Tap to change`}>{STORY_AUDIENCE_LABEL[audience]}</button>
          <StoryToolbar items={tools} collapsed={toolsCollapsed} onToggleCollapsed={() => setToolsCollapsed((v) => !v)} />
          <div className="st-audio-host" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <div style={{ pointerEvents: 'auto' }}>
              <StoryAudioControls compact track={track} onTrack={setTrack} voice={voice} onVoice={setVoice} disabled={posting} musicRequest={musicRequest} />
            </div>
          </div>
          {track && <div className="st-music" aria-label={`Music: ${track.title || track.name || ''}`}>
            {track.artwork ? <img className="st-music-art" src={track.artwork} alt="" /> : <div className="st-music-art" />}
            <div className="st-music-strip">
              <p className="st-music-title">{track.title || track.name}</p>
              <p className="st-music-artist">{track.artist || track.artistName}</p>
              <span className="st-wave" aria-hidden="true">{[6, 14, 18, 10, 16].map((h, i) => <i key={i} style={{ height: h }} />)}</span>
            </div>
          </div>}
          <div className="st-text-area">
            <textarea
              ref={textRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={200}
              placeholder="Type a status"
              aria-label="Story text"
              disabled={posting}
            />
          </div>
        </div>
        <div className="st-pill-row">
          <StoryPill user={me} onClick={share} disabled={!canShare} busy={posting} ariaLabel={posting ? 'Posting story' : 'Share to your stories'} />
        </div>
      </main>
    );
  }

  return (
    <main className="sc-page" style={{ background: backgroundCss(bgKey) }}>
      <header className="sc-top">
        <button type="button" className="sc-round" aria-label="Back" onClick={() => goBack(navigate, '/upload?story=1')}><Icon name="arrow-left" size={22} /></button>
        <div className="sc-tools">
          <StoryAudioControls compact track={track} onTrack={setTrack} voice={voice} onVoice={setVoice} disabled={posting} />
          <button type="button" className="sa-round sc-bg" aria-label="Change background" onClick={cycleBackground} disabled={posting}>
            <span className="sc-bg-dot" style={{ background: backgroundCss(bgKey) }} />
          </button>
        </div>
      </header>

      <div className="sc-body">
        <textarea
          className="sc-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={200}
          placeholder="Type a status"
          aria-label="Story text"
          disabled={posting}
        />
      </div>

      <div className="sc-bottom">
        <div className="sc-row">
          {!isPost && <button type="button" className="sc-owner" onClick={share} disabled={!canShare} aria-label="Share to your stories">
            <Avatar user={me || {}} size={36} />
            <span>Your stories</span>
          </button>}
          <button type="button" className="sc-share" aria-label={posting ? (isPost ? 'Publishing post' : 'Posting story') : (isPost ? 'Publish post' : 'Share story')} onClick={share} disabled={!canShare}>
            {posting ? <span className="sc-spin" role="status" aria-label="Posting story" /> : <Icon name="arrow-right" size={26} />}
          </button>
        </div>
      </div>
    </main>
  );
}
