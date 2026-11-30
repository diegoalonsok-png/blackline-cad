// Reproducible diagnostic practice; unsupported briefs are recorded, not counted as successes.
const A=require('../architecture/blackline-engine.js');
const rows=[];
function exercise(q,expected={}){
 const r={q,expected};
 try{
  const p=A.run(q), rooms=p.rooms||[],walls=p.walls||[],openings=p.openings||[];
  const counts=Object.fromEntries(['bedroom','bathroom','kitchen','living','laundry','office','circulation'].map(k=>[k,rooms.filter(x=>x.kind===k).length]));
  const ids=new Set(walls.map(w=>w.id));
  const issues=[];
  for(const [k,n] of Object.entries(expected.counts||{}))if(counts[k]!==n)issues.push(k+' count');
  if(expected.area!==undefined&&p.areaFit?.target!==expected.area)issues.push('missing area target');
  if(openings.some(o=>!ids.has(o.host)))issues.push('orphan opening');
  if(!walls.length&&!(p.entities||[]).length)issues.push('no geometry');
  if(expected.integrated!==undefined&&p.brief?.request?.integrated!==expected.integrated)issues.push('integration lost');
  if(expected.unsupported)issues.push('previously unsupported requirement: verify independently');
  r.status=issues.length?'review':p.areaFit&&!p.areaFit.withinTolerance?'outside-area':'generated';
  Object.assign(r,{counts,areaFit:p.areaFit||null,walls:walls.length,openings:openings.length,blocks:p.blocks?.length||0,issues});
 }catch(e){r.status='rejected';r.error=e.message;}
 rows.push(r);
}
for(const area of [30,45,60,75,90,100,120,150,180,200,250])
 for(const b of [1,2,3,4,5,6])for(const n of [1,2,3])for(const integrated of [false,true])
  exercise('casa de '+area+' m2 '+b+' dormitorios '+n+' baños cocina '+(integrated?'integrada':'independiente')+' living',{area,counts:{bedroom:b,bathroom:n,kitchen:integrated?0:1,living:1},integrated});
const extras=[['lavadero',{laundry:1}],['oficina',{office:1}],['lavadero y oficina',{laundry:1,office:1}],['2 lavaderos',{laundry:2}],['2 oficinas',{office:2}],...['en L','en U','en T','terreno irregular','cochera','pileta','dos plantas','1 en suite','dormitorios de 4 x 5 m'].map(x=>[x,null])];
for(const area of [45,60,75,90,120,150,200])for(const [extra,counts] of extras)
 exercise('casa de '+area+' m2 2 dormitorios 2 baños cocina integrada living '+extra,{area,counts:{bedroom:2,bathroom:2,...counts},integrated:true,unsupported:counts===null});
for(const q of ['baño de 2 x 3 m con ducha y bidet','cocina de 3 x 4 m','habitacion de 4 x 5 m','oficinas x 5 de 4 x 5 m','aulas en set x 3 de 7 x 8 m','consultorios x 4 de 4 x 5 m','cocinas x 3 de 4 x 5 m','lavaderos en tándem de 3 de 3 x 4 m','depósitos x 5 de 3 x 4 m','classrooms x 4 of 7 by 8 m','vestidores x 3 de 3 x 4 m','locales x 3 de 5 x 8 m','pileta 8 x 4','cocheras x 6 de 2,5 x 5','4 habitaciones en tandem de 3 x 4 m la ultima con un baño al costado y las restantes compartan un baño','casa de 90 m2 2 dormitorios 2 baños cocina integrada living lavadero y oficina','casa de 120 m2 monoambiente'])exercise(q);
const summary=rows.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{});
console.log(JSON.stringify({total:rows.length,summary,...(process.argv.includes('--details')?{rows}:{})},null,2));
