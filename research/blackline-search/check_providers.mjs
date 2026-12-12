// Manual or branch-only connectivity check. Public test phrase, no traffic replay.
const q = 'arquitectura brutalista Buenos Aires';
const checks = [
  ['purili','https://puri.li/api/search',{q,page:1}],
  ['mwmbl','https://api.mwmbl.org/api/v2/search/?q='+encodeURIComponent(q)],
  ['searchia','https://api.searchia.com/',{query:q,type:'web',page:0}]
];
for(const [name,url,body] of checks){
 const start=Date.now();
 try{
   const response=await fetch(url,{method:body?'POST':'GET',redirect:'manual',signal:AbortSignal.timeout(5000),
     headers:{'User-Agent':'BlacklineSearch/1.1 (+https://blackline-cad.org/search/)','Accept':'application/json',...(body?{'Content-Type':'application/json'}:{})},
     body:body?JSON.stringify(body):undefined});
   const d=response.ok?await response.json():{};
   const rows=d.results?.web?.results??d.results??(Array.isArray(d)?d:[]);
   console.log(name,response.status,Date.now()-start,rows.length,Object.keys(rows[0]||{}),rows.slice(0,4).map(r=>new URL(r.url).hostname));
 }catch(e){ console.log(name,e.name); }
}
