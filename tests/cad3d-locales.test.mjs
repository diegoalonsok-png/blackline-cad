import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';
/* Ambientes y etiquetas en el 3D de CAD2D3D (2 ene 2027): LOCAL, SPACEADD, SPACEAUTOGENERATE, ROOMTAG, RM, RT, TAGADD y TG.
   La lectura es la de las láminas de Axo (/axo/rooms.mjs); el contorno va al IFC como IfcSpace. Run: node --test tests/cad3d-locales.test.mjs */
globalThis.window=globalThis;globalThis.localStorage={getItem:()=>null,setItem(){}};
const req=createRequire(import.meta.url),R=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');req('../cad-dxf-parser.js');
const K=req('../cad3d-locales.js'),Rooms=await import('../axo/rooms.mjs'),P=await import('../axo/plan.mjs'),{revised}=await import('../axo/revision.mjs'),{scene}=await import('../axo/mesa-axo.mjs'),Mo=await import('../axo/model.mjs');
const ring=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2};
const house=id=>{const p=P.planOf(CAD2DDxfParser.parse(readFileSync(new URL('../assets/ambientes/v1/'+id+'.dxf',import.meta.url),'latin1'),{explodeInserts:true,tagBlocks:true})),S=scene({type:'blank',extra:P.piecesOf(revised(p),2.7,{roof:true})});return Mo.toCAD(S.model).records};
const levels=recs=>[...new Set(recs.filter(r=>r.type==='wall').map(r=>Math.round((+r.z||0)*10)/10))].sort((a,b)=>a-b);
const spacesOf=recs=>levels(recs).flatMap((z,i)=>K.levelSpaces(Rooms,recs,r=>!r.hidden,{z,name:'N'+i},[],true,i));

test('contorno de una L: seis vértices, antihorario, con la superficie exacta',()=>{
 const o=K.outline([{x0:0,x1:4,y0:0,y1:2},{x0:0,x1:2,y0:2,y1:5}]);assert.equal(o.length,6);assert.ok(ring(o)>0);assert.ok(Math.abs(ring(o)-14)<1e-9);
 assert.deepEqual(K.outline([]),[]);assert.equal(K.outline([{x0:0,x1:3,y0:0,y1:3}]).length,4);
});
for(const id of ['amb-casa-2p-08','amb-casa-2p-05','amb-depto-01','amb-suite-03'])test('locales del 3D en '+id+': cada nivel, con nombre, número, contorno y superficie',()=>{
 const recs=house(id),S=spacesOf(recs),L=levels(recs);assert.ok(S.length>=1);
 for(const [i,z] of L.entries()){const here=S.filter(s=>s.z===z);if(recs.filter(r=>r.type==='wall'&&Math.round(r.z*10)/10===z).length>=3)assert.ok(here.length>=1,'nivel '+z);here.forEach((s,k)=>assert.equal(s.number,String((i+1)*100+k+1)))}
 for(const s of S){assert.ok(s.name&&typeof s.name==='string');assert.ok(s.outer.length>=3);const a=ring(s.outer);assert.ok(a>0);assert.ok(Math.abs(a-s.area)/s.area<.2,s.name+' '+a.toFixed(2)+' vs '+s.area.toFixed(2));assert.ok(s.h>=2.2&&s.h<=6)}
 if(id==='amb-casa-2p-08'){assert.equal(L.length,2);assert.ok(S.some(s=>/Dormitorio/.test(s.name)&&s.z>0));assert.ok(S.some(s=>/Baño/.test(s.name)))}
});
test('el nombre puesto a mano se conserva al volver a leer los muros',()=>{const recs=house('amb-depto-01'),a=spacesOf(recs),s=a[0];
 const b=K.levelSpaces(Rooms,recs,()=>true,{z:s.z,name:'N'},[{z:s.z,x:s.x,y:s.y,name:'Suite principal'}],true,0);assert.equal(b[0].name,'Suite principal');assert.equal(b[0].auto,false);assert.ok(b.slice(1).every(q=>q.auto))});
test('etiquetas de aberturas: P y V agrupadas por tipo, encima de cada vano',()=>{const recs=house('amb-casa-2p-08'),T=K.openingTags(Rooms,recs,()=>true,null,true);
 assert.ok(T.length>=10);assert.ok(T.every(t=>/^[PV]\d+$/.test(t.tag)));assert.ok(T.some(t=>t.tag[0]==='P')&&T.some(t=>t.tag[0]==='V'));assert.ok(T.every(t=>t.p.every(Number.isFinite)))});
test('los locales del 3D salen en el IFC como IfcSpace de su nivel',()=>{
 const src=R('cad3d-lab.js'),a='function cad3dEncodeIFCBim(model,randomBytes,meta){',i=src.indexOf(a),j=src.indexOf('function exportIFC(){',i),ctx={BigInt};vm.createContext(ctx);vm.runInContext(src.slice(i,j),ctx);
 let seed=1;const rnd=()=>{const b=new Uint8Array(16);for(let k=0;k<16;k++){seed=(seed*1103515245+12345)>>>0;b[k]=seed>>>24}return b};
 const S=spacesOf(house('amb-casa-2p-08')).map(s=>({kind:s.kind,name:s.name,number:s.number,outer:s.outer,z:s.z,h:s.h,level:{name:s.z>0?'Planta alta':'Planta baja',elevation:s.z}}));
 const {content,report}=ctx.cad3dEncodeIFCBim({walls:[],slabs:[],others:[],spaces:S},rnd,{date:'2027-01-02T00:00:00'});
 assert.equal((content.match(/=IFCSPACE\(/g)||[]).length,S.length);assert.equal(report.spaces,S.length);assert.match(content,/IFCBUILDINGSTOREY\([^)]*'Planta alta'/)});
test('órdenes: las del 2D y las de los programas BIM llegan al 3D por el gancho de órdenes, sin pisar otras',async()=>{
 const said=[],prev=[];const core={hooks:{command:r=>{prev.push(r);return r==='OTRA'}},records:[],visible:()=>true,text:m=>said.push(m),root:{hidden:true,querySelector:()=>null}};
 const g={BlacklineCAD3DCore:core,BlacklineUILanguage:{getLanguage:()=>'es'},setTimeout,requestAnimationFrame:()=>0,console,performance,document:{},Object,Math,Number,String,Array,JSON,RegExp,Set,Map,Promise,Error};g.window=g;vm.createContext(g);vm.runInContext(R('cad3d-locales.js'),g);
 await new Promise(r=>setTimeout(r,150));const run=c=>core.hooks.command(c);
 for(const c of ['SPACEADD','SPACEAUTOGENERATE','LOCAL','ROOM','RM','ROOMTAG','RT','TAGADD','TG','LOCAL OFF'])assert.equal(run(c),true,c);
 assert.equal(run('OTRA'),true);assert.equal(run('LINE'),false);assert.deepEqual(prev,['OTRA','LINE']);
 const X=g.BlacklineCAD3DRooms;X.load({on:true,names:[{z:0,x:1,y:2,name:'Taller'},{z:'x'}]});assert.deepEqual(JSON.parse(JSON.stringify(X.saved())),{on:true,tags:false,names:[{z:0,x:1,y:2,name:'Taller'}]});X.load(null);assert.equal(X.saved(),null);assert.equal(X.spaces().length,0)});
test('se carga con el 3D, se guarda en el .3DJSON y alimenta el IFC y el cómputo cuando el modelo no viene del 2D',()=>{
 const html=R('index.html'),lab=R('cad3d-lab.js');assert.match(html,/'cad-planta3d\.js\?v=[^']+','cad3d-locales\.js\?v=[^']+'\];/);
 assert.match(lab,/\.\.\.\(window\.BlacklineCAD3DRooms\?\.saved\?\.\(\)\?\{spaces:window\.BlacklineCAD3DRooms\.saved\(\)\}:\{\}\)\};\}/);
 assert.match(lab,/cad3dBimGrid=cad3dBimGridSanitize\(data\.bimGrid\);try\{window\.BlacklineCAD3DRooms\?\.load\?\.\(data\.spaces\);\}catch\(_e\)\{\}/);
 assert.match(lab,/function cad3dSpacesFromCAD2D\(\)\{const a=cad3dSpacesFromCAD2DPlan\(\);if\(a\.length\)return a;try\{return window\.BlacklineCAD3DRooms\?\.spaces\?\.\(\)\|\|\[\];\}catch\(e\)\{return \[\];\}\}/);
 assert.match(lab,/screen:function\(x,y,z\)\{if\(!root\)return null;var v=root\.querySelector\('\.view'\);if\(fallbackCanvas\)\{var p=fallbackProjector\(\)\(x,y,z\);return \[p\.x,p\.y\];\}/,'también en el visor compatible, sin placa gráfica');
 assert.doesNotMatch(R('cad3d-locales.js'),/AutoCAD|Autodesk|Revit/i)});
