const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('functions/search/api.js','utf8').replace('export async function onRequest','async function onRequest');
const req=(origin='https://blackline-cad.org')=>new Request('https://blackline-cad.org/search/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({q:'leonardo da vinci',category:'general',research:true})});
test('fallback returns sourced results without external navigation or user cookies',async()=>{
 const calls=[];const mock=async(url,opts)=>{calls.push({url:String(url),opts});return Response.json({pages:[{key:'Leonardo_da_Vinci',title:'Leonardo da Vinci',excerpt:'<span>Leonardo</span> was an artist.'}]})};
 const api=new Function('fetch',source+'\nreturn onRequest;')(mock);
 const response=await api({request:req(),env:{}}),data=await response.json();
 assert.equal(response.status,200);assert.equal(data.scope,'knowledge');assert.equal(data.results.length,2);
 assert.equal(data.results[0].content,'Leonardo was an artist.');
 assert.equal(response.headers.get('Cache-Control'),'no-store, private');
 assert.equal(calls.length,2);assert.ok(calls.every(c=>c.opts.redirect==='error'&&!c.opts.headers.Cookie));
 assert.equal((await api({request:req('https://other.example'),env:{}})).status,403);
});
test('local correction and local index do not use network',()=>{
 const js=fs.readFileSync('search/search.js','utf8'),html=fs.readFileSync('search/index.html','utf8');
 const part=js.slice(js.indexOf('const fold='),js.indexOf('function setTheme'));
 const api=new Function('location',part+'\nreturn {correction,localSearch};')({origin:'https://blackline-cad.org'});
 assert.equal(api.correction('leonardoo da vinci'),'Leonardo da vinci');
 assert.equal(api.correction('leonardo da vinci'),null);
 assert.equal(api.localSearch('fotogrametría')[0].url,'https://blackline-cad.org/reality/');
 assert.doesNotMatch(js+html,/duckduckgo/i);assert.match(js,/if\(\$\("localOnly"\)\.checked\)/);
});
