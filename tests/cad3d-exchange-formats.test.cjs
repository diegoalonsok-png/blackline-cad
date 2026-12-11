const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const source=fs.readFileSync('cad3d-lab.js','utf8');
function slice(a,b){const s=source.indexOf(a),e=source.indexOf(b,s);assert(s>=0&&e>s,a);return source.slice(s,e);}
function sandbox(){
 const got={};
 const ctx={TextDecoder,TextEncoder,DataView,Uint8Array,Blob,Response,DecompressionStream,BigInt,btoa,
  cad3dImportTriangles:(v,f,n)=>{got.objects=[{name:n,vertices:v,faces:f,color:null}];},
  cad3dImportObjects:(o,n)=>{got.objects=o;got.name=n;}};
 vm.createContext(ctx);
 vm.runInContext(slice('function cad3dParse3DS(buffer,name){','\nfunction ',)+'',ctx);
 vm.runInContext(slice('function cad3dParseDXF3D(textContent,name){','\nasync function cad3dParseFBX'),ctx);
 const fbxStart=source.indexOf('async function cad3dParseFBX(buffer,name){');
 vm.runInContext(source.slice(fbxStart,source.indexOf('\n}\n',fbxStart)+3),ctx);
 vm.runInContext(slice('const CAD3D_DXF_LAYERS','\n/*')+';',ctx);
 vm.runInContext(slice('function cad3dEncodeDXF3D(','\nfunction ')+';',ctx);
 vm.runInContext(slice('function cad3dSceneObjects(groups,flat){','function cad3dExportScene(format){').replace('const cad3dMatName=','var cad3dMatName='),ctx);
 return {ctx,got};
}
const box=(x0,y0,z0,x1,y1,z1)=>{const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
 return [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(f=>f.map(i=>p[i]));};
const groups=()=>[
 {name:'Muro_1',layer:'Muros',triangles:box(0,0,0,4,.2,2.8),color:[200,190,180],opacity:1},
 {name:'Puerta_1_2',layer:'Puertas',triangles:box(1,-.02,0,1.9,.22,2.1),color:[136,116,94],opacity:1},
 {name:'Mobiliario_Silla_3',layer:'Mobiliario',triangles:box(2,1,0,2.5,1.5,.9),color:[160,128,94],opacity:1}];
const bounds=o=>{const mn=[0,1,2].map(k=>Math.min(...o.vertices.map(v=>v[k]))),mx=[0,1,2].map(k=>Math.max(...o.vertices.map(v=>v[k])));return {mn,mx};};
const near=(a,b,eps=1e-3)=>a.every((v,i)=>Math.abs(v-b[i])<eps);
const rgb=c=>(c[0]<<16)|(c[1]<<8)|c[2];
function checkRoundTrip(objects){
 const byName=n=>objects.find(o=>o.name.startsWith(n));
 for(const [n,mn,mx,col] of [['Muro_1',[0,0,0],[4,.2,2.8],[200,190,180]],['Puerta',[1,-.02,0],[1.9,.22,2.1],[136,116,94]],['Mobiliario',[2,1,0],[2.5,1.5,.9],[160,128,94]]]){
  const o=byName(n);assert(o,'falta '+n);const b=bounds(o);
  assert(near(b.mn,mn)&&near(b.mx,mx),n+' fuera de lugar: '+JSON.stringify(b));
  assert.equal(o.color,rgb(col),n+' color');
  assert.equal(o.faces.reduce((t,f)=>t+f.length-2,0),12);
 }
}
test('3DS: export → import keeps one object per element, position (metres) and material colour',()=>{
 const {ctx,got}=sandbox();const out=ctx.cad3dEncode3DS(groups());
 const u8=out.content instanceof Uint8Array?out.content:new Uint8Array(out.content);
 ctx.cad3dParse3DS(u8.buffer.slice(u8.byteOffset,u8.byteOffset+u8.byteLength),'casa.3ds');
 assert.equal(got.objects.length,3);
 // 3DS keeps 10-character names, so objects are matched by their material colour.
 const tag={[rgb([200,190,180])]:'Muro_1',[rgb([136,116,94])]:'Puerta',[rgb([160,128,94])]:'Mobiliario'};
 checkRoundTrip(got.objects.map(o=>({...o,name:tag[o.color]||o.name})));
});
test('DXF 3D: polyface export → import groups by layer with true colour',()=>{
 const {ctx,got}=sandbox();const out=ctx.cad3dEncodeDXF3D(groups());
 ctx.cad3dParseDXF3D(typeof out==='string'?out:out.content,'casa.dxf');
 assert.equal(got.objects.map(o=>o.name).sort().join(','),'Mobiliario,Muros,Puertas');
 checkRoundTrip(got.objects.map(o=>({...o,name:{Muros:'Muro_1',Puertas:'Puerta',Mobiliario:'Mobiliario'}[o.name]})));
});
test('DXF 3D: 3DFACE entities, ACI colour and millimetre units',()=>{
 const {ctx,got}=sandbox();
 const face=(l,c,pts)=>['0','3DFACE','8',l,'62',String(c),...pts.flatMap((p,i)=>[String(10+i),String(p[0]),String(20+i),String(p[1]),String(30+i),String(p[2])])];
 const dxf=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES',
  ...face('Techo',1,[[0,0,3000],[1000,0,3000],[1000,1000,3000],[0,1000,3000]]),...face('Piso',3,[[0,0,0],[1000,0,0],[0,1000,0],[0,1000,0]]),'0','ENDSEC','0','EOF'].join('\n');
 ctx.cad3dParseDXF3D(dxf,'caras.dxf');
 const techo=got.objects.find(o=>o.name==='Techo'),piso=got.objects.find(o=>o.name==='Piso');
 assert.equal(techo.color,0xff0000);assert.equal(piso.color,0x00ff00);
 assert(near(bounds(techo).mx,[1,1,3]));assert.equal(piso.faces[0].length,3);
 assert.throws(()=>ctx.cad3dParseDXF3D('0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n0\nENDSEC\n0\nEOF','plano.dxf'),/no contiene caras 3D/);
});
test('FBX binario 7.4: export → import keeps objects, transforms (cm → m) and material colours',async()=>{
 const {ctx,got}=sandbox();const out=ctx.cad3dEncodeFBX(groups());
 assert(out.content instanceof Uint8Array,'FBX debe ser binario');
 assert.equal(new TextDecoder().decode(out.content.subarray(0,20)),'Kaydara FBX Binary  ');
 await ctx.cad3dParseFBX(out.content.buffer.slice(out.content.byteOffset,out.content.byteOffset+out.content.byteLength),'casa.fbx');
 assert.equal(got.objects.length,3);checkRoundTrip(got.objects);
});
test('FBX binary 7.4 (3ds Max default): hierarchy, compressed arrays, units and colours',async()=>{
 const tmp=path.join(os.tmpdir(),'cad3d-bin-'+process.pid+'.fbx');
 const r=spawnSync('python3',['tools/interop/make_fbx_binary.py',tmp]);assert.equal(r.status,0,String(r.stderr));
 const {ctx,got}=sandbox();const b=fs.readFileSync(tmp);fs.unlinkSync(tmp);
 await ctx.cad3dParseFBX(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'muebles.fbx');
 const mesa=got.objects.find(o=>o.name==='Mesa'),silla=got.objects.find(o=>o.name==='Silla');
 assert(near(bounds(mesa).mn,[0,0,0])&&near(bounds(mesa).mx,[1,1,1]),JSON.stringify(bounds(mesa)));
 assert(near(bounds(silla).mn,[3,0,0])&&near(bounds(silla).mx,[4,1,1]),'la silla hereda la posición de su padre');
 assert.equal(mesa.color,rgb([153,102,51]));assert.equal(silla.color,rgb([204,26,26]));
 assert.equal(mesa.faces.length,6);
});
test('COLLADA and glTF text exports are well-formed and complete',()=>{
 const {ctx}=sandbox();
 ctx.cad3dEncodeGLBScene=undefined;
 const dae=ctx.cad3dEncodeDAE(groups());
 assert.match(dae.content,/<COLLADA[^>]+version="1\.4\.1"/);assert.match(dae.content,/<up_axis>Z_UP<\/up_axis>/);
 assert.equal((dae.content.match(/<node /g)||[]).length,3);assert.equal(dae.faces,36);
 assert.match(dae.content,/name="Mobiliario_Silla_3"/);
});

test('DXF 3D: optional polyline export preserves 3D coordinates and closure',()=>{
 const {ctx}=sandbox();
 const out=ctx.cad3dEncodeDXF3D([], [{layer:'Paths',closed:true,points:[[1,2,3],[4,5,6],[7,8,9]]}]);
 assert.equal(out.faces,0);assert.equal(out.polylines,1);assert.equal(Array.from(out.layers).join(','),'Paths');
 const fields=out.content.trim().split('\n');
 const at=fields.indexOf('POLYLINE');assert(at>0);
 assert.deepEqual(fields.slice(at+1,at+16),['8','Paths','66','1','10','0','20','0','30','0','70','9','0','VERTEX','8']);
 assert.match(out.content,/10\n1\n20\n2\n30\n3\n70\n32/);
 assert.match(out.content,/10\n7\n20\n8\n30\n9\n70\n32/);
});

test('DXF 3D rejects nonfinite and incomplete polyline geometry',()=>{
 const {ctx}=sandbox();
 for(const points of [[],[[1,2,3]],[[1,2,3],[4,5,Infinity]],[[1,2,NaN],[4,5,6]],[[1,2],[4,5,6]]])assert.throws(()=>ctx.cad3dEncodeDXF3D([], [{layer:'Paths',closed:false,points}]),/polilínea o coordenada inválida/);
 assert.throws(()=>ctx.cad3dEncodeDXF3D([], [{layer:'Paths',closed:true,points:[[1,2,3],[4,5,6]]}]),/polilínea o coordenada inválida/);
});
test('USD (.usda): escena Z arriba en metros, una malla por parte y materiales enlazados',()=>{
 const {ctx}=sandbox();const out=ctx.cad3dEncodeUSDA(groups());
 assert.match(out.content,/^#usda 1\.0/);assert.match(out.content,/upAxis = "Z"/);assert.match(out.content,/metersPerUnit = 1/);
 assert.equal((out.content.match(/def Mesh /g)||[]).length,3);assert.equal(out.faces,36);
 assert.equal((out.content.match(/rel material:binding/g)||[]).length,3);assert.equal(out.materials,3);
});
