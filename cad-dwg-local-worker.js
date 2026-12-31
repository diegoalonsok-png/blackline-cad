/* Local DWG/DXF converter. No model uploads. */
let kernel;
// Preserve the existing EOF-marker detection in the worker.
// Return an offset for a zero-copy view of the input bytes.
function cadDwgTrailerOffset(raw){
 const marker=new TextEncoder().encode('CAD2D-PROJECT-JSON');
 const white=b=>b===10||b===13||b===32||b===9;
 for(let i=0;i<=raw.length-marker.length;i++){
  if(raw[i]!==marker[0])continue;
  let j=1;while(j<marker.length&&raw[i+j]===marker[j])j++;
  if(j!==marker.length)continue;
  let k=i-1;while(k>=0&&white(raw[k]))k--;
  if(k>=2&&raw[k-2]===69&&raw[k-1]===79&&raw[k]===70)return i;
 }
 return raw.length;
}

self.onmessage=async e=>{
 try{
  const {bytes,direction,allowPartial=false,preview}=e.data;
  if(!(bytes instanceof ArrayBuffer)||!['dwg-dxf','dxf-dwg'].includes(direction))throw Error('Solicitud inválida');
  if(!kernel)kernel=import('./dwg-wasm/pkg/blackline_dwg.js?v=20261123-wasm-v4').then(async m=>{const url=new URL('./dwg-wasm/pkg/blackline_dwg_bg.wasm?v=20261123-wasm-v4',self.location.href);const res=await fetch(url,{cache:'no-cache'});if(!res.ok)throw Error('WASM HTTP '+res.status);const bytes=await res.arrayBuffer();if(new Uint8Array(bytes,0,4).join(',')!=='0,97,115,109')throw Error('El servidor no devolvió un binario WebAssembly válido');await m.default({module_or_path:bytes});return m}).catch(err=>{kernel=null;throw Error('No pudo iniciarse el motor DWG: '+String(err?.message||err))});
  const m=await kernel;
  const input=new Uint8Array(bytes);
  let source=direction==='dxf-dwg'?input.subarray(0,cadDwgTrailerOffset(input)):input;
  // Sin hoja definida, el DWG no se puede imprimir en otro CAD.
  if(direction==='dxf-dwg')try{source=(await import('./cad-pagina.mjs?v=1')).withPage(source)}catch{}
  if(allowPartial&&typeof m.dwg_to_dxf_partial!=='function')throw Error('La apertura parcial aún no está publicada');
  const result=direction==='dwg-dxf'?(allowPartial?m.dwg_to_dxf_partial(source):m.dwg_to_dxf(source)):(preview instanceof ArrayBuffer&&typeof m.dxf_to_dwg_with_preview==='function'?m.dxf_to_dwg_with_preview(source,new Uint8Array(preview)):m.dxf_to_dwg(source));
  if(!(result instanceof Uint8Array)||!result.length)throw Error('Salida vacía');
  const output=result.slice().buffer;
  self.postMessage({output,previewEmbedded:direction==='dxf-dwg'&&preview instanceof ArrayBuffer&&typeof m.dxf_to_dwg_with_preview==='function'},[output]);
 }catch(e){self.postMessage({error:String(e?.message||e)})}
};
