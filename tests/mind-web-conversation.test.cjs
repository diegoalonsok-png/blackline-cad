'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Mind web conversation uses only necessary public query and grounded web excerpts; no fake current facts',async()=>{
 const {liveIntent,answerLive,supportedText}=await import('../mind/live-facts.mjs');
 for(const q of ['Hola','Contame un chiste','dibujá una planta','Qué temperatura de color para un render','Redactá noticias de hoy','Cuánto custa mi proyecto hoy'])assert.equal(liveIntent(q),null,q);
 const q='Quién es el presidente actual de Argentina',i=liveIntent(q);assert.equal(i.kind,'search');
 const j=liveIntent('y cuándo asumió',[{q,liveQuery:i,text:'PRIVATE previous answer'}]);assert.equal(j.query,q+' — y cuándo asumió');
 assert.deepEqual(liveIntent('y si te fijas en internet',[{q,liveQuery:i}]),i);
 assert.equal(liveIntent('busca en internet mi DNI 12345678').kind,'private');
 assert.equal(liveIntent('y si te fijas en internet',[{q:'Mi dirección y DNI',text:'secret'}]).kind,'clarify');
 const results=[{kind:'web',url:'https://example.org/a',title:'A',content:'Un archivo público indica que el Palacio Barolo se inauguró en 1923.'},{kind:'web',url:'https://example.com/b',title:'B',content:'Una segunda referencia indica que el monumento se inauguró en 1923.'},{kind:'catalog',url:'https://example.net/c',title:'Catálogo',content:'Registro bibliográfico, no una fuente con una respuesta comprobada.'}];
 let calls=[];const answer={parts:[[{text:'Se inauguró en 1923.',ids:[1,2]}]]};
 const mock=(data=answer,scope='web',rows=results)=>async(u,o)=>{calls.push([u,JSON.parse(o.body)]);return {ok:true,json:async()=>u==='/search/api'?{scope,results:rows}:data}};
 const r=await answerLive(j,{fetcher:mock()});assert.equal(r.synthesis,true);assert.equal(r.sources.length,2);assert.equal(r.parts[0][0].ids.length,2);
 assert.equal(calls[0][1].q,j.query);assert.ok(!JSON.stringify(calls).includes('PRIVATE'));assert.equal(calls[1][0],'/search/overview');assert.equal(calls[1][1].purpose,'mind-web');assert.equal(calls[1][1].sources.length,2);
 for(const a of [{parts:[[{text:'En 2049.',ids:[1]}]]},{parts:[[{text:'Sin cita.',ids:[]}]]},{parts:[[{text:'Cita incorrecta.',ids:[3]}]]},{parts:[]}]){calls=[];const p=await answerLive(j,{fetcher:mock(a)});assert.equal(p.synthesis,undefined);assert.match(p.parts[0][0].text,/no una síntesis/);assert.doesNotMatch(p.parts.flat().map(x=>x.text).join(' '),/2049/);}
 calls=[];const catalog=await answerLive(j,{fetcher:mock(answer,'academic')});assert.equal(calls.length,1);assert.match(catalog.parts[0][0].text,/catálogo o índice/);
 calls=[];const privacy=await answerLive({kind:'private'},{fetcher:mock()});assert.equal(calls.length,0);assert.match(privacy.parts[0][0].text,/datos personales/);
 const actual=['The launch of the James Webb Space Telescope has been delayed after an incident that is currently under investigation, NASA officials say.','University of Arizona astronomers will help NASA’s James Webb Space Telescope peer deeper into the universe than any telescope in history. Webb successfully launched on Christmas Day.'];
 assert.equal(supportedText('The NASA James Webb Space Telescope launched on Christmas Day.',actual),true);
 assert.equal(supportedText('This mission was completed successfully.',actual),false);
 assert.equal(supportedText('Una conclusión sin apoyo.',actual),false);
 const unsupported=await answerLive(j,{fetcher:mock({parts:[[{text:'Se inauguró en 1923.',ids:[1]},{text:'La misión fue completada exitosamente.',ids:[1]}]]})});assert.equal(unsupported.synthesis,undefined);
 const unavailable=await answerLive(j,{fetcher:async()=>({ok:false})});assert.equal(unavailable.sources.length,0);assert.match(unavailable.parts[0][0].text,/No puedo confirmar/);
});