/* Blackline Axo · bloques 2D y 3D (24 dic 2026). Usa la biblioteca real de Blackline Blocks, abierta acá adentro, y el mismo paso
   de bloques que el CAD: botón Insertar, arrastrar y soltar, u otra pestaña. Un bloque 2D entra como dibujo o levantado en 3D. */
import {meshes} from './files.mjs';import {openGLB,trisOf,simplify} from './convert.mjs';import {readOBJ} from './bring.mjs';
import {collection} from './coleccion.mjs';
import {PIECES,fresh} from './pieces.mjs';
const originals=new Map(Object.keys(PIECES).filter(o=>collection[o]||PIECES[o].bim).map(o=>['interior-'+o.toLowerCase(),o]));
const MIME='application/x-blackline-block';
const valid=p=>!!p&&p.v===1&&typeof p.id==='string'&&/^[a-z0-9_-]{1,100}$/i.test(p.id)&&(p.dim==='2D'||p.dim==='3D')&&['dxf','obj','glb','glbparts'].includes(p.fmt)&&typeof p.name==='string';
const safe=u=>typeof u==='string'&&/^\/[A-Za-z0-9._~\/-]+$/.test(u)&&!u.includes('..')&&!u.startsWith('//');
/** Contenido de un bloque 3D como triángulos por tinta. */
async function solid(p){
 if(/^ph-/.test(p.id))return (await import('./fine.mjs')).bringFine(p.id.slice(3));
 if(p.fmt==='obj')return readOBJ(String(p.text));
 const list=p.fmt==='glb'?[p.url]:p.parts;if(!Array.isArray(list)||!list.length||list.length>64||!list.every(safe))throw Error('bad');const parts=await Promise.all(list.map(async u=>{const r=await fetch(u);if(!r.ok)throw Error('net');return r.arrayBuffer()}));return trisOf(openGLB(await new Blob(parts).arrayBuffer()))}
export function blocks({t,say,place,native,flat,num,ground}){
 const tab='axo-'+Math.random().toString(36).slice(2),ch='BroadcastChannel' in window?new BroadcastChannel('blackline-block-transfer'):null,pending=new Map(),send=m=>{try{ch?.postMessage(m)}catch{}};let latest={tab:'',t:0},raise=true,box=null;
 const focused=()=>{latest={tab,t:Date.now()};send({type:'focus',tab,t:latest.t})};addEventListener('focus',focused);document.addEventListener('pointerdown',focused,true);
 const ask=id=>new Promise((ok,no)=>{if(!ch)return no(Error('net'));const token=tab+Math.random().toString(36).slice(2),q=setTimeout(()=>{pending.delete(token);no(Error('net'))},20000);pending.set(token,{ok:p=>{clearTimeout(q);pending.delete(token);ok(p)},no:e=>{clearTimeout(q);pending.delete(token);no(e)}});send({type:'request',id,token})});
 async function take(p,at){try{if(!valid(p)){say(t('Preparing the block…','Preparando el bloque…'),{busy:true});p=await ask(p.id)}if(!valid(p))throw Error('bad');say(t('Placing ','Colocando ')+p.name+'…',{busy:true});
   if(native&&p.dim==='3D'&&originals.has(p.id))native(fresh(originals.get(p.id)),at);else if(p.dim==='2D')await flat(p,raise,at);else{const by=simplify(await solid(p),9000),g=meshes(by);if(!g)throw Error('bad');place(g,p.name,at)}}
  catch(e){console.warn('BLOCK',e);say(e.message==='packed'?t('That block is stored compressed. Insert it in the 3D CAD.','Ese bloque está comprimido. Insertalo en el CAD 3D.'):t('That block could not be inserted. Choose another one.','Ese bloque no se pudo insertar. Elegí otro.'))}}
 if(ch)ch.onmessage=e=>{const m=e.data;if(!m||typeof m!=='object')return;if(m.type==='ping')return send({type:'hello',tab});if(m.type==='focus'&&typeof m.tab==='string'&&Number.isFinite(m.t)){if(m.t>=latest.t)latest={tab:m.tab,t:m.t};return}if((m.type==='payload'||m.type==='error')&&pending.has(m.token)){const j=pending.get(m.token);m.type==='payload'?j.ok(m.payload):j.no(Error('net'));return}if(m.type==='insert'&&latest.tab===tab&&valid(m.payload))take(m.payload)};
 const carries=e=>[...(e.dataTransfer?.types||[])].includes(MIME);document.addEventListener('dragover',e=>{if(carries(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});document.addEventListener('drop',e=>{if(!carries(e))return;e.preventDefault();e.stopImmediatePropagation();let m;try{m=JSON.parse(e.dataTransfer.getData(MIME))}catch{return}if(m&&typeof m.id==='string'&&/^[a-z0-9_-]{1,100}$/i.test(m.id))take(m.payload||m,ground(e.clientX,e.clientY))},true);
 function open(dim){
  if(box){box.remove();box=null;return}focused();box=document.createElement('section');box.id='blockbox';box.setAttribute('aria-label',t('Block library','Biblioteca de bloques'));const h=document.createElement('header'),b=document.createElement('b'),l=document.createElement('label'),c=document.createElement('input'),x=document.createElement('button'),f=document.createElement('iframe');
  b.textContent=t('Blocks 2D and 3D','Bloques 2D y 3D');c.type='checkbox';c.setAttribute('role','switch');c.checked=raise;c.onchange=()=>{raise=c.checked};l.append(c,t('Raise 2D blocks in 3D','Levantar los 2D en 3D'));x.type='button';x.textContent='×';x.setAttribute('aria-label',t('Close','Cerrar'));x.onclick=()=>open();h.append(b,l,x);
  f.title=t('Block library','Biblioteca de bloques');f.src='/blocks/?'+new URLSearchParams({embed:'cad',lang:t('en','es'),dimension:dim||'3D',...(dim==='3D'?{category:'models3d'}:{})});box.append(h,f);document.body.append(box);f.addEventListener('load',()=>{try{f.contentDocument.addEventListener('pointerdown',focused,true)}catch{}});say(t('Press Insert on a block, or drag it onto the model.','Tocá Insertar en un bloque, o arrastralo al modelo.'))}
 focused();return {open,take}}
