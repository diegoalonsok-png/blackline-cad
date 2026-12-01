const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const extract=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j)};
const TPromise=import('data:text/javascript;base64,'+fs.readFileSync('assets/three-cad3d-r160.module.js').toString('base64'));
async function setup(){
 const T=await TPromise,ctx={T,Math,Number,String,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),records:[],selected:[],selectedOpeningId:null,serial:10,placing:'window',activePreset:{},editableRecord:r=>!r.locked,redraw(){},renderProps(){},text(){},cad3dHistoryStart(){},wallJoinOffsets:()=>({start:null,end:null}),applyWallMiter(){},cad3dAddWallTextures(){},boxGeom(w,d,h){const g=new T.BoxGeometry(w,d,h);g.translate(0,0,h/2);return g;},addMesh(g,c,id,group,x=0,y=0,z=0){assert(Number.isFinite(c));const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);group.add(m);return m;}};
 vm.createContext(ctx);
 vm.runInContext(extract('const ARCH_STYLES=','/* Independent parametric leaf specification')+'\n'+extract('function cad3DOpeningDefaults','/* Component presets remain parametric')+'\n'+extract('function archStyle(','var importSequence=0;')+'\n'+extract('function cad3DGlazingPattern','/* Build a true miter')+'\n'+extract('function buildObject(r){','function disposeMeshes(group){')+'\n'+extract('function openingFitsCADHost(','function placeAt(e){')+'\n'+extract('function cad3dWallProfileValid(','function cad3dEditBimWall')+'\n'+extract('function cad3dMassProperties(r){','function cad3dPropertyDetails')+'\n'+extract('function change(e){','/* CAD3D_EDIT_ENHANCEMENTS_V1')+'\n'+extract('function clickProps(e){','/* Exact axis-aligned box boolean prototype')+'\nthis.styles=ARCH_STYLES;',ctx);
 return ctx;
}
function ray(c,g,meshes,x,z,side){
 const origin=g.localToWorld(new c.T.Vector3(x,side*2,z)),dir=new c.T.Vector3(0,-side,0).applyQuaternion(g.quaternion);
 return new c.T.Raycaster(origin,dir,0,4).intersectObjects(meshes,false);
}
function check(c,r,op){
 const g=c.buildObject(r);g.updateMatrixWorld(true);
 const wall=g.children.filter(m=>m.userData.cadWallPart),glazing=g.children.filter(m=>m.userData.cadGlass),center=op.sill+op.h/2;
 assert.equal(glazing.length,1);assert.equal(glazing[0].material.transparent,true);
 for(const side of [-1,1]){
  assert.equal(ray(c,g,wall,op.offset,center,side).length,0);
  assert(ray(c,g,glazing,op.offset,center,side).length>0);
  for(const x of [-.44,.44])for(const y of [-.44,.44])assert(ray(c,g,wall,op.offset+x*op.w,center+y*op.h,side).length>0,'rectangular corner must remain solid');
  for(const x of [-.3,0,.3])for(const y of [-.25,0,.25])assert.equal(ray(c,g,wall,op.offset+x*op.w,center+y*op.h,side).length,0,'inside ellipse');
 }
 const mass=c.cad3dMassProperties(r),expected=(r.w*r.h-op.w*op.h*96*Math.sin(2*Math.PI/96)/8)*r.d;
 assert(Math.abs(mass.volume-expected)<1e-7);
 g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
}
test('six circular and oval windows cut matching 96-edge through-wall contours',async()=>{
 const c=await setup(),list=c.styles.window.filter(v=>v.id.startsWith('bl-curved-'));assert.equal(list.length,6);
 for(const st of list)for(const [d,rot] of [[.1,0],[.35,37]]){
  const r={id:1,type:'wall',w:8,d,h:4,x:4,y:-2,z:.3,rot,openings:[]};c.records=[r];c.activePreset.window=st.id;c.hostHitAt=()=>({host:r,point:{x:r.x,y:r.y}});
  c.placeOpening({});assert.equal(r.openings.length,1);check(c,r,r.openings[0]);
 }
});
test('circular diameter and oval axes regenerate wall; removal fills old hole',async()=>{
 const c=await setup(),r={id:1,type:'wall',w:8,d:.2,h:4,x:0,y:0,z:0,rot:0,openings:[]};c.records=[r];c.activePreset.window='bl-curved-round-fixed-black';c.hostHitAt=()=>({host:r,point:{x:0,y:0}});c.placeOpening({});
 const o=r.openings[0];function input(selector,dataset,value){c.change({target:{dataset,value:String(value),matches:q=>q===selector||q.startsWith('input[data-key],')}});}
 input('input[data-opening]',{opening:o.id,attr:'w'},1.3);assert.equal(o.w,1.3);assert.equal(o.h,1.3);check(c,r,o);
 input('select[data-opening-style]',{openingStyle:o.id},'bl-curved-oval-fixed-white');input('input[data-opening]',{opening:o.id,attr:'w'},1.5);assert.equal(o.w,1.5);assert.equal(o.h,1.5);
 input('input[data-opening]',{opening:o.id,attr:'h'},.8);assert.equal(o.h,.8);assert.equal(o.w,1.5);check(c,r,o);
 c.clickProps({target:{closest:q=>q==='[data-remove-opening]'?{dataset:{removeOpening:o.id}}:null}});assert.equal(r.openings.length,0);
 assert(Math.abs(c.cad3dMassProperties(r).volume-r.w*r.d*r.h)<1e-9);
 const g=c.buildObject(r);g.updateMatrixWorld(true);assert(ray(c,g,g.children,0,o.sill+o.h/2,1).length>0);
});
test('wall conversion preserves rotated rectangle and ID and allows hosted openings; irregular profile preserved',async()=>{
 const c=await setup(),a=.37,pts=[[-2,-.15],[2,-.15],[2,.15],[-2,.15]].map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a)+.4,x*Math.sin(a)+y*Math.cos(a)-.2]);
 const r={id:7,type:'profile2d',x:3,y:4,z:.1,rot:25,layerId:'A',profilePoints:pts,profileClosed:true,extrudedHeight:3.2,h:3.2};
 const plan=c.cad3dPlanWallConversion(r);assert(plan);assert(Math.abs(plan.w-4)<1e-8);assert(Math.abs(plan.d-.3)<1e-8);assert(Math.abs(plan.h-3.2)<1e-8);
 const world=(p,x,y,rot)=>[x+p[0]*Math.cos(rot)-p[1]*Math.sin(rot),y+p[0]*Math.sin(rot)+p[1]*Math.cos(rot)];
 const before=pts.map(p=>world(p,r.x,r.y,r.rot*Math.PI/180)),after=[[-2,-.15],[2,-.15],[2,.15],[-2,.15]].map(p=>world(p,plan.x,plan.y,plan.rot*Math.PI/180));assert(before.every(p=>after.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-8)));
 assert.equal(c.cad3dPlanWallConversion({...r,profilePoints:[[0,0],[2,0],[2,1],[1,1],[1,2],[0,2]]}).wallProfile.length,6);
 c.records=[r];c.selected=[7];c.cad3dConvertSelectionToWall();assert.equal(r.type,'wall');assert.equal(r.id,7);assert.equal(r.layerId,'A');
 c.activePreset.window='bl-curved-round-fixed-black';c.hostHitAt=()=>({host:r,point:{x:r.x,y:r.y}});c.placeOpening({});check(c,r,r.openings[0]);
});
