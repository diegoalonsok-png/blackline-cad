const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('cad3d-lab.js','utf8');
const extract=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return source.slice(i,j)};
const TPromise=import('data:text/javascript;base64,'+fs.readFileSync('assets/three-cad3d-r160.module.js').toString('base64'));
async function setup(){
 const T=await TPromise,ctx={T,Math,Number,String,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),records:[],selected:[],selectedOpeningId:null,serial:10,placing:'door',activePreset:{},editableRecord:r=>!r.locked,redraw(){},renderProps(){},text(){},cad3dHistoryStart(){},wallJoinOffsets:()=>({start:null,end:null}),applyWallMiter(){},cad3dAddWallTextures(){},boxGeom(w,d,h){const g=new T.BoxGeometry(w,d,h);g.translate(0,0,h/2);return g;},addMesh(g,c,id,group,x=0,y=0,z=0){const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);group.add(m);return m;}};
 vm.createContext(ctx);
 vm.runInContext(extract('const ARCH_STYLES=','/* Independent parametric leaf specification')+'\n'+extract('function cad3DOpeningDefaults','/* Component presets remain parametric')+'\n'+extract('function archStyle(','var importSequence=0;')+'\n'+extract('function cad3DGlazingPattern','/* Build a true miter')+'\n'+extract('function buildObject(r){','function disposeMeshes(group){')+'\n'+extract('function openingFitsCADHost(','function placeAt(e){')+'\n'+extract('function change(e){','/* CAD3D_EDIT_ENHANCEMENTS_V1')+'\n'+extract('function clickProps(e){','/* Exact axis-aligned box boolean prototype')+'\nthis.styles=ARCH_STYLES;',ctx);
 return ctx;
}
function wall(d=.2,rot=0){return {id:1,type:'wall',w:12,d,h:3.5,x:4,y:-2,z:.3,rot,openings:[]}}
function solidVolume(c,r){let v=0;c.architectureParts(r,(w,d,h,x,y,z,col,slope,id)=>{if(id==null)v+=w*d*h});return v;}
function checkVoid(c,r,op){
 const T=c.T,g=c.buildObject(r);g.updateMatrixWorld(true);
 const wallMeshes=g.children.filter(m=>m.userData.cadWallPart),components=g.children.filter(m=>m.userData.openingId===op.id);
 assert(components.length>0,op.styleId);
 function ray(x,z,side){
  const origin=g.localToWorld(new T.Vector3(x,side*(r.d/2+1),z)),direction=new T.Vector3(0,-side,0).applyQuaternion(g.quaternion);
  return new T.Raycaster(origin,direction,0,r.d+2).intersectObjects(wallMeshes,false);
 }
 // Sample center and all four quadrants from both sides, ignoring carpentry itself.
 for(const side of [-1,1])for(const fx of [-.4,0,.4])for(const fz of [.1,.5,.9]){
  assert.equal(ray(op.offset+op.w*fx,op.sill+op.h*fz,side).length,0,op.styleId+' wall obstructs aperture');
 }
 assert(ray(op.offset,op.sill+op.h+.08,1).length>0,'lintel remains solid');
 if(op.sill>.08)assert(ray(op.offset,op.sill-.04,-1).length>0,'sill remains solid');
 const expected=(r.w*r.h-r.openings.reduce((sum,o)=>sum+o.w*o.h,0))*r.d;
 assert(Math.abs(solidVolume(c,r)-expected)<1e-8,'net wall volume');
 for(const m of components.filter(m=>m.userData.cadGlass)){assert.equal(m.material.transparent,true);assert.equal(m.material.depthWrite,false);}
 g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
}
test('all 32 new parametric carpentry models create true through-wall mesh openings',async()=>{
 const c=await setup();let count=0;
 for(const kind of ['door','window'])for(const st of c.styles[kind].filter(s=>/^bl-carp(?:2)?-/.test(s.id))){
  count++;
  for(const [d,rot] of [[.1,0],[.2,90],[.35,37]]){
   const r=wall(d,rot);c.records=[r];c.placing=kind;c.activePreset[kind]=st.id;c.hostHitAt=()=>({host:r,point:{x:r.x,y:r.y,z:r.z+1}});
   c.placeOpening({});assert.equal(r.openings.length,1,st.id);const op=r.openings[0];assert.equal(op.styleId,st.id);assert.equal(op.w,st.w);assert.equal(op.h,st.h);
   checkVoid(c,r,op);op.openAngle=60;op.openPercent=75;checkVoid(c,r,op);
  }
 }
 assert.equal(count,32);
});
test('real Properties edits resize, move, replace and remove the hosted cut; invalid edits do not mutate it',async()=>{
 const c=await setup(),r=wall(.22,32);c.records=[r];c.placing='window';c.activePreset.window='bl-carp-fixed-black-grid';c.hostHitAt=()=>({host:r,point:{x:r.x,y:r.y,z:1}});
 c.placeOpening({});const op=r.openings[0];assert(op);
 function input(selector,dataset,value){c.change({target:{dataset,value:String(value),matches:q=>q===selector||q.startsWith('input[data-key],')}});}
 for(const [key,v] of [['w',1.8],['h',1.6],['sill',.7],['offset',1.1]]){input('input[data-opening]',{opening:op.id,attr:key},v);assert.equal(op[key],v);checkVoid(c,r,op);}
 const before=JSON.stringify(r);input('input[data-opening]',{opening:op.id,attr:'w'},20);assert.equal(JSON.stringify(r),before);
 input('input[data-key]',{key:'w'},1);assert.equal(JSON.stringify(r),before);
 input('select[data-object-style]',{},'light-15');assert.equal(r.h,2.6);checkVoid(c,r,op);
 input('select[data-opening-style]',{openingStyle:op.id},'bl-carp-double-casement-oak-grid');assert.equal(op.styleId,'bl-carp-double-casement-oak-grid');checkVoid(c,r,op);
 c.placeOpening({});assert.equal(r.openings.length,1,'reject overlapping placement');
 const del={target:{closest:q=>q==='[data-remove-opening]'?{dataset:{removeOpening:op.id}}:null}};
 r.locked=true;c.clickProps(del);assert.equal(r.openings.length,1);r.locked=false;
 c.clickProps(del);assert.equal(r.openings.length,0);assert(Math.abs(solidVolume(c,r)-r.w*r.d*r.h)<1e-8);
 const g=c.buildObject(r);g.updateMatrixWorld(true);
 const origin=g.localToWorld(new c.T.Vector3(op.offset,2,op.sill+op.h/2));
 const dir=new c.T.Vector3(0,-1,0).applyQuaternion(g.quaternion);
 assert(new c.T.Raycaster(origin,dir).intersectObjects(g.children,false).length>0,'wall rebuilt across old opening');
});
