/* Blackline Mind · el cuerpo calloso en el navegador: Rust compilado a WebAssembly, entrenado en PyTorch. Decide qué región atiende y aprende de las correcciones. */
export const KINDS=['talk','fact','reason','idea','code','draw','memory'];
const KEY='blackline-mind-route',D=4096;
export const plain=s=>String(s).toLowerCase().normalize('NFKD').replace(/\p{Mn}/gu,'').replace(/[¡¿«»“”‘’–—…·]/g,' ');
export async function callosum(wasm,net){const get=async f=>{const r=await fetch(new URL(f+'?v=2',import.meta.url));if(!r.ok)throw Error(f);return r.arrayBuffer()},{instance:{exports:w}}=await WebAssembly.instantiate(wasm||await get('callosum.wasm'),{}),B=new Uint8Array(net||await get('callosum.bin')),u8=(p,n)=>new Uint8Array(w.memory.buffer,p,n),f32=(p,n)=>new Float32Array(w.memory.buffer,p,n);u8(w.net(),B.length).set(B);
 // Lo aprendido se guarda como la lista de correcciones y se repasa al abrir: así ocupa poco y se puede borrar.
 let past=[];try{past=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{}const put=q=>{const b=new TextEncoder().encode(plain(q)).slice(0,1200);u8(w.input(),b.length).set(b);return b.length},teach=(q,k)=>w.teach(put(q),k,.6);for(const [q,k] of past)teach(q,k);
 return {route(q){const k=w.route(put(q)),p=f32(w.out(),KINDS.length)[k];const same=!!w.agree();return {kind:KINDS[k],p,same,sure:p>.6&&same||p>.85}},
  teach(q,kind){const k=KINDS.indexOf(kind);if(k<0)return;teach(q,k);past=past.filter(x=>x[0]!==q).concat([[String(q).slice(0,300),k]]).slice(-150);try{localStorage.setItem(KEY,JSON.stringify(past))}catch{}},
  forget(){past=[];f32(w.own(),D*KINDS.length).fill(0);try{localStorage.removeItem(KEY)}catch{}},get taught(){return past.length}}}
