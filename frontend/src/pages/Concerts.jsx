import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import './Concerts.css';
const AREAS=['Abuja','Nearby','Nigeria'];
const GENRES=['All genres','Afrobeats','Hip-Hop','R&B','Pop','Rock','Jazz','Gospel','Electronic','World Music'];
function dateLabel(value){if(!value)return 'Date TBA';const d=new Date(value);return Number.isNaN(d.getTime())?'Date TBA':d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});}
export default function Concerts(){
 const [city,setCity]=useState('Abuja'),[genre,setGenre]=useState('All genres'),[period,setPeriod]=useState('upcoming');
 const [events,setEvents]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[updated,setUpdated]=useState(null),[partial,setPartial]=useState(false);
 const [favorites,setFavorites]=useState(()=>{try{const value=JSON.parse(localStorage.getItem('itribe.concertFavorites.v1')||'[]');return Array.isArray(value)?value:[];}catch{return[];}});
 useEffect(()=>{try{localStorage.setItem('itribe.concertFavorites.v1',JSON.stringify(favorites));}catch{}},[favorites]);
 useEffect(()=>{if(period==='saved'){setEvents([]);setError('');setUpdated(null);setPartial(false);setLoading(false);return undefined;}let active=true;setLoading(true);setError('');
  api('/v1/events/concerts?city='+encodeURIComponent(city)+'&genre='+encodeURIComponent(genre)+'&period='+period)
   .then(data=>{if(active){setEvents(data.events||[]);setUpdated(data.updatedAt||null);setPartial(Boolean(data.partial));}})
   .catch(e=>{if(active){setEvents([]);setError(e.message||'Events could not be loaded.');}})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[city,genre,period]);
 const visible=useMemo(()=>period==='saved'?favorites:events,[period,favorites,events]);
 function toggle(event){setFavorites(current=>current.some(x=>String(x.id)===String(event.id))?current.filter(x=>String(x.id)!==String(event.id)):[event,...current]);}
 async function share(event){const url=event.sourceUrl||event.ticketUrl||window.location.href;try{if(navigator.share)await navigator.share({title:event.name,url});else await navigator.clipboard?.writeText(url);}catch(e){if(e?.name!=='AbortError')console.error('Share failed',e);}}
 return <main className="concerts-page">
  <header className="concerts-head"><h1>Concerts & Live Music</h1><p>Upcoming music events and ticket links. Abuja first, with nearby and nationwide listings.</p></header>
  <div className="concerts-controls"><label>Area<select value={city} onChange={e=>setCity(e.target.value)}>{AREAS.map(x=><option key={x}>{x}</option>)}</select></label><label>Genre<select value={genre} onChange={e=>setGenre(e.target.value)}>{GENRES.map(x=><option key={x}>{x}</option>)}</select></label></div>
  <nav className="concerts-tabs">{[['upcoming','Upcoming'],['next7days','Next 7 days'],['saved','Saved']].map(([v,t])=><button type="button" className={period===v?'selected':''} key={v} onClick={()=>setPeriod(v)}>{t}</button>)}</nav>
  {loading&&<p className="concerts-state">Loading listings…</p>}{error&&<p className="concerts-state">{error}</p>}
  {partial&&!error&&<p className="concerts-note">Some city searches were unavailable. Showing results from successful searches only.</p>}
  {!loading&&!error&&visible.length===0&&<p className="concerts-state">{period==='saved'?'No saved events yet.':'No matching listings returned by the connected provider. This does not mean there are no events.'}</p>}
  <section className="concerts-list">{visible.map(e=><article className="concert-card" key={e.id}>{e.image&&<img src={e.image} alt="" loading="lazy"/>}<div className="concert-card-body"><div className="concert-meta">{dateLabel(e.date)}{e.status&&e.status!=='confirmed'?' · '+e.status:''}</div><h2>{e.name}</h2><p>{e.artist||e.name}</p><p>{e.venue||'Venue TBA'} · {e.city}</p>{e.genre&&<span className="concert-genre">{e.genre}</span>}<div className="concert-actions"><button type="button" onClick={()=>toggle(e)}>{favorites.some(x=>String(x.id)===String(e.id))?'Saved':'Save'}</button>{e.ticketUrl&&<a href={e.ticketUrl} target="_blank" rel="noreferrer">Tickets</a>}<button type="button" onClick={()=>share(e)}>Share</button></div></div></article>)}</section>
  {updated&&<footer className="concerts-foot">Provider: Ticketmaster Discovery API · Refreshed {new Date(updated).toLocaleString()}</footer>}
 </main>;
}
