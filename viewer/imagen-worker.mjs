/* Blackline · lee la imagen fuera de la pantalla, para que la página nunca se trabe. */
import {readImage,drawing,organise,dxf,scaleOf} from '/convert/plano-imagen.mjs?v=13';
import {withPage} from '/cad-pagina.mjs?v=1';
import {abrir} from '/convert/plano-reconocer.mjs?v=1';
/* El reconocedor de piezas: 230 KB, se baja una vez y corre acá. Si no llega, quedan las reglas. */
const RED=fetch('/assets/piezas/piezas-1.bin').then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&abrir(b)).catch(()=>null);
let R=null;
/* El DXF sale con hoja: sin ella ningún CAD lo imprime. */const page=t=>{const b=withPage(new TextEncoder().encode(t));return new TextDecoder('latin1').decode(b)};
function make(k,{clean=true,want,drop,place}={}){const o=organise(drawing(R,k),{clean:clean!==false,want,drop,place});return {dxf:page(dxf(o)),count:o.count,house:o.house,openings:o.openings,gaps:o.gaps,doubts:o.doubts,match:o.match,blocks:o.blocks.map(({ids,...b})=>b),entities:o.entities.map(({wall,solid,text,...e})=>e),k,h:R.h}}
onmessage=async e=>{const m=e.data;try{if(m.rgba){const red=await RED;R=readImage(new Uint8Array(m.rgba),m.w,m.h,m.opt||{});const g=scaleOf(R,red);let k=g?.k;if(!(k>.0005&&k<.2))k=12/Math.max(R.w,R.h);/* El muro más largo, para escribir su medida real. */let ref=null;for(const p of R.walls)p.forEach((a,i)=>{const b=p[(i+1)%p.length],l=Math.abs(a[0]-b[0]);if(Math.abs(a[1]-b[1])<1&&(!ref||l>ref.l))ref={l,a,b}});if(!ref)for(const s of R.lines){const l=Math.abs(s.a[0]-s.b[0]);if(!ref||l>ref.l)ref={l,a:s.a,b:s.b}}postMessage({id:m.id,ok:true,by:g?.by||null,ref:ref&&{a:ref.a,b:ref.b},tilt:R.tilt,...make(k,m)})}else if(R)postMessage({id:m.id,ok:true,...make(m.k,m)})}catch(x){postMessage({id:m.id,ok:false,error:String(x?.message||x)})}};
