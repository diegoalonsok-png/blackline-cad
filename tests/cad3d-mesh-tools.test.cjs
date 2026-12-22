'use strict';
/* Geometría de mallas y superficies contra valores exactos. Run: node --test tests/cad3d-mesh-tools.test.cjs */
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../cad3d-mesh-tools.js');const M=globalThis.CAD3DMeshTools;
const near=(a,b,e=1e-6,m)=>assert.ok(Math.abs(a-b)<=e,(m||'')+' '+a+' ≠ '+b);
const sq=(w,d)=>[[0,0],[w,0],[w,d],[0,d]],prism=(p,h)=>M.sweep(p,[[0,0,0],[0,0,h]]);
const ell=[[0,0],[3,0],[3,1],[1,1],[1,3],[0,3]];
test('sweep recto: volumen = área × largo, también con perfil cóncavo',()=>{near(M.volume(prism(sq(2,3),4)),24);near(M.volume(prism(ell,2)),10);assert.ok(M.closed(prism(ell,2)));});
test('sweep quebrado con ingletes conserva sección × longitud del eje cuando el perfil es centrado',()=>{
 const p=[[-.1,-.2],[.1,-.2],[.1,.2],[-.1,.2]],t=M.sweep(p,[[0,0,0],[5,0,0],[5,4,0],[8,4,0]]);assert.ok(M.closed(t));near(M.volume(t),.08*12,1e-9);
 const ring=M.sweep(p,[[0,0,0],[5,0,0],[5,4,0],[0,4,0]],true);assert.ok(M.closed(ring));near(M.volume(ring),.08*18,1e-9);
 const z=t.filter((_,i)=>i%3===2);near(Math.max(...z),.2);near(Math.min(...z),-.2);
 assert.throws(()=>M.sweep([[-2,-2],[2,-2],[2,2],[-2,2]],[[0,0,0],[1,0,0],[1,1,0],[2,1,0]]),/ancho/);
});
test('vaciado de cualquier prisma recto',()=>{const t=M.shell(sq(4,3),2.5,.2);assert.ok(M.closed(t));near(M.volume(t),30-3.6*2.6*2.3,1e-9);const l=M.shell(ell,2,.1);assert.ok(M.closed(l));near(M.volume(l),10-(2.8*.8+.8*2)*1.9,1e-9);assert.throws(()=>M.shell(ell,2,.6));});
test('desfase de contorno',()=>{const q=M.offset2(sq(4,2),.5);near(q[0][0],.5);near(q[2][1],1.5);const o=M.offset2(sq(4,2),-1);near(o[2][0],5);assert.throws(()=>M.offset2(sq(4,2),1.2));});
test('superficies: reglada, tabulada, de revolución y de Coons',()=>{
 near(M.area(M.ruled([[0,0,0],[4,0,0]],[[4,3,0],[0,3,0]])),12,1e-9);near(M.area(M.tabulated([[0,0,0],[2,0,0]],[0,0,3])),6);
 near(M.area(M.revolved([[1,0,0],[1,0,2]],[0,0,0],[0,0,1],360)),4*Math.PI,.02);
 near(M.area(M.coons([[[0,0,0],[4,0,0]],[[4,3,0],[0,3,0]],[[4,0,0],[4,3,0]],[[0,3,0],[0,0,0]]])),12,1e-9);
 const s=M.coons([[[0,0,0],[4,0,0]],[[4,0,0],[4,4,2]],[[4,4,2],[0,4,0]],[[0,4,0],[0,0,0]]],10);assert.equal(M.loops(s).length,1);assert.throws(()=>M.coons([[[0,0,0],[1,0,0]],[[5,5,5],[6,6,6]],[[0,1,0],[1,1,0]],[[0,0,0],[0,1,0]]]));
});
test('parche, tapa y espesor dan sólidos cerrados con volumen exacto',()=>{
 near(M.area(M.patch(ell.map(p=>[p[0],p[1],2]))),5);const s=M.thicken(M.patch(ell.map(p=>[...p,0])),.3);assert.ok(M.closed(s));near(M.volume(s),1.5,1e-9);const down=M.thicken(M.patch(ell.map(p=>[...p,0])),-.3);near(M.volume(down),1.5,1e-9);
 const tube=M.tabulated(ell.map(p=>[...p,0]),[0,0,2],true);assert.ok(!M.closed(tube));const c=M.orient(M.cap(tube));assert.ok(M.closed(c));near(M.volume(c),10,1e-9);
});
test('subdivisión: el refinado conserva área y volumen; el suavizado los reduce sin abrir la malla',()=>{
 const b=prism(sq(2,2),2),r=M.refine(b,false),s=M.refine(b,true);assert.equal(r.length,b.length*4);near(M.volume(r),8);near(M.area(r),24);assert.ok(M.closed(s)&&M.volume(s)<8&&M.volume(s)>3);
});
test('componentes, caras, aristas y bordes',()=>{
 const b=prism(sq(2,2),2),far=b.map((v,i)=>i%3?v:v+10);assert.equal(M.parts(b.concat(far)).length,2);assert.equal(M.faces(b).length,6);assert.equal(M.creases(b).length,12);assert.equal(M.loops(b).length,0);near(M.creases(b).reduce((s,c)=>s+M.length(c.points,c.closed),0),24);
 assert.ok(M.volume(M.orient(M.flip(b)))>0);
});
test('desfase de superficie: un cubo desfasado sigue siendo cubo',()=>{near(M.volume(M.offset(prism(sq(2,2),2),.5)),27,.6);});
test('curvas: hélice, spline, unión y alargue',()=>{
 near(M.length(M.helix(1,1,3,2)),Math.hypot(4*Math.PI,3),.02);const p=[[0,0,0],[1,2,0],[3,1,1],[4,0,0]],s=M.spline(p);for(const q of p)assert.ok(s.some(v=>Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2])<1e-9),'pasa por los puntos dados');
 const j=M.join([[[0,0,0],[1,0,0]],[[1,1,0],[1,0,0]],[[1,1,0],[0,0,0]]]);assert.ok(j.closed);assert.equal(j.points.length,3);assert.throws(()=>M.join([[[0,0,0],[1,0,0]],[[5,0,0],[6,0,0]]]));
 near(M.length(M.lengthen([[0,0,0],[3,0,0]],2)),5);near(M.length(M.lengthen([[0,0,0],[3,0,0],[3,3,0]],-4)),2);
});
test('proyección vertical sobre una superficie',()=>{const r=M.ruled([[0,0,0],[4,0,0]],[[0,4,4],[4,4,4]]);const d=M.drape([[1,1,9],[1,3,9]],r,.5);assert.ok(d.length>=5);for(const p of d)near(p[2],p[1],1e-6);});
test('posición solar en casos conocidos',()=>{
 // Equinoccio de marzo de 2026 (20/3 14:46 UTC): declinación ≈ 0 → en el ecuador el sol pasa por el cenit.
 let best=-90;for(let m=0;m<1440;m+=1)best=Math.max(best,M.sun(0,0,Date.UTC(2026,2,20,0,m)).elevation);near(best,90,.3);
 // Buenos Aires (34,6° S), solsticio del 21/12: culmina al norte a 90 − (34,6 − 23,44) ≈ 78,8°.
 let top={elevation:-90};for(let m=0;m<1440;m++){const s=M.sun(-34.6,-58.4,Date.UTC(2026,11,21,0,m));if(s.elevation>top.elevation)top=s;}near(top.elevation,78.84,.05);assert.ok(top.azimuth<3||top.azimuth>357);
 // Madrid, solsticio de junio: 90 − (40,4 − 23,44) = 73,04°, al sur.
 top={elevation:-90};for(let m=0;m<1440;m++){const s=M.sun(40.4,-3.7,Date.UTC(2026,5,21,0,m));if(s.elevation>top.elevation)top=s;}near(top.elevation,73.04,.05);near(top.azimuth,180,1);
});
test('las órdenes nuevas están conectadas, sin nombres repetidos con alias, y figuran en la referencia',()=>{
 const fs=require('node:fs'),src=fs.readFileSync('cad3d-lab.js','utf8'),doc=fs.readFileSync('bim-command-reference.html','utf8'),html=fs.readFileSync('index.html','utf8');
 const a=src.indexOf('const CAD3D_PLUS={'),b=src.indexOf('const CAD3D_PLUS_ALIASES='),block=src.slice(a,b),al=src.slice(b,src.indexOf('};',b));
 const keys=[...block.matchAll(/(?:^ |[}],)'?([A-Z0-9]+)'?\(a?\)\{/gm)].map(m=>m[1]);assert.ok(keys.length>=75,String(keys.length));assert.equal(new Set(keys).size,keys.length);
 for(const m of al.matchAll(/'?([A-Z0-9]+)'?:'([A-Z0-9]+)'/g)){assert.ok(!keys.includes(m[1]),'alias '+m[1]);assert.ok(keys.includes(m[2])||m[2]==='EXTRUDEFACE',m[2]);}
 for(const k of ['HELIX','EDGESURF','MESHSMOOTHMORE','FLATSHOT','GEOGRAPHICLOCATION','ARRAYPATH','BIMSYNC'])assert.ok(doc.includes(k),k);
 assert.doesNotMatch(doc,/AutoCAD|Autodesk|Revit/i);assert.match(html,/cad3d-mesh-tools\.js\?v=[^']+','cad3d-entourage/);
});
test('recortes, curvas de nivel, extensión y caras',()=>{
 const b=prism(sq(2,3),4),top=M.pick(b,'TOP');near(top.area,6);near(M.volume(M.extrudeFace(b,'TOP',1)),30,1e-9);assert.ok(M.closed(M.extrudeFace(b,'RIGHT',.5)));near(M.volume(M.extrudeFace(b,'RIGHT',.5)),30,1e-9);
 const roof=M.collapse(prism(sq(2,2),1),'TOP');assert.ok(M.closed(roof));assert.throws(()=>M.pick(b,'9'),/1 al 6/);
 near(M.area(M.clip(M.patch([[0,0,0],[4,0,0],[4,2,0],[0,2,0]]),[1,0,0],1)),6);
 const c=M.contour(b,[0,0,1],1);assert.equal(c.length,1);assert.ok(c[0].closed);near(M.length(c[0].points,true),10,1e-6);
 near(M.area(M.extend(M.patch([[0,0,0],[4,0,0],[4,2,0],[0,2,0]]),1)),24,1e-9);
 const s=M.split([[0,0,0],[10,0,0]],4,6);assert.equal(s.length,2);near(M.length(s[1]),4);near(M.crossings([[0,0,0],[10,0,0]],[[3,-1,0],[3,1,5]])[0],3);near(M.reach([[0,0,0],[2,0,0]],[[5,-1,0],[5,1,0]]),3);assert.throws(()=>M.reach([[0,0,0],[2,0,0]],[[-5,-1,0],[-5,1,0]]));
});
test('curvatura: esfera ≈ 1/r², plano 0 y Gauss–Bonnet 4π',()=>{
 let s=prism([[-1,-1],[1,-1],[1,1],[-1,1]],2).map((v,i)=>i%3===2?v-1:v);for(let i=0;i<4;i++)s=M.refine(s,false);const p=[];for(let i=0;i<s.length;i+=3){const l=Math.hypot(s[i],s[i+1],s[i+2]);p.push(s[i]/l*2,s[i+1]/l*2,s[i+2]/l*2);}
 const k=M.curvature(p);near(k.total,4*Math.PI,1e-6);near(k.mean,.25,.02);const f=M.curvature(M.refine(M.refine(M.patch([[0,0,0],[4,0,0],[4,2,0],[0,2,0]]),false),false));near(f.max,0,1e-6);
});
