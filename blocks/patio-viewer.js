/* Read only the self-contained, indexed GLBs exported by scripts/patio/models.py.
   The catalog loads this module on opening a Patio model, never on a search. */
import * as THREE from '/assets/three-cad3d-r160.module.js';

export function decode(buffer){
  const head=new DataView(buffer);
  const jsonSize=head.getUint32(12,true),bin=jsonSize+28;
  if(head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2||
     head.getUint32(8,true)!==buffer.byteLength||head.getUint32(bin-4,true)!==0x004e4942)throw Error('GLB');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonSize)));
  const read=(i,type)=>{
    const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],index=type==='SCALAR';
    if(v.buffer!==0||v.byteStride||a.type!==type||a.componentType!==(index?5123:5126))throw Error('Accessor');
    const offset=bin+(v.byteOffset||0)+(a.byteOffset||0);
    return index?new Uint16Array(buffer,offset,a.count):new Float32Array(buffer,offset,a.count*3);
  };
  if(doc.nodes.length!==1||doc.nodes[0].mesh!==0||doc.nodes[0].matrix||doc.nodes[0].rotation||
     doc.nodes[0].scale||doc.nodes[0].translation)throw Error('Transform');
  return doc.meshes[0].primitives.map(p=>({
    vertices:read(p.attributes.POSITION,'VEC3'),normals:read(p.attributes.NORMAL,'VEC3'),
    indices:read(p.indices,'SCALAR'),surface:doc.materials[p.material].pbrMetallicRoughness
  }));
}

export async function mount(host,url,title,signal){
  if(!/^\/assets\/atelier-patio\/[a-z]+\.glb$/.test(url))throw Error('Path');
  const res=await fetch(url,{signal});
  if(!res.ok)throw Error('GLB');
  const pieces=decode(await res.arrayBuffer());
  if(signal.aborted)return;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const canvas=renderer.domElement,scene=new THREE.Scene(),model=new THREE.Group();
  canvas.tabIndex=0;canvas.setAttribute('aria-label',title);
  const camera=new THREE.PerspectiveCamera(32,1,.01,100);
  const key=new THREE.DirectionalLight(0xfff3df,2.4),rim=new THREE.DirectionalLight(0xe7f1ff,1.7);
  key.position.set(-3,5,3);rim.position.set(3,2,-3);
  scene.add(model,new THREE.HemisphereLight(0xfffffb,0xe0e7ef,1.75),key,rim);
  for(const {vertices,normals,indices,surface} of pieces){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geometry.setIndex(new THREE.BufferAttribute(indices,1));
    const color=new THREE.Color().fromArray(surface.baseColorFactor||[1,1,1]);
    const material=new THREE.MeshStandardMaterial({color,metalness:(surface.metallicFactor??0)*.48,
      roughness:surface.roughnessFactor??.55,side:THREE.DoubleSide});
    model.add(new THREE.Mesh(geometry,material));
  }
  const bounds=new THREE.Box3().setFromObject(model);
  model.position.sub(bounds.getCenter(new THREE.Vector3()));
  const radius=bounds.getBoundingSphere(new THREE.Sphere()).radius;
  let yaw=.54,pitch=.46,drag=null;
  const draw=()=>{
    const distance=1.07*radius/Math.sin(Math.min(1,camera.aspect)*Math.PI*16/180);
    camera.position.set(Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(yaw)).multiplyScalar(distance);
    camera.lookAt(0,0,0);renderer.render(scene,camera);
  };
  const resize=()=>{
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h)return;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);draw();
  };
  const rotate=(x,y)=>{yaw+=x;pitch=Math.max(-1.48,Math.min(1.48,pitch+y));draw()};
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag=e;
  };
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.pointerId)return;
    rotate((drag.clientX-e.clientX)*.012,(e.clientY-drag.clientY)*.012);drag=e;
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onkeydown=e=>{
    const delta={ArrowRight:[-.2,0],ArrowLeft:[.2,0],ArrowUp:[0,.2],ArrowDown:[0,-.2]}[e.key];
    if(delta){e.preventDefault();rotate(...delta)}
  };
  const observer=new ResizeObserver(resize);
  signal.addEventListener('abort',()=>{
    observer.disconnect();for(const mesh of model.children){mesh.geometry.dispose();mesh.material.dispose()}
    renderer.dispose();renderer.forceContextLoss();
  },{once:true});
  host.replaceChildren(canvas);observer.observe(canvas);resize();
}
