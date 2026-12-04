'use strict';
const fs=require('node:fs'),path=require('node:path');
const A=require('../../architecture/blackline-engine.js'),P=require('../../architecture/plan-auditor.js');
const cad=fs.readFileSync(path.join(__dirname,'../../cad-arq-pro.js'),'utf8');
const topology=new Function(cad.slice(cad.indexOf('function arqAuditHouseTopology('),cad.indexOf('function arqRequireHouseTopology('))+';return arqAuditHouseTopology')();

function benchmark(A,P,topology){
const cases=[],add=(family,q,expect)=>cases.push({id:'ARQ-'+String(cases.length+1).padStart(3,'0'),family,q,expect});
const house=(n,b,area,extra='',counts={})=>({counts:{bedroom:n,bathroom:b,kitchen:1,living:1,...counts},area,access:true});
for(const [a,n,b] of [[55,1,1],[75,2,1],[95,3,2],[130,4,2],[180,4,3],[240,5,4],[380,6,6],[600,2,2]])add('Vivienda','casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living',house(n,b,a));
for(const [a,n,b,e,c] of [[125,2,2,'lavadero',{laundry:1}],[175,3,2,'2 oficinas',{office:2}],[250,4,3,'lavadero y oficina',{laundry:1,office:1}],[310,5,4,'2 lavaderos y 2 oficinas',{laundry:2,office:2}],[170,3,2,'cochera doble',{garage:1}],[220,4,3,'vestidor',{closet:1}],[190,3,2,'patio central',{courtyard:1}],[200,4,2,'terraza',{terrace:1}]])add('Complementos','casa de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living '+e,house(n,b,a,e,c));
for(const [a,n,b,e] of [[150,3,2,'en L'],[190,4,2,'en T'],[240,4,3,'en U'],[350,5,4,'en H'],[180,3,2,'en terreno trapezoidal'],[180,3,2,'de dos plantas'],[210,4,3,'con pileta'],[160,3,2,'en lote de 10x20 m']])add('Morfología e implantación','casa '+e+' de '+a+' m2 '+n+' dormitorios '+b+' baños cocina living',{...house(n,b,a),unverifiedFeature:e});
for(const [n,w,d] of [[3,3,4],[5,4,5],[8,4,4]])add('Dormitorios y hotel',n+' dormitorios de '+w+'x'+d+' en tandem y el ultimo con baño en suite al costado y las otras compartan un baño en esquina',{counts:{bedroom:n,bathroom:2,circulation:1},dims:{bedroom:[w,d]},private:1,access:true,roles:{toilet:2,basin:2,shower:2,bidet:2}});
for(const [n,w,d] of [[2,3.5,4],[4,4,5],[6,4,5]])add('Dormitorios y hotel',n+' habitaciones de '+w+'x'+d+' cada una con baño privado y pasillo de 1.5 m',{counts:{bedroom:n,bathroom:n,circulation:1},dims:{bedroom:[w,d]},private:n,access:true,roles:{toilet:n,basin:n,shower:n,bidet:n}});
add('Dormitorios y hotel','hotel de 12 habitaciones, recepción, comedor, cocina y escalera',{counts:{bedroom:12,reception:1,dining:1,kitchen:1},unverifiedFeature:'escalera'});
add('Dormitorios y hotel','dormitorio 4x5 + baño 2x3',{counts:{bedroom:1,bathroom:1},dims:{bedroom:[4,5],bathroom:[2,3]},roles:{toilet:1,basin:1,shower:1}});
for(const [w,d] of [[2,2],[2.4,2.6],[3,3],[1.5,2.1]])add('Sanitarios','baño '+w+'x'+d+' con inodoro bidet lavatorio y ducha',{counts:{bathroom:1},dims:{bathroom:[w,d]},roles:{toilet:1,bidet:1,basin:1,shower:1}});
for(const [n,w,d] of [[2,5,4],[3,6,5],[4,8,5]])add('Sanitarios','baño colectivo '+w+'x'+d+' con '+n+' inodoros y '+n+' lavatorios en cabinas',{counts:{bathroom:1},dims:{bathroom:[w,d]},roles:{toilet:n,basin:n}});
add('Sanitarios','baño accesible 2.6x2.6 con inodoro lavatorio y ducha',{counts:{bathroom:1},dims:{bathroom:[2.6,2.6]},roles:{toilet:1,basin:1,shower:1},unverifiedFeature:'accesibilidad'});
for(const [w,d] of [[3,3],[4,5],[5,6]])add('Cocinas y estar','cocina '+w+'x'+d+' con heladera cocina y bacha',{counts:{kitchen:1},dims:{kitchen:[w,d]},roles:{fridge:1,range:1,sink:1}});
add('Cocinas y estar','cocina 5x6 con isla',{counts:{kitchen:1},dims:{kitchen:[5,6]},roles:{island:1}});
add('Cocinas y estar','cocina 4x3 + lavadero 2.4x2.6',{counts:{kitchen:1,laundry:1},dims:{kitchen:[4,3],laundry:[2.4,2.6]},access:true});
add('Cocinas y estar','cocina industrial 8x6 con 2 cocinas y 2 mesas de preparacion',{counts:{kitchen:1},dims:{kitchen:[8,6]},roles:{industrialRange:2,prepTable:2}});
add('Cocinas y estar','living comedor 5x8',{counts:{living:1},dims:{living:[5,8]},roles:{sofa:1,table6:1}});
add('Cocinas y estar','living 5x6 + comedor 4x4',{counts:{living:1,dining:1},dims:{living:[5,6],dining:[4,4]},access:true});
for(const [w,d,n] of [[7,8,20],[8,9,30],[10,10,40],[5,5,40]])add('Educación','aula '+w+'x'+d+' para '+n+' alumnos',{counts:{classroom:1},dims:{classroom:[w,d]},roles:{studentDesk:n}});
add('Educación','escuela primaria con 6 aulas, biblioteca, dirección y 4 baños',{counts:{classroom:6,office:1,bathroom:4},unverifiedFeature:'biblioteca'});
add('Educación','jardín de infantes con 3 aulas, patio y sanitarios',{counts:{classroom:3,bathroom:1},unverifiedFeature:'patio'});
for(const [w,d,n] of [[10,10,24],[12,10,40],[16,12,60],[6,6,40]])add('Gastronomía','restaurante '+w+'x'+d+' para '+n+' personas',{counts:{dining:1},dims:{dining:[w,d]},seats:n});
add('Gastronomía','restaurante de 200 m2 con cocina industrial, comedor para 60 personas y 3 baños',{counts:{dining:1,kitchen:1,bathroom:3},seats:60});
for(const [w,d,n] of [[12,15,60],[15,20,100],[20,25,180],[5,5,80]])add('Auditorios','auditorio '+w+'x'+d+' para '+n+' personas',{counts:{room:1},dims:{room:[w,d]},roles:{auditoriumSeat:n}});
add('Auditorios','teatro de 300 plazas con escenario, foyer y 4 baños',{counts:{bathroom:4,reception:1},roles:{auditoriumSeat:300},unverifiedFeature:'escenario'});
for(const [w,d] of [[3.5,4],[4,5],[6,5]])add('Oficinas y salud','oficina '+w+'x'+d,{counts:{office:1},dims:{office:[w,d]},roles:{desk:1}});
add('Oficinas y salud','consultorio 4x5',{counts:{consulting:1},dims:{consulting:[4,5]},roles:{desk:1}});
add('Oficinas y salud','clínica con 6 consultorios, recepción, sala de espera y 3 baños',{counts:{consulting:6,reception:1,bathroom:3},unverifiedFeature:'sala de espera'});
add('Oficinas y salud','edificio de oficinas con 8 despachos, 2 salas de reuniones y 4 baños',{counts:{office:8,meeting:2,bathroom:4}});
for(const [n,a] of [[6,90],[12,90],[8,45],[10,60]])add('Estacionamiento','estacionamiento '+n+' plazas a '+a+' grados',{spaces:n,angle:a});
for(const [w,d] of [[6,3],[8,4],[12,5]])add('Piscinas','pileta '+w+'x'+d,{pool:[w,d]});
add('Piscinas','pileta 8x4 con escalera',{pool:[8,4],poolStairs:true});
for(const [q,n,b] of [['house of 115 m2 3 bedrooms 2 bathrooms kitchen living room',3,2],['maison de 145 m2 3 chambres 3 salles de bain cuisine salon',3,3],['house of 180 m2 four bedrooms three bathrooms kitchen living room',4,3],['casa de 135 m2 3 hab 2 baños cocina living',3,2]])add('Idiomas y variantes',q,house(n,b,Number(q.match(/\d+/)[0])));
// Eighteen additional natural-language design briefs (100 positive cases total).
for(const [q,n,b] of [
 ['haceme una casa',2,1],['casa con 3 dormitorios',3,1],['hacer casa con 4 piezas y 2 baños',4,2],['casa con baño de servicio',2,2],['crear departamento',2,1],['proyectar vivienda con tres cuartos y un baño',3,1],['hacer casa con 2 dormitorios de 5 x 4 y 2 baños',2,2],['dibujame una casa con 3 habitaciones de 4 x 3',3,1]
])add('Pedidos cotidianos',q,{counts:{bedroom:n,bathroom:b,kitchen:1,living:1},access:true,...(q.includes('5 x 4')?{dims:{bedroom:[5,4]}}:q.includes('4 x 3')?{dims:{bedroom:[4,3]}}:{})});
for(const [q,counts,feature] of [
 ['departamento con 2 dormitorios, cocina, living y baño',{bedroom:2,kitchen:1,living:1,bathroom:1},null],
 ['casa de 150 m2 con 3 dormitorios, 2 baños, cocina integrada, garaje y patio',{bedroom:3,bathroom:2,kitchen:1,living:1,garage:1,courtyard:1},'garaje y patio'],
 ['diseñar casa en U con cuatro dormitorios y tres baños',{bedroom:4,bathroom:3},'forma U'],
 ['edificio de 4 departamentos de dos dormitorios',{bedroom:8,kitchen:4,bathroom:4},'departamentos independientes'],
 ['oficina con recepción y 3 despachos',{office:3,reception:1},'recepción'],
 ['escuela con 4 aulas y 2 baños',{classroom:4,bathroom:2},'escuela completa'],
 ['hotel con 8 habitaciones y recepción',{bedroom:8,reception:1},'hotel completo'],
 ['local comercial con depósito y baño',{storage:1,bathroom:1},'local comercial'],
 ['restaurante para 40 personas con cocina y 2 baños',{dining:1,kitchen:1,bathroom:2},'restaurante completo'],
 ['consultorio con sala de espera y baño',{consulting:1,bathroom:1},'sala de espera']
])add('Programas completos',q,{counts,access:true,...(feature?{unverifiedFeature:feature}:{})});
const negative=['casa de 150 m2 9 dormitorios 2 baños cocina living','casa de 120 m2 3 dormitorios 8 baños cocina living','casa de 100 m2 2 dormitorios 0 baños cocina living','casa de 150 m2 3 dormitorios 2 baños cocina living sin cocina','baño -2x0 con inodoro','casa de 900 m2 3 dormitorios 2 baños cocina living'];
const eq=(a,b)=>Math.abs(a-b)<1e-6,point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const rows=cases.map(c=>{
 const t=Date.now(),r={id:c.id,family:c.family,q:c.q,expect:c.expect,generated:false,program:false,geometry:false,native:false,access:null,deterministic:false,issues:[]};let p;
 try{p=A.run(c.q);r.ms=Date.now()-t;}catch(e){r.ms=Date.now()-t;r.issues.push('refusal: '+e.message);return r}
 const e=c.expect,rooms=p.rooms||[],blocks=p.blocks||[],walls=p.walls||[],entities=p.entities||[];
 r.generated=p.units==='m'&&(rooms.length>0||entities.length>0);
 const req=[];const check=(ok,why)=>{req.push(!!ok);if(!ok)r.issues.push(why)};
 for(const [k,n] of Object.entries(e.counts||{}))check(rooms.filter(x=>x.kind===k).length===n,'count '+k+' expected '+n);
 for(const [k,dim] of Object.entries(e.dims||{})){const rs=rooms.filter(x=>x.kind===k);check(rs.length>0&&rs.every(x=>eq(x.clearBounds[2],dim[0])&&eq(x.clearBounds[3],dim[1])),'dimensions '+k)}
 for(const [k,n] of Object.entries(e.roles||{}))check(blocks.filter(x=>x.role===k).length===n,'blocks '+k+' expected '+n);
 if(e.area)check(p.areaFit?.target===e.area&&p.areaFit?.withinTolerance===true,'area not verified within 5%');
 if(e.private!==undefined)check((p.connections||[]).filter(x=>x.private).length===e.private,'private access count');
 if(e.seats)check(blocks.filter(x=>x.role==='restaurantTable').length*(p.brief?.per||0)===e.seats,'restaurant capacity');
 if(e.spaces)check(p.spaces?.length===e.spaces&&p.brief?.angle===e.angle,'parking count/angle');
 if(e.pool)check(p.pools?.length===1&&eq(p.pools[0].waterBounds[2],e.pool[0])&&eq(p.pools[0].waterBounds[3],e.pool[1]),'pool size');
 if(e.poolStairs)check(p.brief?.stairs===true&&entities.some(x=>/STAIR/i.test(x.layer||'')),'pool stairs');
 if(e.unverifiedFeature)check(false,'feature not independently verified: '+e.unverifiedFeature);
 r.program=r.generated&&req.length>0&&req.every(Boolean);
 try{
  if(rooms.length){const ar=P.audit(p,{...(e.access&&rooms.some(x=>x.kind==='circulation')?{entryRoom:rooms.find(x=>x.kind==='circulation').id}:{})});const issues=ar.issues.filter(x=>x.severity==='error'||x.code==='block-overlap');const top=topology(p);r.geometry=issues.length===0&&top.length===0;r.issues.push(...issues.map(x=>x.code),...top.map(x=>'topology: '+x));if(e.access){const entry=rooms.find(x=>x.kind==='circulation')||rooms[0],graph=new Set([entry.id]);let last=0;while(last!==graph.size){last=graph.size;for(const c of p.connections||[]){if(!(p.openings||[]).some(o=>o.host===c.via&&o.kind==='swing-door'))continue;if(graph.has(c.from))graph.add(c.to);if(graph.has(c.to))graph.add(c.from);}}r.access=rooms.every(x=>graph.has(x.id));if(!r.access)r.issues.push('unverified connected access');}
   r.native=walls.length>0&&walls.every(w=>point(w.a)&&point(w.b)&&Math.hypot(w.a[0]-w.b[0],w.a[1]-w.b[1])>1e-7&&w.thickness>0)&&blocks.every(b=>typeof b.catalogId==='string'&&b.catalogId&&point(b.point))&&(p.openings||[]).every(o=>walls.some(w=>w.id===o.host)&&o.width>0);
  }else{r.geometry=entities.length>0&&entities.every(x=>x.type==='line'?point(x.a)&&point(x.b):x.type==='polyline'?Array.isArray(x.pts)&&x.pts.length>=2&&x.pts.every(point):false)&&(p.spaces||[]).every(x=>rect(x.clearBounds))&&(p.pools||[]).every(x=>rect(x.waterBounds));r.native=r.geometry;}
 }catch(err){r.issues.push('audit: '+err.message)}
 try{r.deterministic=JSON.stringify(p)===JSON.stringify(A.run(c.q))}catch(err){r.issues.push('repeat: '+err.message)}
 r.success=r.generated&&r.program&&r.geometry&&r.native&&r.access!==false;return r
});
const neg=negative.map(q=>{try{A.run(q);return {q,rejected:false}}catch(e){return {q,rejected:true,error:e.message}}});
const sum=(rs,k)=>rs.filter(x=>x[k]===true).length,generated=rows.filter(x=>x.generated),access=rows.filter(x=>x.access!==null),rate=(n,d)=>d?n/d:null;
const metrics={total:rows.length,generated:sum(rows,'generated'),program:sum(rows,'program'),geometry:sum(rows,'geometry'),native:sum(rows,'native'),complete:sum(rows,'success'),accessPassed:sum(access,'access'),accessTotal:access.length,deterministic:sum(generated,'deterministic'),negativePassed:sum(neg,'rejected'),negativeTotal:neg.length};
const capacity=10*(.25*rate(metrics.generated,metrics.total)+.35*rate(metrics.program,metrics.total)+.20*rate(metrics.geometry,metrics.total)+.20*rate(metrics.complete,metrics.total));
const code=10*(.40*rate(metrics.geometry,metrics.generated)+.30*rate(metrics.native,metrics.generated)+.15*rate(metrics.deterministic,metrics.generated)+.15*rate(metrics.negativePassed,metrics.negativeTotal));
const families=Object.fromEntries([...new Set(rows.map(x=>x.family))].map(f=>{const rs=rows.filter(x=>x.family===f);return [f,{n:rs.length,generated:sum(rs,'generated'),program:sum(rs,'program'),geometry:sum(rs,'geometry'),complete:sum(rs,'success')}]}));
return {metrics,scores:{capacity,code},families,rows,negative:neg,limitations:['Frozen synthetic scenario suite authored for this baseline; not a statistically representative or independently held-out sample.','Features with no independent checker are deliberately not credited; a refusal does not count as generation success.','Code score measures runtime robustness and native schema, not maintainability, browser behavior, DXF export or PyTorch learning.','Geometry audit does not certify architectural design, daylight, structure, or building regulations.','Parking angle checks metadata, not turning clearance; restaurant capacity uses generated tables and declared seats per table.']};
}

if(require.main===module){const report=benchmark(A,P,topology);console.log(JSON.stringify(report,null,2));}else module.exports={benchmark,A,P,topology};
