const router=require('express').Router();
const https=require('https');
const {requireAuth}=require('../middleware/auth');
const CITY_GROUPS={
 Abuja:['Abuja'], Nearby:['Abuja','Suleja','Keffi','Lafia','Minna','Kaduna','Jos'],
 Nigeria:['Abuja','Suleja','Keffi','Lafia','Minna','Kaduna','Jos','Lagos','Port Harcourt','Ibadan','Enugu','Kano','Benin City']
};
const GENRES={'Afrobeats':'Afrobeats','Hip-Hop':'Hip-Hop','R&B':'R&B','Pop':'Pop','Rock':'Rock','Jazz':'Jazz','Gospel':'Gospel','Electronic':'Electronic','World Music':'World'};
const cache=new Map(), TTL=10*60*1000, MAX=48, MAX_BYTES=2*1024*1024;
function getJson(url){return new Promise((resolve,reject)=>{const req=https.get(url,res=>{let body='',bytes=0;res.setEncoding('utf8');res.on('data',chunk=>{bytes+=Buffer.byteLength(chunk);if(bytes>MAX_BYTES){req.destroy(new Error('Events response too large'));return;}body+=chunk;});res.on('end',()=>{if(res.statusCode<200||res.statusCode>=300)return reject(new Error('Provider status '+res.statusCode));try{resolve(JSON.parse(body));}catch(e){reject(e);}});});req.setTimeout(10000,()=>req.destroy(new Error('Events provider timed out')));req.on('error',reject);});}
function cacheSet(key,value){for(const [k,v] of cache)if(v.expires<Date.now())cache.delete(k);if(cache.has(key))cache.delete(key);while(cache.size>=MAX)cache.delete(cache.keys().next().value);cache.set(key,{value,expires:Date.now()+TTL});}
function mapEvent(event,city){const venue=event._embedded?.venues?.[0],start=event.dates?.start;return{id:String(event.id),name:event.name,artist:event._embedded?.attractions?.map(x=>x.name).join(', ')||event.name,city:venue?.city?.name||city,venue:venue?.name||null,date:start?.dateTime||start?.date||null,genre:event.classifications?.[0]?.genre?.name||null,status:event.dates?.status?.code||'confirmed',image:event.images?.find(x=>x.ratio==='16_9'&&x.width>600)?.url||event.images?.[0]?.url||null,ticketUrl:event.url||null,sourceUrl:event.url||null,provider:'Ticketmaster'};}
router.get('/concerts',requireAuth,async(req,res)=>{
 const apiKey=process.env.TICKETMASTER_API_KEY;
 if(!apiKey)return res.status(503).json({error:'Concert listings provider is not configured. Add TICKETMASTER_API_KEY to the backend service.'});
 const scope=String(req.query.city||'Abuja'),genre=String(req.query.genre||'All genres'),period=String(req.query.period||'upcoming');
 if(!Object.prototype.hasOwnProperty.call(CITY_GROUPS,scope))return res.status(400).json({error:'Unsupported event area.'});
 if(genre!=='All genres'&&!Object.prototype.hasOwnProperty.call(GENRES,genre))return res.status(400).json({error:'Unsupported music genre.'});
 if(!['upcoming','next7days'].includes(period))return res.status(400).json({error:'Unsupported event period.'});
 const key=[scope,genre,period].join(':');const hit=cache.get(key);if(hit&&hit.expires>Date.now())return res.json(hit.value);
 const now=new Date(),end=new Date(now.getTime()+7*86400000),cities=CITY_GROUPS[scope];
 const results=await Promise.allSettled(cities.map(async city=>{
  const params=new URLSearchParams({apikey:apiKey,city,countryCode:'NG',classificationName:'music',sort:'date,asc',size:'100',startDateTime:now.toISOString().slice(0,19)+'Z'});
  if(period==='next7days')params.set('endDateTime',end.toISOString().slice(0,19)+'Z');
  if(genre!=='All genres')params.set('keyword',GENRES[genre]);
  const data=await getJson('https://app.ticketmaster.com/discovery/v2/events.json?'+params);
  return(data._embedded?.events||[]).map(event=>mapEvent(event,city));
 }));
 const succeeded=results.filter(x=>x.status==='fulfilled');
 if(!succeeded.length)return res.status(502).json({error:'Concert listings are temporarily unavailable.'});
 const seen=new Set(),events=succeeded.flatMap(x=>x.value).filter(e=>{if(seen.has(e.id))return false;seen.add(e.id);if(!e.date)return false;const date=new Date(e.date);return !Number.isNaN(date.getTime())&&date>=now&&(period!=='next7days'||date<=end);}).sort((a,b)=>new Date(a.date)-new Date(b.date));
 const payload={events,updatedAt:now.toISOString(),provider:'Ticketmaster Discovery API',scope,partial:succeeded.length!==cities.length};
 cacheSet(key,payload);return res.json(payload);
});
module.exports=router;
