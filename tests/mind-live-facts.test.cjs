const test=require('node:test'),assert=require('node:assert/strict');
test('Mind current facts recognizes exact Spanish typo and follow-up, asks ambiguous city, leaves architecture alone',async()=>{
 const {liveIntent,answerLive}=await import('../mind/live-facts.mjs');const q='Que hora es en bs as y que temperatura es',i=liveIntent(q);
 assert.deepEqual([i.city,i.time,i.weather],['ba',true,true]);assert.deepEqual(liveIntent('y si te fijas en internet',[{q,liveQuery:i}]),i);assert.deepEqual(liveIntent('y si te fijas en internet',[{q,text:'No live access'}]),i);
 assert.equal(liveIntent('que hora es en Córdoba').kind,'clarifyCity');assert.equal(liveIntent('hora actual en Buenos Aires y Madrid').kind,'clarifyCity');assert.equal(liveIntent('que temperatura de color uso en el render'),null);
 const ts=Date.parse('2026-12-30T03:10:00Z'),url='https://aviationweather.gov/data/metar/?ids=SABE&decoded=yes',resp=(temperatureC,observedAt)=>({ok:true,json:async()=>({station:'SABE',source:url,temperatureC,observedAt})});
 let calls=[];const result=await answerLive(i,{now:()=>ts,fetcher:async(u)=>{calls.push(u);return resp(26,'2026-12-30T03:00:00Z')}});
 const text=result.parts.flat().map(x=>x.text).join(' ');assert.match(text,/00:10/);assert.match(text,/26 °C/);assert.match(text,/Aeroparque/);assert.equal(result.sources[0].url,url);assert.deepEqual(calls,['/mind/current-weather?city=ba']);
 for(const [temp,obs] of [[19,'2026-12-30T03:05:00Z'],[0,'2026-12-30T03:00:00Z']])assert.match((await answerLive(i,{now:()=>ts,fetcher:async()=>resp(temp,obs)})).parts.flat().map(x=>x.text).join(' '),new RegExp(temp+' °C'));
 const fail=await answerLive(i,{now:()=>ts,fetcher:async()=>resp(26,'2026-12-29T20:00:00Z')});assert.match(fail.parts.flat().map(x=>x.text).join(' '),/No pude verificar/);assert.doesNotMatch(fail.parts.flat().map(x=>x.text).join(' '),/26 °C/);assert.equal(fail.sources.length,0);
 const missing=await answerLive(i,{now:()=>ts,fetcher:async()=>{throw Error('offline')}});assert.match(missing.parts.flat().map(x=>x.text).join(' '),/00:10.*No pude verificar/);
 assert.equal(liveIntent('busca en internet el Palacio Barolo').query,'el Palacio Barolo');
 const generic=liveIntent('y si te fijas en internet',[{q:'quien diseñó el Palacio Barolo'}]);assert.equal(generic.query,'quien diseñó el Palacio Barolo');let sent;const search=await answerLive(generic,{fetcher:async(u,o)=>{sent??=JSON.parse(o.body);return {ok:true,json:async()=>({results:[{url:'https://example.org/source',title:'Source',content:'Retrieved snippet'}]})}}});assert.deepEqual(sent,{q:generic.query,lang:'es',category:'general',research:true,mindFactQuery:generic.fact.question});assert.equal(search.sources.length,1);assert.match(search.parts[0][0].text,/no una síntesis/);
});
test('NOAA observation service uses fresh station report and never accepts stale, null or mismatched data',async()=>{
 const {currentWeather,observation}=await import('../functions/mind/current-weather.js');const now=Date.parse('2026-12-30T03:10:00Z'),row={icaoId:'SABE',temp:26,obsTime:Date.parse('2026-12-30T03:00:00Z')/1000};
 assert.equal(observation([row],now).temperatureC,26);assert.equal(observation([{...row,temp:0}],now).temperatureC,0);
 for(const r of [{...row,temp:null},{...row,icaoId:'SAEZ'},{...row,obsTime:row.obsTime-3*3600},{...row,obsTime:row.obsTime+3600}])assert.equal(observation([r],now),null);assert.equal(await currentWeather(async()=>{throw Error('offline')},now),null);
 const live=await currentWeather(async(u)=>{assert.match(u,/aviationweather.gov\/api\/data\/metar\?ids=SABE/);return {ok:true,json:async()=>[row]}},now);assert.equal(live.observedAt,'2026-12-30T03:00:00.000Z')
});

test('Cloudflare route explicitly includes the Mind current weather endpoint',()=>{const r=JSON.parse(require('node:fs').readFileSync('_routes.json','utf8'));assert.ok(r.include.includes('/mind/current-weather'))});
