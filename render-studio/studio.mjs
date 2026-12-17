/* Blackline Render Studio — separate browser-only GPU path tracing pilot.
 * CAD model remains untouched. Three.js and three-gpu-pathtracer are MIT.
 * Scene coordinates are native metres, Z up. No uploads or legacy render fallback. */
import * as T from 'three';
import {WebGLPathTracer, GradientEquirectTexture, PhysicalSpotLight, ShapedAreaLight} from 'three-gpu-pathtracer';

const clamp=(v,d,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):d;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
function direction(a,e){a=a*Math.PI/180;e=e*Math.PI/180;return new T.Vector3(Math.cos(e)*Math.cos(a),Math.cos(e)*Math.sin(a),Math.sin(e));}
function model(snapshot,mode){
 const scene=new T.Scene(),owned=[],bounds=new T.Box3(),materials=new Map();
 let count=0;
 for(const group of snapshot.groups||[]){
  const rgb=group.color?.length===3?group.color.map(v=>clamp(v,180,0,255)):[180,180,180],alpha=clamp(group.opacity,1,0,1);
  const glass=group.category==='window'&&alpha<.95, key=JSON.stringify([rgb,alpha,glass,group.roughness,group.metalness]);
  if(!materials.has(key)){
   const color=new T.Color().setRGB(...rgb.map(v=>v/255),T.SRGBColorSpace);
   const m=new T.MeshPhysicalMaterial({color,roughness:glass?.08:clamp(group.roughness,.65,.03,1),metalness:glass?0:clamp(group.metalness,0,0,1),transmission:glass?.95:0,ior:1.5,side:T.DoubleSide});
   materials.set(key,m);owned.push(m);
  }
  const triangles=group.triangles||[];
  if(count+triangles.length>400000)throw Error('Máximo del piloto: 400.000 triángulos');
  const pos=new Float32Array(triangles.length*9);let i=0;
  for(const triangle of triangles){if(triangle.length!==3||!triangle.every(vec))throw Error('Geometría BIM inválida');for(const p of triangle){if(p.some(v=>Math.abs(v)>1e6))throw Error('Geometría fuera de rango');pos.set(p,i);i+=3;bounds.expandByPoint(new T.Vector3(...p));}count++;}
  if(!i)continue;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.computeVertexNormals();owned.push(g);
  const mesh=new T.Mesh(g,materials.get(key));mesh.name=String(group.name||group.category||'BIM');scene.add(mesh);
 }
 if(!count)throw Error('No hay geometría BIM visible');
 const day=mode==='day'||mode==='project'&&snapshot.sun?.enabled!==false;
 const sky=new GradientEquirectTexture(128);sky.topColor.set(day?0xb9d8ff:0x151c30);sky.bottomColor.set(day?0xc8c2b3:0x08090e);sky.update();owned.push(sky);
 scene.environment=sky;scene.environmentIntensity=day?.8:.04;scene.background=new T.Color(day?0xbccddd:0x141b28);
 const sun=snapshot.sun||{};
 if(day){const d=direction(clamp(sun.azimuth,135,-360,360),clamp(sun.elevation,45,1,89));const l=new T.DirectionalLight(0xffeed6,2.5*clamp(sun.power,1,0,2.5));l.position.copy(d).multiplyScalar(20);scene.add(l,l.target);}
 for(const v of (snapshot.lights||[]).slice(0,48)){
  if(v.enabled===false||![v.x,v.y,v.z].every(Number.isFinite))continue;
  const color=/^#[0-9a-f]{6}$/i.test(v.color||'')?v.color:'#fff2dd',power=clamp(v.power,12,0,80),len=clamp(v.length,1.2,.1,12),dir=direction(clamp(v.azimuth,0,-360,360),clamp(v.elevation,-75,-90,90));
  let light;
  if(v.type==='panel'||v.type==='linear'){light=new ShapedAreaLight(color,power,len,v.type==='linear'?.08:len);light.position.set(v.x,v.y,v.z);light.lookAt(light.position.clone().add(v.type==='linear'?new T.Vector3(0,0,-1):dir));if(v.type==='linear')light.rotateZ(clamp(v.azimuth,0,-360,360)*Math.PI/180);}
  else if(v.type==='spot'||v.type==='ceiling'){light=new PhysicalSpotLight(color,power,0,clamp(v.angleDeg,30,3,89)*Math.PI/180,.28,2);light.radius=.04;light.position.set(v.x,v.y,v.z);light.target.position.copy(light.position).add(dir);scene.add(light.target);}
  else if(v.type==='distant'){light=new T.DirectionalLight(color,power);light.position.set(v.x,v.y,v.z);light.target.position.copy(light.position).add(dir);scene.add(light.target);}
  else if(v.type==='point'||v.type==='globe'){light=new T.PointLight(color,power,0,2);light.position.set(v.x,v.y,v.z);}
  if(light)scene.add(light);
 }
 return {scene,owned,count,bounds};
}
export function openRenderStudio(snapshot){
 if(document.getElementById('blacklinePathStudio'))return;
 const d=document.createElement('dialog');d.id='blacklinePathStudio';d.style.cssText='width:min(1200px,96vw);max-height:94vh;overflow:auto;background:#181d23;color:#eef2f5;border:1px solid #66717c;border-radius:8px;padding:16px;font:14px system-ui';
 d.innerHTML='<form method="dialog" style="display:flex;justify-content:space-between"><strong>BLACKLINE · RENDER STUDIO / GPU PATH TRACING · BETA</strong><button aria-label="Cerrar">×</button></form><div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"><label>Iluminación <select data-mode><option value="project">Proyecto</option><option value="day">Día</option><option value="night">Noche</option></select></label><label>Resolución <select data-size><option value="640">640 px</option><option value="960" selected>960 px</option><option value="1600">1600 px</option></select></label><label>Muestras <select data-samples><option>16</option><option selected>64</option><option>128</option><option>256</option></select></label><label>Exposición <input data-exp type="number" min=".1" max="4" step=".1" value="1" style="width:65px"></label><button type="button" data-start>Renderizar</button><button type="button" data-stop disabled>Pausar</button><button type="button" data-save disabled>PNG</button></div><p data-status role="status">Preparado · motor independiente</p><div data-view style="background:#080a0d;min-height:220px;display:grid;place-items:center"></div><small>Render progresivo WebGL2. El modelo CAD no se modifica. Potencias aproximadas; esta versión no transfiere mapas de textura ni perfiles IES.</small>';
 const get=s=>d.querySelector(s),status=get('[data-status]'),host=get('[data-view]'),start=get('[data-start]'),stop=get('[data-stop]'),save=get('[data-save]');
 let renderer=null,tracer=null,assets=[],raf=0,running=false,closed=false,generation=0;
 function release(){cancelAnimationFrame(raf);raf=0;running=false;try{tracer?.dispose()}catch(_e){}tracer=null;for(const a of assets)a.dispose?.();assets=[];if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null;}host.replaceChildren();stop.disabled=true;save.disabled=true;}
 function fail(e){release();status.textContent='Render Studio: '+String(e?.message||e);start.disabled=false;}
 function launch(){
  const token=++generation;release();start.disabled=true;
  try{
   const width=Number(get('[data-size]').value),limit=Number(get('[data-samples]').value),exposure=clamp(Number(get('[data-exp]').value),1,.1,4);
   const cp=snapshot.camera||{},aspect=clamp(cp.aspect,1.6,.5,3),height=Math.round(width/aspect);
   const built=model(snapshot,get('[data-mode]').value);assets=built.owned;
   const camera=cp.ortho?new T.OrthographicCamera(-cp.span*aspect/2,cp.span*aspect/2,cp.span/2,-cp.span/2,.01,10000):new T.PerspectiveCamera(clamp(cp.fov,40,10,120),aspect,.01,10000);
   if(!vec(cp.position)||!vec(cp.target))throw Error('Cámara BIM inválida');
   camera.up.set(0,0,1);camera.position.set(...cp.position);camera.lookAt(new T.Vector3(...cp.target));camera.updateProjectionMatrix();
   renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
   if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float'))throw Error('La GPU no admite WebGL2 con buffers flotantes');
   renderer.setSize(width,height,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;renderer.domElement.style.cssText='max-width:100%;height:auto;display:block';host.append(renderer.domElement);
   renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!closed&&token===generation)fail(Error('Contexto GPU perdido'));});
   tracer=new WebGLPathTracer(renderer);tracer.bounces=8;tracer.transmissiveBounces=8;tracer.multipleImportanceSampling=true;tracer.tiles.set(2,2);tracer.textureSize.set(256,256);tracer.rasterizeScene=false;tracer.minSamples=1;tracer.fadeDuration=0;tracer.setScene(built.scene,camera);
   running=true;stop.disabled=false;stop.textContent='Pausar';
   function step(){
    if(closed||token!==generation||!running)return;
    try{
     tracer.renderSample();const samples=tracer.samples;
     status.textContent='Path tracing · '+Math.floor(samples)+' / '+limit+' muestras · '+built.count.toLocaleString()+' triángulos';
     save.disabled=samples<2;
     if(samples>=limit){running=false;stop.disabled=true;start.disabled=false;status.textContent+=' · completo';return;}
     raf=requestAnimationFrame(step);
    }catch(e){fail(e);}
   }
   stop.onclick=()=>{if(running){running=false;cancelAnimationFrame(raf);stop.textContent='Continuar';start.disabled=false;}else{running=true;stop.textContent='Pausar';start.disabled=true;raf=requestAnimationFrame(step);}};
   raf=requestAnimationFrame(step);
  }catch(e){fail(e);}
 }
 start.onclick=launch;save.onclick=()=>{if(!renderer||!tracer||tracer.samples<2)return;const a=document.createElement('a');a.download='Blackline-Render-Studio.png';a.href=renderer.domElement.toDataURL('image/png');a.click();};
 d.addEventListener('close',()=>{closed=true;generation++;release();d.remove();},{once:true});
 document.body.append(d);d.showModal();
}
