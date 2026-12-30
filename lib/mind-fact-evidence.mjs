// Public source reader for narrow stable facts, only on explicit Mind path.
import {stableFact} from './mind-fact-intent.mjs';
import {wiki,named,fold,topic} from './topic.mjs';
import {deepen} from './page-text.mjs';
const gov=url=>{try{return /(?:^|\.)(?:gov|gob|edu|ac|int)(?:\.[a-z]{2})?$/i.test(new URL(url).hostname)}catch{return false}};
const safe=url=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port}catch{return false}};
const future=/\b(?:previst[oa]|programad[oa]|se esperaba|se espera|iba a|planead[oa]|will|planned|scheduled|expected|would|targeted|retrasar[ií]a|anunci[oó] que)\b/i;
const year=/\b(?:1[0-9]{3}|20[0-9]{2})\b/;
const match={
 designer:/\b(?:diseñad[oa]s? por|proyectad[oa]s? por|designed by|architect(?:ure)? by|arquitect[oa]\s+[A-ZÁÉÍÓÚÑ][\p{L}-]+)\b/u,
 author:/\b(?:escrit[oa]s? por|written by|autor(?:a)? (?:del|de la|de los|de las)|author of|obra de\s+[A-ZÁÉÍÓÚÑ][\p{L}-]+)\b/u,
 founder:/\b(?:fundad[oa]s? por|founded by|fundador(?:a)?\s+[A-ZÁÉÍÓÚÑ][\p{L}-]+)\b/u,
 opening:/\b(?:inaugurad[oa]s?|inaugur[oó]|inauguraci[oó]n|opened|inaugurated)(?=$|[^\p{L}])/iu,
 launch:/\b(?:fue lanzad[oa]|lanzad[oa] con [eé]xito|lanz[oó] exitosamente|launched on|was launched|successfully launched)\b/i,
 publication:/\b(?:publicad[oa]s?|apareci[oó]|published|first edition|primera edici[oó]n)(?=$|[^\p{L}])/iu,
 definition:/\b(?:es|son|is|are)\b/i
};
const unit=s=>String(s||'').replace(/\u200b/g,'').replace(/\[cita requerida\]/gi,'').replace(/\s+/g,' ').trim();
const sentences=s=>String(s||'').replace(/\u200b/g,'').split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}¿¡])/u).map(unit).filter(x=>x.length>=24&&x.length<=420);
const aliases={telescopio:'telescope',espacial:'space',biblioteca:'library',nacional:'national',palacio:'palace',lanzamiento:'launch',edificio:'building',universidad:'university',historia:'history'};
const terms=s=>(fold(s).match(/[\p{L}\d]{3,}/gu)||[]).map(x=>aliases[x]||x);
const subjectHit=(f,s)=>{const a=terms(f.subject),b=terms(s).join(' ');return a.length&&a.filter(x=>b.includes(x)).length>=Math.ceil(a.length*.65)};
const dates=new Set(['opening','launch','publication']);
export function evidenceFor(f,row){
 if(!safe(row.url)||!subjectHit(f,row.title+' '+row.content)||!match[f.aspect])return null;
 const titleMatch=subjectHit(f,row.title),re=match[f.aspect];
 const L=sentences(row.content).map((s,i)=>({s,i,score:(subjectHit(f,s)?5:0)+(titleMatch?3:0)-i*.04})).filter(x=>re.test(x.s)&&(!dates.has(f.aspect)||year.test(x.s)&&!future.test(x.s))&&(titleMatch||subjectHit(f,x.s)));
 if(!L.length)return null;
 const hit=L.sort((a,b)=>b.score-a.score)[0].s;
 const event=dates.has(f.aspect)?hit.match(re):null,after=event?hit.slice(event.index,event.index+100).match(year):null;
 return {title:row.title,url:row.url,text:hit,source:row.source||'web-excerpt',...(after?{year:after[0]}:{})};
}
export async function publicFactEvidence(q,rows,lang,{signal,fetcher=fetch}={}){
 const f=stableFact(q);if(!f)return [];
 const candidates=(rows||[]).filter(x=>x.kind==='web'&&gov(x.url)&&safe(x.url)&&subjectHit(f,x.title+' '+x.content)).slice(0,5);
 // Only provider-found official/academic results enter the page reader.
 // No client-supplied URL or arbitrary network address is accepted here.
 const pages=deepen(candidates,t=>Promise.resolve(t.map(s=>evidenceFor(f,{url:'https://example.org/',title:f.subject,content:s})?0.98:0.15)),{signal,top:3,keep:2,get:fetcher}).catch(()=>candidates);
 const host=(lang==='en'?'en':'es')+'.wikipedia.org',properties={action:'query',redirects:'1',prop:'extracts|info|pageprops',explaintext:'1',exsentences:'10',inprop:'url'};
 const encyclopedia=(async()=>{let d=await wiki(host,{...properties,titles:f.subject},signal,fetcher),p=d.query?.pages?.[0];if(!p?.extract||!p.fullurl||p.pageprops?.disambiguation!==undefined||named(f.subject,p.title)<.6){const found=await topic(f.subject,lang,{signal,fetcher}),e=found.entity;if(!e||!named(f.subject,e.title))return null;d=await wiki(e.lang+'.wikipedia.org',{...properties,titles:e.title},signal,fetcher);p=d.query?.pages?.[0]}if(!p?.extract||!p.fullurl||p.pageprops?.disambiguation!==undefined)return null;return evidenceFor(f,{title:p.title,url:p.fullurl,content:p.extract.slice(0,45000),source:'encyclopedia'})})().catch(()=>null);
 const [web,enc]=await Promise.all([pages,encyclopedia]);const E=web.map(x=>evidenceFor(f,{...x,source:x.read?'institution-page':'institution-excerpt'})).filter(Boolean);
 // Do not accept unrelated commercial snippets as asserted facts. One
 // institutional excerpt and/or an explicitly labelled encyclopedia source.
 if(enc)E.push(enc);return E.slice(0,4);
}
