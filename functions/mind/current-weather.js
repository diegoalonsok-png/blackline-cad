/* Current observed temperature at a fixed public station. No user text or
 * history is passed to the weather provider. NOAA AWC METAR is an observation,
 * not a citywide prediction. See https://aviationweather.gov/data/api/ */
const STATION='SABE',URL='https://aviationweather.gov/api/data/metar?ids=SABE&format=json',SOURCE='https://aviationweather.gov/data/metar/?ids=SABE&decoded=yes';
const fresh=(t,now)=>Number.isFinite(t)&&t<=now+120000&&now-t<=7200000;
export function observation(rows,now=Date.now()){
 if(!Array.isArray(rows))return null;
 const valid=rows.filter(r=>r?.icaoId===STATION&&typeof r.temp==='number'&&Number.isFinite(r.temp)&&r.temp>=-80&&r.temp<=65&&typeof r.obsTime==='number'&&fresh(r.obsTime*1000,now)).sort((a,b)=>b.obsTime-a.obsTime);
 if(!valid.length)return null;const r=valid[0];return {city:'Buenos Aires',station:STATION,temperatureC:r.temp,observedAt:new Date(r.obsTime*1000).toISOString(),source:SOURCE};
}
export async function currentWeather(fetcher=fetch,now=Date.now()){
 try{const r=await fetcher(URL,{headers:{Accept:'application/json','User-Agent':'Blackline Mind METAR observations/1.0'},signal:AbortSignal.timeout(7000)});if(!r.ok||r.status===204)return null;return observation(await r.json(),now)}catch{return null}
}
const json=(o,status=200,cache='no-store')=>new Response(JSON.stringify(o),{status,headers:{'Content-Type':'application/json;charset=utf-8','Cache-Control':cache,'X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,waitUntil}){
 const u=new globalThis.URL(request.url);if(request.method!=='GET'||u.searchParams.get('city')!=='ba')return json({error:'unsupported'},400);
 const key=new Request(u.origin+'/mind/current-weather?city=ba'),cache=globalThis.caches?.default;
 try{const hit=await cache?.match(key);if(hit){const d=await hit.json();if(d.station===STATION&&fresh(Date.parse(d.observedAt),Date.now()))return json(d)}}catch{}
 const d=await currentWeather();if(!d)return json({error:'observation-unavailable'},503);
 if(cache&&waitUntil)waitUntil(cache.put(key,json(d,200,'public,max-age=60')).catch(()=>{}));return json(d)
}