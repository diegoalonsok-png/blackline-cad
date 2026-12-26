// Un modelo libre (CC0) de Poly Haven como un solo GLB: forma, materiales y texturas a 1K, en metros. Lo piden Blocks, el CAD y Axo.
// La dirección de cada archivo sale siempre del índice de Poly Haven, nunca del pedido. Los datos pasan de largo, sin juntarse en memoria.
const agent="BlacklineBlocks/1.0 (+https://blackline-cad.org/blocks/)",MAX=48e6,up=n=>n+3&~3;
const fail=(t,s)=>new Response(t,{status:s,headers:{"Cache-Control":"public,max-age=60","X-Content-Type-Options":"nosniff"}});
const bring=u=>fetch(u,{redirect:"error",headers:{"User-Agent":agent},cf:{cacheEverything:true,cacheTtl:604800}});
const official=f=>{const u=new URL(f.url);if(u.protocol!=="https:"||u.hostname!=="dl.polyhaven.org")throw Error("source");return u};
/** Reúne buffers e imágenes en un solo buffer. Devuelve la cabecera del GLB y la lista de archivos que siguen, con su lugar. */
export function assemble(json,include,light){
 const J=structuredClone(json),files=[],start=[];let at=0;J.bufferViews||=[];
 for(const b of J.buffers||[]){const f=typeof b.uri==="string"&&Object.hasOwn(include,b.uri)?include[b.uri]:null;if(!f||f.size!==b.byteLength)throw Error("buffer");start.push(at);files.push({f,size:f.size});at+=up(f.size)}
 /* Un modelo pesado viaja con su color y sin los mapas de relieve y brillo. */if(light){const keep=new Set();for(const m of J.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;delete m.extensions;if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness.metallicRoughnessTexture;const t=m.pbrMetallicRoughness?.baseColorTexture;if(t){keep.add(J.textures[t.index].source)}}J.textures=(J.textures||[]).map(t=>({...t}));const list=[...keep],was=J.images||[];J.images=list.map(i=>was[i]);const map=new Map(),tex=[];for(const m of J.materials||[]){const t=m.pbrMetallicRoughness?.baseColorTexture;if(!t)continue;if(!map.has(t.index)){map.set(t.index,tex.length);tex.push({...J.textures[t.index],source:list.indexOf(J.textures[t.index].source)})}t.index=map.get(t.index)}J.textures=tex;for(const k of ['images','textures'])if(!J[k].length)delete J[k]}
 if(!start.length)throw Error("buffer");
 for(const v of J.bufferViews){v.byteOffset=(v.byteOffset||0)+start[v.buffer||0];v.buffer=0}
 for(const im of J.images||[]){if(im.bufferView!==undefined)continue;const f=typeof im.uri==="string"&&Object.hasOwn(include,im.uri)?include[im.uri]:null;if(!f||!(f.size>0))throw Error("image");im.mimeType=/\.png$/i.test(im.uri)?"image/png":"image/jpeg";delete im.uri;im.bufferView=J.bufferViews.length;J.bufferViews.push({buffer:0,byteOffset:at,byteLength:f.size});files.push({f,size:f.size});at+=up(f.size)}
 J.buffers=[{byteLength:at}];const text=new TextEncoder().encode(JSON.stringify(J)),n=up(text.length),head=new Uint8Array(12+8+n+8),d=new DataView(head.buffer);head.fill(32,20,20+n);head.set(text,20);
 d.setUint32(0,0x46546C67,true);d.setUint32(4,2,true);d.setUint32(8,head.length+at,true);d.setUint32(12,n,true);d.setUint32(16,0x4E4F534A,true);d.setUint32(20+n,at,true);d.setUint32(24+n,0x004E4942,true);
 return {head,files,total:head.length+at};
}
export async function onRequestGet({params,waitUntil}){
 const id=/^([a-z0-9_-]{1,100})\.glb$/i.exec(String(params.name))?.[1];if(!id)return fail("Invalid model",400);
 try{
  const res=await fetch("https://api.polyhaven.com/files/"+encodeURIComponent(id),{headers:{"User-Agent":agent,"Accept":"application/json"},cf:{cacheEverything:true,cacheTtl:86400}});if(!res.ok)return fail("Model unavailable",res.status===404?404:502);
  const g=(await res.json())?.gltf?.["1k"]?.gltf;if(!g?.include)return fail("Model unavailable",404);
  const q=await bring(official(g));if(!q.ok)throw Error("gltf");const doc=await q.json();let pack=assemble(doc,g.include);if(pack.total>17e6)pack=assemble(doc,g.include,true);const {head,files,total}=pack;if(total>MAX)return fail("Model too large",413);for(const x of files)x.url=official(x.f);
  const {readable,writable}=typeof FixedLengthStream==="function"?new FixedLengthStream(total):new TransformStream();
  const job=(async()=>{let w=writable.getWriter();try{await w.write(head);for(const x of files){const r=await bring(x.url);if(!r.ok||!r.body)throw Error("file");w.releaseLock();await r.body.pipeTo(writable,{preventClose:true});w=writable.getWriter();const gap=up(x.size)-x.size;if(gap)await w.write(new Uint8Array(gap))}await w.close()}catch(e){await w.abort(e).catch(()=>{})}})();waitUntil?.(job);
  return new Response(readable,{headers:{"Content-Type":"model/gltf-binary","Cache-Control":"public,max-age=604800","X-Content-Type-Options":"nosniff"}});
 }catch(e){return fail("Model unavailable",502)}
}
