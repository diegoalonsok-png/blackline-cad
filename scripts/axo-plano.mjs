/* Dibuja bloques de la paleta con el motor plano de Axo (flat.js), sin navegador (26 dic 2026).
   node scripts/axo-plano.mjs <carpeta de salida> <ancho> <alto> <id…>   Deja <id>.rgba (doble tamaño) y <id>.json con la medida.
   Lo usa scripts/casa3d-miniaturas.py para las miniaturas de Axo y las vistas de Blocks. */
import fs from 'node:fs';
const [out,W,H,...ids]=process.argv.slice(2),root=new URL('../',import.meta.url).pathname.replace(/\/$/,'');
globalThis.ImageData=class{constructor(w,h){this.width=w;this.height=h;this.data=new Uint8ClampedArray(w*h*4)}};
const canvas=()=>({width:1,height:1,getContext:()=>({putImageData(){},drawImage(){},fillRect(){}}),toDataURL:()=>''});
globalThis.document={createElement:()=>canvas()};globalThis.window=globalThis;
globalThis.fetch=async u=>{const p=root+String(u).split('?')[0];if(!p.startsWith(root+'/axo/')||p.includes('..')||!fs.existsSync(p))return {ok:false};const b=fs.readFileSync(p);return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}};
const K=await import('../axo/kit.mjs'),M=await import('../axo/model.mjs'),{FlatStage}=await import('../axo/flat.js');fs.mkdirSync(out,{recursive:true});
for(const id of ids){await K.need([{o:'kit',id}]);const s=new FlatStage(canvas());[s.az,s.el]=[35,24];s.load(M.build({type:'blank',ground:'none',extra:[{o:'kit',id}]}),'plugin');s.pad=[H*.06,W*.05,H*.06,W*.05];s.resize(+W,+H,1);s.paint(2);fs.writeFileSync(`${out}/${id}.rgba`,Buffer.from(s.im.data.buffer));fs.writeFileSync(`${out}/${id}.json`,JSON.stringify([s.im.width,s.im.height]))}
