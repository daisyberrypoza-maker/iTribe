import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { logError, toast } from '../toast.js';

export default function CreatorSeriesManager() {
  const [series, setSeries] = useState([]);
  const [videos, setVideos] = useState([]);
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [genre, setGenre] = useState('');
  const [busy, setBusy] = useState(false);
  const [seasonNumbers, setSeasonNumbers] = useState({});
  const [episodeForms, setEpisodeForms] = useState({});

  async function load() {
    const [mine, media] = await Promise.all([api('/v1/series/mine'), api('/v1/series/mine/videos')]);
    setSeries(mine.items || []); setVideos(media.items || []);
  }
  useEffect(() => { load().catch(logError); }, []);

  async function createSeries(e) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/v1/series', { method: 'POST', body: { title, synopsis, coverUrl, genre, visibility: 'public' } });
      setTitle(''); setSynopsis(''); setCoverUrl(''); setGenre(''); await load(); toast('Series draft created');
    } catch (e) { logError(e); } finally { setBusy(false); }
  }
  async function addSeason(e, item) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/v1/series/' + item.id + '/seasons', { method: 'POST', body: { seasonNumber: Number(seasonNumbers[item.id] || 1), title: 'Season ' + (seasonNumbers[item.id] || 1) } });
      await load(); toast('Season added');
    } catch (e) { logError(e); } finally { setBusy(false); }
  }
  async function addEpisode(e, season) {
    e.preventDefault(); const form = episodeForms[season.id] || {}; setBusy(true);
    try {
      await api('/v1/series/seasons/' + season.id + '/episodes', { method: 'POST', body: { postId: form.postId, episodeNumber: Number(form.episodeNumber), title: form.title } });
      setEpisodeForms((current) => ({ ...current, [season.id]: {} })); await load(); toast('Episode added as draft');
    } catch (e) { logError(e); } finally { setBusy(false); }
  }
  async function archive(item) {\n    setBusy(true);\n    try { await api('/v1/series/' + item.id, { method: 'PATCH', body: { status: 'archived' } }); await load(); toast('Series archived'); }\n    catch (e) { logError(e); } finally { setBusy(false); }\n  }\n  async function publish(item) {
    setBusy(true);
    try { await api('/v1/series/' + item.id + '/publish', { method: 'POST', body: { visibility: item.visibility || 'public' } }); await load(); toast('Series published'); }
    catch (e) { logError(e); } finally { setBusy(false); }
  }
  async function publishEpisode(episode) {
    setBusy(true);
    try { await api('/v1/series/episodes/' + episode.id, { method: 'PATCH', body: { status: 'published' } }); await load(); toast('Episode published'); }
    catch (e) { logError(e); } finally { setBusy(false); }
  }

  return <main className="page creator-page">
    <header className="creator-hero"><div><span className="chip">CREATOR STUDIO</span><h1>Movie Series</h1><p>Create a series, organize seasons and publish episodes from your existing video posts.</p></div><Link className="studio-share" to="/series">View series</Link></header>
    <section className="panel"><h2>Create a series</h2><form className="payout-form" onSubmit={createSeries}>
      <label>Series title</label><input value={title} onChange={(e)=>setTitle(e.target.value)} maxLength={140} required />
      <label>Synopsis</label><textarea value={synopsis} onChange={(e)=>setSynopsis(e.target.value)} maxLength={5000} rows={4} />
      <label>Cover image URL</label><input value={coverUrl} onChange={(e)=>setCoverUrl(e.target.value)} placeholder="https://…" />
      <label>Genre</label><input value={genre} onChange={(e)=>setGenre(e.target.value)} placeholder="Drama, comedy, thriller…" maxLength={60} />
      <button disabled={busy || title.trim().length < 2}>Create series</button>
    </form></section>
    {series.map((item)=><section className="panel" key={item.id}>
      <div className="section-heading"><div><h2>{item.title}</h2><p className="muted">{item.status} · {item.visibility}</p></div><div className="row-actions"><button disabled={busy || item.status==='published'} onClick={()=>publish(item)}>Publish series</button>{item.status!=='archived'&&<button className="ghost" disabled={busy} onClick={()=>archive(item)}>Archive</button>}</div></div>
      <form className="row" onSubmit={(e)=>addSeason(e,item)}><label>New season number <input type="number" min="1" max="100" value={seasonNumbers[item.id] || '1'} onChange={(e)=>setSeasonNumbers((v)=>({...v,[item.id]:e.target.value}))}/></label><button disabled={busy}>Add season</button></form>
      {(item.seasons || []).map((season)=><div key={season.id} className="panel">
        <h3>{season.title || 'Season '+season.seasonNumber}</h3>
        {(season.episodes || []).map((episode)=><div className="history-row" key={episode.id}><div><strong>Episode {episode.episodeNumber}: {episode.title}</strong><small>{episode.status}</small></div>{episode.status!=='published'&&<button className="small" disabled={busy} onClick={()=>publishEpisode(episode)}>Publish episode</button>}</div>)}
        <form className="payout-form" onSubmit={(e)=>addEpisode(e,season)}>
          <label>Choose your published video</label><select required value={episodeForms[season.id]?.postId || ''} onChange={(e)=>setEpisodeForms((v)=>({...v,[season.id]:{...v[season.id],postId:e.target.value}}))}><option value="">Select a video post</option>{videos.map((video)=><option key={video.id} value={video.id}>{video.caption || video.id} · {new Date(video.createdAt).toLocaleDateString()}</option>)}</select>
          <label>Episode number</label><input type="number" min="1" value={episodeForms[season.id]?.episodeNumber || ''} onChange={(e)=>setEpisodeForms((v)=>({...v,[season.id]:{...v[season.id],episodeNumber:e.target.value}}))} required />
          <label>Episode title</label><input value={episodeForms[season.id]?.title || ''} onChange={(e)=>setEpisodeForms((v)=>({...v,[season.id]:{...v[season.id],title:e.target.value}}))} required />
          <button disabled={busy || !videos.length}>Add episode</button>
        </form>
      </div>)}
    </section>)}
    {!series.length && <p className="muted">You have not created a series yet.</p>}
  </main>;
}
