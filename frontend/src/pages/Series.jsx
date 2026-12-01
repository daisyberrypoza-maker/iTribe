import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { mediaUrl } from '../lib/config.js';
import { logError } from '../toast.js';
import './Series.css';

export default function Series() {
  const { seriesId } = useParams();
  const [items, setItems] = useState([]);
  const [detail, setDetail] = useState(null);
  const [following, setFollowing] = useState(false);
  const [continueItems, setContinueItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    try {
      if (seriesId) {
        const result = await api('/v1/series/' + encodeURIComponent(seriesId));
        setDetail(result.series); setFollowing(result.isFollowing);
      } else {
        const [list, watching] = await Promise.all([api('/v1/series'), api('/v1/series/watch/continue')]);
        setItems(list.items || []); setContinueItems(watching.items || []);
      }
    } catch (e) { setError(e.message || 'Series could not be loaded.'); }
  }
  useEffect(() => { load(); }, [seriesId]);

  async function toggleFollow() {
    setBusy(true);
    try {
      const result = await api('/v1/series/' + detail.id + '/follow', { method: following ? 'DELETE' : 'POST' });
      setFollowing(result.following);
    } catch (e) { logError(e); } finally { setBusy(false); }
  }

  async function saveProgress(postId, video) {
    if (!video.duration || !Number.isFinite(video.duration)) return;
    try {
      await api('/v1/series/progress', { method: 'POST', body: {
        postId, positionSeconds: Math.floor(video.currentTime), durationSeconds: Math.floor(video.duration),
      } });
    } catch { /* Playback continues if a progress update fails. */ }
  }

  if (error) return <main className="series-page"><p>{error}</p></main>;
  if (seriesId && !detail) return <main className="series-page"><p>Loading series…</p></main>;
  if (seriesId) return <main className="series-page">
    <Link className="series-back" to="/series">← All series</Link>
    <header className="series-hero">
      {detail.coverUrl && <img src={mediaUrl(detail.coverUrl)} alt="" />}
      <div><span className="series-kicker">iTRIBE ORIGINAL SERIES</span><h1>{detail.title}</h1>
        <p>{detail.synopsis}</p><small>By @{detail.creator?.username || 'creator'} · {detail.genre || 'Series'}</small>
        <button onClick={toggleFollow} disabled={busy}>{following ? 'Following' : 'Follow series'}</button>
      </div>
    </header>
    {(detail.seasons || []).map((season) => <section className="series-season" key={season.id}>
      <h2>{season.title || 'Season ' + season.seasonNumber}</h2>
      {(season.episodes || []).map((episode) => <article className="series-episode" key={episode.id}>
        <div className="series-episode-copy"><strong>Episode {episode.episodeNumber}: {episode.title}</strong><p>{episode.synopsis}</p></div>
        <video controls playsInline preload="metadata" poster={mediaUrl(episode.thumbnailUrl || episode.post?.thumbUrl) || undefined}
          src={mediaUrl(episode.post?.mediaUrl)} onTimeUpdate={(e) => { const v=e.currentTarget; if (Math.floor(v.currentTime) % 15 === 0) saveProgress(episode.postId, v); }}
          onEnded={(e) => saveProgress(episode.postId, e.currentTarget)} />
      </article>)}
    </section>)}
  </main>;

  return <main className="series-page">
    <header className="series-list-heading"><span className="series-kicker">WATCH ON ITRIBE</span><h1>Movie Series</h1><p>Follow creator-led stories and continue where you stopped.</p></header>
    {continueItems.length > 0 && <section className="series-season"><h2>Continue Watching</h2><div className="series-grid">{continueItems.map(({ progress, episode }) => <Link to={'/series/' + episode.season.seriesId} key={progress.postId} className="series-card">
      {episode.thumbnailUrl && <img src={mediaUrl(episode.thumbnailUrl)} alt="" />}<strong>{episode.title}</strong><small>Resume at {Math.floor(progress.positionSeconds / 60)}:{String(progress.positionSeconds % 60).padStart(2,'0')}</small>
    </Link>)}</div></section>}
    <section className="series-grid">{items.map((item) => <Link to={'/series/' + item.id} key={item.id} className="series-card">
      {item.coverUrl ? <img src={mediaUrl(item.coverUrl)} alt="" /> : <div className="series-cover-placeholder">iTribe Series</div>}
      <strong>{item.title}</strong><p>{item.synopsis}</p><small>@{item.creator?.username} · {item.episodeCount} episodes</small>
    </Link>)}</section>
    {!items.length && <p className="series-empty">No public movie series have been published yet.</p>}
  </main>;
}
