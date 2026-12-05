import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import './Concerts.css';

const GENRES = ['All genres','Afrobeats','Hip-Hop','R&B','Pop','Rock','Jazz','Gospel','Electronic','World Music'];
const CITIES = ['Abuja','Lagos','Port Harcourt','Kano','Ibadan','Enugu','Jos','Benin City'];
const FAVORITES_KEY = 'itribe.concertFavorites.v1';

function readFavorites(){ try { const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } }
function dateLabel(value){ if(!value) return 'Date TBA'; const d=new Date(value); return Number.isNaN(d.getTime())?'Date TBA':d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'}); }

export default function Concerts(){
 const [city,setCity]=useState('Abuja');
 const [genre,setGenre]=useState('All genres');
 const [period,setPeriod]=useState('upcoming');
 const [events,setEvents]=useState([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [favorites,setFavorites]=useState(readFavorites);
 const [updated,setUpdated]=useState(null);
 useEffect(()=>{localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites));},[favorites]);
 useEffect(()=>{let active=true;
  if(period==='saved'){setEvents([]);setUpdated(null);setError('');setLoading(false);return()=>{active=false;};}
  setLoading(true);setError('');
  api('/v1/events/concerts?city='+encodeURIComponent(city)+'&genre='+encodeURIComponent(genre)+'&period='+period)
   .then(r=>{if(active){setEvents(r.events||[]);setUpdated(r.updatedAt||new Date().toISOString());}})
   .catch(e=>{if(active){setEvents([]);setError(e.message||'Events could not be loaded.');}})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[city,genre,period]);
 const visible=useMemo(()=>period==='saved'?favorites:events,[events,period,favorites]);
 function toggle(event){const key=String(event.id);setFavorites(current=>current.some(item=>String(item.id)===key)?current.filter(item=>String(item.id)!==key):[...current,event]);}
 async function shareEvent(event){const url=event.sourceUrl||event.ticketUrl||window.location.href;const data={title:event.name,url};if(navigator.share){try{await navigator.share(data);}catch(error){if(error.name!=='AbortError')console.error('Event share failed:',error);}}else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);}}
 return <main className="concerts-page">
  <section className="concerts-controls"><label>City<select value={city} onChange={e=>setCity(e.target.value)}>{CITIES.map(c=><option key={c}>{c}</option>)}</select></label><label>Genre<select value={genre} onChange={e=>setGenre(e.target.value)}>{GENRES.map(g=><option key={g}>{g}</option>)}</select></label></section>
  <nav className="concerts-tabs">{[['upcoming','Upcoming'],['new','Next 7 days'],['saved','Saved']].map(([v,t])=><button className={period===v?'selected':''} key={v} onClick={()=>setPeriod(v)}>{t}</button>)}</nav>
  {loading&&<p className="concerts-state">Loading events…</p>}{error&&<p className="concerts-state">{error}</p>}
  {!loading&&!error&&visible.length===0&&<p className="concerts-state">{period==='saved'?'You have not saved any events yet.':'No concerts found for these filters yet. Check back as new events are announced.'}</p>}
  <section className="concerts-list">{visible.map(e=><article className="concert-card" key={e.id}>
   {e.image&&<img src={e.image} alt="" loading="lazy"/>}<div className="concert-card-body"><div className="concert-meta">{dateLabel(e.date)}{e.status&&e.status!=='confirmed'?' · '+e.status:''}</div><h2>{e.name}</h2><p>{e.artist||e.name}</p><p>{e.venue||'Venue TBA'} · {e.city||city}</p>{e.genre&&<span className="concert-genre">{e.genre}</span>}
   <div className="concert-actions"><button onClick={()=>toggle(e)}>{favorites.some(item=>String(item.id)===String(e.id))?'Saved':'Save'}</button>{e.ticketUrl&&<a href={e.ticketUrl} target="_blank" rel="noreferrer">Tickets</a>}{e.sourceUrl&&<a href={e.sourceUrl} target="_blank" rel="noreferrer">Source</a>}<button onClick={()=>shareEvent(e)}>Share</button></div>
   </div></article>)}</section>
  {updated&&<footer className="concerts-foot">Events supplied by external listings. Last refreshed {new Date(updated).toLocaleString()}.</footer>}
 </main>;
}
