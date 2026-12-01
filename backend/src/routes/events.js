const router = require('express').Router();
const https = require('https');

const cityMap = { Abuja:'Abuja', Lagos:'Lagos', 'Port Harcourt':'Port Harcourt', Accra:'Accra', Kano:'Kano', Ibadan:'Ibadan', Enugu:'Enugu', Jos:'Jos', 'Benin City':'Benin City' };
const genres = { Afrobeats:'Afrobeats', 'Hip-Hop':'Hip-Hop', 'R&B':'R&B', Pop:'Pop', Rock:'Rock', Jazz:'Jazz', Gospel:'Gospel', Electronic:'Electronic', 'World Music':'World' };
function getJson(url){return new Promise((resolve,reject)=>https.get(url,res=>{let body='';res.setEncoding('utf8');res.on('data',c=>body+=c);res.on('end',()=>{if(res.statusCode<200||res.statusCode>=300)return reject(new Error('Events provider returned '+res.statusCode));try{resolve(JSON.parse(body));}catch(e){reject(e);}});}).on('error',reject));}
router.get('/concerts',async(req,res)=>{
 const key=process.env.TICKETMASTER_API_KEY;
 if(!key)return res.status(503).json({error:'Concert listings provider is not configured yet.'});
 const city=cityMap[String(req.query.city||'Abuja')]||'Abuja';
 const genre=String(req.query.genre||'All genres');
 const period=String(req.query.period||'upcoming');
 const now=new Date(), week=new Date(now.getTime()-7*86400000);
 const start=period==='new'?week.toISOString().slice(0,10):now.toISOString().slice(0,10);
 const params=new URLSearchParams({apikey:key,city,countryCode:'NG',classificationName:'music',sort:'date,asc',size:'100',startDateTime:start+'T00:00:00Z'});
 if(genre!=='All genres'&&genres[genre])params.set('keyword',genres[genre]);
 const url='https://app.ticketmaster.com/discovery/v2/events.json?'+params;
 try{const data=await getJson(url);const raw=data._embedded?.events||[];const cutoff=new Date(now.getTime()+7*86400000);
 const items=raw.map(e=>{const venue=e._embedded?.venues?.[0];const date=e.dates?.start?.dateTime||e.dates?.start?.date;return{id:e.id,name:e.name,artist:e._embedded?.attractions?.map(a=>a.name).join(', ')||e.name,city:venue?.city?.name||city,venue:venue?.name||null,date,genre:e.classifications?.[0]?.genre?.name||null,status:e.dates?.status?.code||'confirmed',image:e.images?.find(i=>i.ratio==='16_9'&&i.width>600)?.url||e.images?.[0]?.url||null,ticketUrl:e.url||null,sourceUrl:e.url||null};});
 const filtered=items.filter(e=>period==='new'?new Date(e.date)>=week:new Date(e.date)>=now);
 res.json({events:filtered,updatedAt:new Date().toISOString(),provider:'Ticketmaster Discovery API'});
 }catch(err){res.status(502).json({error:'Concert listings are temporarily unavailable.'});}
});
module.exports=router;
