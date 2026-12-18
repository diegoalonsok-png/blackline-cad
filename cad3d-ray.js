// Snapshot visible CAD surfaces into a compact, camera-relative triangle buffer.
// The live WebGL materials, lights and camera are never mutated by the tracer.
const sizes=[[640,360,4],[1280,720,12],[1920,1080,24]];
function capture(options){
 const {T,root,camera,ground,plane,sun,lamps,white,quality,fit,night}=options;
 const [width,height,spp]=sizes[quality-1];
 const maps=[],mats=[],images=new Map(),meshes=[];
 root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const origin=camera.getWorldPosition(new T.Vector3());
 const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0).normalize();
 const up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1).normalize();
 const forward=camera.getWorldDirection(new T.Vector3());
 const ortho=!!camera.isOrthographicCamera,ratio=width/height;
 const half=ortho?(camera.top-camera.bottom)/2/camera.zoom:Math.tan(camera.getEffectiveFOV()*Math.PI/360);
 const frame={eye:[0,0,0],right:right.toArray(),up:up.toArray(),forward:forward.toArray(),ortho,cx:0,cy:0,h:half*2,w:half*2*ratio};
 let count=0;
 root.traverseVisible(o=>{
  if(!o.isMesh||o.userData.cadProfileFace||o.userData.cadProfileHandles||o.userData.cadSketch)return;
  const g=o.geometry;
  if(!g?.attributes?.position||!o.material||o.material.visible===false)return;
  const n=Math.floor((g.index||g.attributes.position).count/3);
  count+=n;meshes.push(o);
 });
 if(!count)throw Error('No hay superficies 3D visibles');
 if(count>320000)throw Error('Más de 320.000 triángulos. Aislá las capas a renderizar.');
 function mapIndex(tex){
  const im=tex?.image;if(!im?.width||!im?.height)return -1;
  if(images.has(im))return images.get(im);
  if(maps.length>=64)return -1;
  const c=document.createElement('canvas'),k=Math.min(1,256/Math.max(im.width,im.height));
  const w=c.width=Math.max(1,Math.round(im.width*k)),h=c.height=Math.max(1,Math.round(im.height*k));
  const ctx=c.getContext('2d',{willReadFrequently:true});
  try{ctx.drawImage(im,0,0,w,h);maps.push({w,h,data:ctx.getImageData(0,0,w,h).data})}
  catch(_){return -1}
  images.set(im,maps.length-1);return maps.length-1;
 }
 let lowX=Infinity,lowY=Infinity,hiX=-Infinity,hiY=-Infinity,inside=false;
 const tri=new Float32Array(count*19),p=[new T.Vector3(),new T.Vector3(),new T.Vector3()],normal=new T.Vector3(),uv=new T.Vector2();
 let pos=0;
 for(const o of meshes){
  const g=o.geometry,m=o.material,tex=g.attributes.uv?m.map:null;
  const map=mapIndex(tex);
  if(tex?.matrixAutoUpdate)tex.updateMatrix();
  const mat=mats.length;
  const glass=!!(o.userData.cadGlass&&m.transparent)||(!o.userData.cadCutout&&m.transparent&&m.opacity<.45);
  mats.push({key:mat+1,color:white&&!glass&&!o.userData.cadCutout?[.85,.85,.85]:m.color?.toArray()||[.55,.55,.55],
   rough:m.roughness??.8,metal:m.metalness??0,glass,overlay:!!o.userData.cadWallTexture,
   alpha:(m.alphaTest||0)*255,map,flipY:!!tex?.flipY,repeatX:tex?.wrapS===T.RepeatWrapping,repeatY:tex?.wrapT===T.RepeatWrapping});
  const n=(g.index||g.attributes.position).count;
  for(let i=0;i+2<n;i+=3){
   for(let j=0;j<3;j++){
    const index=g.index?g.index.getX(i+j):i+j,v=p[j].fromBufferAttribute(g.attributes.position,index).applyMatrix4(o.matrixWorld).sub(origin);
    if(fit){
     const z=ortho?1:forward.dot(v);
     if(z<=camera.near)inside=true;
     else{
      const x=right.dot(v)/z,y=up.dot(v)/z;
      lowX=Math.min(lowX,x);hiX=Math.max(hiX,x);lowY=Math.min(lowY,y);hiY=Math.max(hiY,y);
     }
    }
    if(map>=0)uv.fromBufferAttribute(g.attributes.uv,index).applyMatrix3(tex.matrix).toArray(tri,pos+13+j*2);
   }
   p[1].sub(p[0]);p[2].sub(p[0]);normal.crossVectors(p[1],p[2]);
   if(!(normal.lengthSq()>1e-22))continue;
   for(let j=0;j<3;j++)p[j].toArray(tri,pos+j*3);
   normal.normalize().toArray(tri,pos+9);tri[pos+12]=mat;pos+=19;
  }
 }
 if(!pos)throw Error('Sin triángulos válidos');
 if(fit&&!inside&&hiX>lowX&&hiY>lowY){
  frame.h=1.21*Math.max(hiY-lowY,(hiX-lowX)/ratio);frame.w=ratio*frame.h;
  frame.cx=(hiX+lowX)/2;frame.cy=(hiY+lowY)/2;
 }
 const elevation=sun.elevation*Math.PI/180,az=sun.azimuth*Math.PI/180;
 const warm=Math.max(0,Math.min(1,(32-sun.elevation)/26));
 const daylight={type:'sun',warm:night?0:warm,dir:[Math.cos(elevation)*Math.cos(az),Math.cos(elevation)*Math.sin(az),Math.sin(elevation)],
  color:[1,.94-.42*warm,.82-.62*warm],power:night||!sun.enabled?0:(4.4-warm*.8)*sun.power,radius:.00465*(sun.softness||1)};
 const lights=daylight.power?[daylight]:[];
 for(const lamp of lamps){
  if(!lamp.enabled||lamp.power<=0)continue;
  const a=lamp.azimuth*Math.PI/180,el=lamp.elevation*Math.PI/180;
  const dir=[Math.cos(a)*Math.cos(el),Math.sin(a)*Math.cos(el),Math.sin(el)];
  const cone=['spot','panel','ceiling'].includes(lamp.type)?lamp.angleDeg*Math.PI/180:null;
  lights.push({type:lamp.type,color:new T.Color(lamp.color).toArray(),power:lamp.power,
   pos:[lamp.x-origin.x,lamp.y-origin.y,lamp.z-origin.z],dir:lamp.type==='distant'?dir.map(x=>-x):dir,
   axis:[Math.cos(a),Math.sin(a),0],length:lamp.length,range:lamp.range,cone:cone===null?null:Math.cos(cone),edge:Math.cos(cone*.72)});
 }
 return {width,height,spp,cam:frame,tri:tri.subarray(0,pos),mats,maps,sun:daylight,lights,sky:night?.09:(.58-.28*warm),
  ground:!!ground?.visible,floor:(ground?.position.z??-.03)-origin.z,
  floorMat:{key:mats.length+1,color:ground?.material.color.toArray()||[.34,.34,.34],metal:0,rough:1},
  shadeFloor:sun.onGround,shadeFaces:sun.onFaces,plane:plane?[...plane.normal.toArray(),plane.distanceToPoint(origin)]:null};
}
// ACES approximation for the PNG. Keep HDR samples for instant exposure changes.
function film(x){
 const v=Math.max(0,x);
 const y=Math.min(1,v*(2.51*v+.03)/(v*(2.43*v+.59)+.14));
 return 255*(y<.0031308?12.92*y:1.055*y**(1/2.4)-.055);
}
export function render(options,canvas,progress,fail){
 const scene=capture(options),{width,height,spp}=scene;
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height),pixels=image.data;
 let linear=new Float32Array(width*height*3);
 const bounced=new Float32Array(linear.length),guide=new Int32Array(width*height),workers=[];
 let ev=options.ev,pass=0,completed=0,next=0,cancelled=false;
 const stages=[1,4,12,24].filter(n=>n<=spp);
 const countX=Math.ceil(width/64),total=countX*Math.ceil(height/32);
 const size=scene.tri.byteLength+scene.maps.reduce((n,t)=>n+t.data.byteLength,0);
 const max=Math.min(4,Math.max(1,(navigator.hardwareConcurrency||3)-1),Math.max(1,Math.floor(76000000/Math.max(1,size))));
 function stop(){cancelled=true;for(const w of workers)w.terminate();workers.length=0}
 function issue(w){
  if(next>=total)return;
  const x=next%countX*64,y=Math.floor(next/countX)*32,from=stages[pass-1]||0;
  next++;w.postMessage({x,y,w:Math.min(64,width-x),h:Math.min(32,height-y),from,count:stages[pass]-from});
 }
 function display(x,y,w,h){
  const f=2**ev;
  for(let j=y;j<y+h;j++)for(let i=j*width+x;i<j*width+x+w;i++){
   const k=i*4;pixels[k]=film(linear[3*i]*f);pixels[k+1]=film(linear[3*i+1]*f);pixels[k+2]=film(linear[3*i+2]*f);pixels[k+3]=255;
  }
  ctx.putImageData(image,0,0,x,y,w,h);
 }
 function received(worker,data){
  if(cancelled)return;
  if(data.ready)return issue(worker);
  if(data.filtered){
   linear=data.filtered;display(0,0,width,height);progress(1,spp);stop();return;
  }
  const {x,y,w,h,rgb,bounce,tags,from,count}=data;
  for(let j=0;j<h;j++){
   const start=((y+j)*width+x)*3;
   for(let k=0;k<w;k++){
    const i=(y+j)*width+x+k,v=tags[j*w+k];
    guide[i]=v>0&&(!from||guide[i]===v)?v:0;
   }
   for(let k=0;k<w*3;k++){
    linear[start+k]=(linear[start+k]*from+rgb[j*w*3+k])/(from+count);
    bounced[start+k]=(bounced[start+k]*from+bounce[j*w*3+k])/(from+count);
   }
  }
  display(x,y,w,h);
  completed++;
  if(completed===total){
   if(++pass===stages.length){
    progress(.999,spp);
    worker.postMessage({linear,bounced,guide,width,height},[bounced.buffer,guide.buffer]);return;
   }
   progress((from+count)/spp,from+count);
   completed=next=0;workers.forEach(issue);
  }else{
   if(completed%8===0)progress((from+count*completed/total)/spp,from);
   issue(worker);
  }
 }
 try{
  for(let i=0;i<max;i++){
   const worker=new Worker(new URL('./cad3d-ray-worker.js?v=20261217-ray1',import.meta.url));
   workers.push(worker);
   worker.onmessage=e=>received(worker,e.data);
   worker.onerror=e=>{if(!cancelled){stop();fail(e.message||'No se pudo iniciar el trazado')}};
   worker.postMessage(scene);
  }
 }catch(e){stop();throw e}
 return {stop,expose(value){ev=value;display(0,0,width,height)}};
}
