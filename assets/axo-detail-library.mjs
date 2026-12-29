/* One live catalogue: validated original model-space AXO example files, not new project geometry. */
const ROOT='/axo/detail-library/';
const LABELS={
 'window-head':['Window head / lintel zone','Cabezal / zona de dintel de ventana'],
 'window-sill':['Window sill','Antepecho de ventana'],
 'window-jamb':['Window jamb','Jamba de ventana'],
 'door-threshold':['Door threshold','Umbral de puerta'],
 'stair-slab':['Stair / slab encounter','Encuentro escalera / losa'],
 'wall-roof':['Wall / roof encounter','Encuentro muro / cubierta'],
 'wall-column':['Wall / column encounter','Encuentro muro / columna'],
 'column-slab':['Column / slab encounter','Encuentro columna / losa'],
 'column-beam':['Column / beam encounter','Encuentro columna / viga'],
 'wall-footing':['Wall / foundation encounter','Encuentro muro / fundación']
};
const SHA=/^[a-f0-9]{64}$/;
export function validatedDetails(manifest){
 const rows=Array.isArray(manifest?.files)?manifest.files:[],seen=new Set();
 return rows.filter(x=>{
  if(!x||typeof x.file!=='string'||!/^[-a-z0-9]+\.dwg$/.test(x.file)||seen.has(x.file)||x.signature!=='AC1015'||x.units!=='metres (INSUNITS=6)'||!Number.isInteger(x.block_entities)||x.block_entities<=0||x.roundtrip_lines_equal!==true||x.roundtrip_layer_lineweights_equal!==true||x.dxfaudit_errors!==0||x.dxfaudit_fixes!==0||!SHA.test(x.dxf_sha256)||!SHA.test(x.dwg_sha256))return false;
  seen.add(x.file);return true;
 }).map(x=>{const stem=x.file.slice(0,-4),fallback=stem.replace(/-/g,' '),[en,es]=LABELS[stem]||[fallback,fallback];return {id:'axo-detail-'+stem,stem,cat:'detail',axoDetail:true,es:'AXO · '+es,en:'AXO · '+en,tags:'AXO detalle detalle constructivo conceptual ejemplo '+stem+' '+es,tagsEn:'AXO construction detail example '+en,url:ROOT+stem+'.dxf',dwg:ROOT+x.file,source:x};});
}
export async function detailBytes(item,ext,fetcher=fetch){
 if(!item?.axoDetail||!['dxf','dwg'].includes(ext))throw Error('Invalid detail');
 const u=ext==='dwg'?item.dwg:item.url,expect=item.source[ext+'_sha256'];
 if(u!==ROOT+item.stem+'.'+ext||!SHA.test(expect))throw Error('Invalid catalogue URL');
 const r=await fetcher(u,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
 const bytes=await r.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>1024*1024)throw Error('Invalid file size');
 const digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==expect)throw Error('Detail file validation mismatch');
 if(ext==='dwg'&&new TextDecoder().decode(bytes.slice(0,6))!==item.source.signature)throw Error('Invalid DWG signature');
 return bytes;
}
export async function detailText(item,fetcher=fetch){return new TextDecoder().decode(await detailBytes(item,'dxf',fetcher));}
export async function detailPreview(text,expected){
 if(!globalThis.CAD2DDxfParser)await import('../cad-dxf-parser.js');
 const parser=globalThis.CAD2DDxfParser,raw=parser.parse(text),exploded=parser.parse(text,{explodeInserts:true});
 if(raw.unitCode!==6||!raw.entities.some(e=>e.type==='blockRef')||!Object.keys(raw.blocks).length)throw Error('No metre-space editable detail block');
 const lines=exploded.entities.filter(e=>e.type==='line'&&e.a&&e.b);
 if(lines.length!==expected||lines.length>10000||lines.some(e=>![e.a.x,e.a.y,e.b.x,e.b.y].every(Number.isFinite)))throw Error('Detail geometry validation mismatch');
 const pts=lines.flatMap(e=>[e.a,e.b]),x=Math.min(...pts.map(p=>p.x)),y=Math.min(...pts.map(p=>p.y)),w=Math.max(...pts.map(p=>p.x))-x,h=Math.max(...pts.map(p=>p.y))-y,k=Math.min(216/Math.max(w,1e-8),116/Math.max(h,1e-8)),X=(v)=>+(12+(216-w*k)/2+(v-x)*k).toFixed(3),Y=(v)=>+(12+(116-h*k)/2+(y+h-v)*k).toFixed(3);
 const layers=new Map(exploded.layers.map(l=>[l.id,l]));
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140"><rect width="240" height="140" fill="#fbf8f1"/>'+lines.map(e=>'<line x1="'+X(e.a.x)+'" y1="'+Y(e.a.y)+'" x2="'+X(e.b.x)+'" y2="'+Y(e.b.y)+'" stroke="#303a42" stroke-width="'+Math.max(.7,Math.min(2,(layers.get(e.layer)?.width||.25)*4))+'" stroke-linecap="round"/>').join('')+'</svg>';
 return {svg,lineCount:lines.length,bounds:[x,y,x+w,y+h],unitCode:6};
}
export async function loadAxoDetails(fetcher=fetch){
 const r=await fetcher(ROOT+'validation.json',{cache:'no-store'});if(!r.ok)throw Error('AXO catalogue HTTP '+r.status);
 const items=validatedDetails(await r.json()),results=await Promise.allSettled(items.map(async x=>{
  const text=await detailText(x,fetcher),preview=await detailPreview(text,x.source.block_entities);
  return {...x,image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview.svg),preview,sourceText:text,reviewStatus:'schematic-reference'};
 }));
 const good=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
 if(good.length!==items.length)console.warn('Some AXO detail files failed verification',items.length-good.length);
 if(items.length&&!good.length)throw Error('No verified AXO details');
 return good;
}
