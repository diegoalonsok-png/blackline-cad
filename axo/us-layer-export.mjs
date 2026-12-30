/* Explicit USA export-copy bridge for AXO; the current model and normal R12
 * export remain untouched. A local converter modernizes the legacy DXF, then
 * the shared USA profile is applied and verified through a second roundtrip.
 * No conversion is offered if semantic geometry or layer records change. */
const CODE=['LINE','3DFACE','INSERT','TEXT'],key=s=>String(s??'').trim().toUpperCase(),finite=Number.isFinite;
export function parseRecords(source){
 const a=String(source).replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');if(a.length%2)throw Error('Invalid DXF pair count');
 const out=[];let row=[];for(let i=0;i<a.length;i+=2){const c=+a[i].trim(),v=a[i+1];if(!a[i].trim()||!Number.isInteger(c))throw Error('Invalid DXF group');if(c===0&&row.length){out.push(row);row=[]}row.push([c,v])}if(row.length)out.push(row);return out
}
const val=(r,c,d='')=>r.find(p=>p[0]===c)?.[1]??d,kind=r=>key(r[0]?.[1]),set=(r,c,v)=>{const i=r.findIndex(p=>p[0]===c);if(i<0)r.push([c,String(v)]);else r[i]=[c,String(v)]};
const text=r=>r.flat().flat().join('\r\n')+'\r\n';
function visit(rows,fn){let section='',table='',block='';for(const r of rows){const k=kind(r);if(k==='SECTION')section=key(val(r,2));if(section==='TABLES'&&k==='TABLE')table=key(val(r,2));if(section==='BLOCKS'&&k==='BLOCK')block=key(val(r,2));fn(r,k,section,table,block);if(k==='ENDBLK')block='';if(k==='ENDTAB')table='';if(k==='ENDSEC'){section=table=block=''}}}
export function layerRecords(rows){const out=new Map();visit(rows,(r,k,s,t)=>{if(s==='TABLES'&&t==='LAYER'&&k==='LAYER'){const name=val(r,2);if(!name||out.has(key(name)))throw Error('Duplicate layer');out.set(key(name),r)}});return out}
function geometry(rows,mapping={}){
 if(rows.length>250000)throw Error('Export too large for exact local audit');const out=[];const number=(r,c,d=0)=>{const v=Number(val(r,c,d));if(!finite(v))throw Error('Invalid geometry numeric field');return v};
 visit(rows,(r,k,s,_,block)=>{const b=s==='BLOCKS'&&block&&!block.startsWith('*');const model=s==='ENTITIES'&&!['SECTION','ENDSEC'].includes(k);if(!b&&!model)return;if(b&&k==='ENDBLK')return;
  if(!CODE.includes(k)&&!(b&&k==='BLOCK'))throw Error('Unsupported AXO export entity '+k);
  let layer=key(val(r,8,'0'));if(model)layer=key(mapping[layer]||layer);
  const v=[],codes=k==='LINE'?[10,20,30,11,21,31,39]:k==='3DFACE'?[10,20,30,11,21,31,12,22,32,13,23,33,70]:k==='INSERT'?[10,20,30,41,42,43,50,70,71,44,45]:k==='TEXT'?[10,20,30,40,50,41,51,71,72,73,11,21,31,39]:[10,20,30];
  for(const c of codes)v.push(number(r,c,(k==='INSERT'&&[41,42,43,70,71].includes(c)||k==='TEXT'&&c===41)?1:0));
  for(const c of [210,220,230])v.push(number(r,c,c===230?1:0));const label=k==='TEXT'?val(r,1):k==='INSERT'||k==='BLOCK'?key(val(r,2)):'';
  // Blocks remain independently editable and exact member-layer associations preserved.
  out.push({id:[b?block:'MODEL',k,layer,label].join('|'),v});
 });
 if(!out.length)throw Error('Empty DXF geometry');return out
}
export function assertSameGeometry(a,b,mapping={}){
 const L=geometry(parseRecords(a),mapping),R=geometry(parseRecords(b));if(L.length!==R.length)throw Error('Entity count changed: '+L.length+' / '+R.length);
 const groups=new Map();for(const q of R){if(!groups.has(q.id))groups.set(q.id,[]);groups.get(q.id).push(q.v)}
 for(const q of L){const g=groups.get(q.id)||[],i=g.findIndex(a=>a.length===q.v.length&&a.every((v,j)=>Math.abs(v-q.v[j])<=1e-6+1e-9*Math.abs(v)));if(i<0)throw Error('Geometry, block or layer changed: '+q.id);g.splice(i,1)}
 return L.length
}
export function extendLegacy(source,profile){
 const rows=parseRecords(source),original=layerRecords(rows),layers=profile.list.filter(q=>!original.has(key(q.name))),added=layers.map(q=>[[0,'LAYER'],[2,q.name],[70,'0'],[62,'7'],[6,'CONTINUOUS']]);let where=-1;
 visit(rows,(r,k,s,t)=>{if(s==='TABLES'&&t==='LAYER'&&k==='TABLE')set(r,70,original.size+added.length);if(s==='TABLES'&&t==='LAYER'&&k==='ENDTAB')where=rows.indexOf(r)});
 if(where<0)throw Error('Native R12 layer table missing');rows.splice(where,0,...added);return {source:text(rows),added:layers,original:[...original.keys()]}
}
export function enrichModern(source,profile,added,mapping){
 const rows=parseRecords(source),R=layerRecords(rows),addedNames=new Set(added.map(q=>key(q.name))),styles=[];
 for(const [name,r] of R){const d=added.find(q=>key(q.name)===name);if(d){/* Newly added preset layer has no source metadata to retain. Canonical CAD2D3D record order is proven by #1073. */const handle=val(r,5),owner=val(r,330);if(!handle||!owner)throw Error('Missing layer handles after modernization');r.splice(0,r.length,[0,'LAYER'],[5,handle],[330,owner],[100,'AcDbSymbolTableRecord'],[100,'AcDbLayerTableRecord'],[2,d.name],[70,'0'],[62,'7'],[420,String(parseInt(d.color.slice(1),16))],[6,d.linetype],[370,String(Math.round(d.width*100))],...(d.plot?[]:[[290,'0']]))}styles.push({name:val(r,2),width:d?.width??Number(val(r,370,25))/100,linetype:d?.linetype??val(r,6,'CONTINUOUS'),color:d?.color??'#ffffff',plot:d?.plot??val(r,290,'1')!=='0'})}
 if(addedNames.size!==styles.filter(q=>addedNames.has(key(q.name))).length)throw Error('Converter lost preset layer definitions');
 // Reject existing conflicting preset layers rather than silently overwrite them.
 const bad=profile.conflicts(styles).filter(n=>!addedNames.has(key(n)));if(bad.length)throw Error('Existing conflicting USA layers retained: '+bad.join(', '));
 const checked={};for(const [a,b] of Object.entries(mapping)){if(key(a)==='0'||!R.has(key(a))||!profile.list.some(q=>q.name===key(b)))throw Error('Invalid mapping');if(key(a)!==key(b))checked[key(a)]=key(b)}
 return profile.profileDXF(text(rows),styles,checked,true).text
}
export function assertLayers(source,profile,original,phase=''){
 const R=layerRecords(parseRecords(source));for(const n of original)if(!R.has(n))throw Error('Original layer lost: '+n);
 for(const q of profile.list){const r=R.get(q.name);if(!r||Number(val(r,370,'25'))!==Math.round(q.width*100)||key(val(r,6))!==q.linetype||(val(r,290,'1')!=='0')!==q.plot)throw Error('Layer style failed '+phase+': '+q.name+' expected '+q.linetype+'/'+Math.round(q.width*100)+'/'+Number(q.plot)+' found '+(r?[val(r,6),val(r,370,'25'),val(r,290,'1')].join('/'):'missing'))}
 return R.size
}
const enc=s=>new TextEncoder().encode(s).buffer,dec=b=>new TextDecoder().decode(b);
export async function buildUSAExport(source,profile,convert,mapping={}){
 const P=extendLegacy(source,profile),legacy=P.source;const firstDWG=await convert(enc(legacy),'dxf-dwg',false),modern=dec(await convert(firstDWG,'dwg-dxf',false));assertSameGeometry(source,modern);
 let q=enrichModern(modern,profile,P.added,mapping);assertSameGeometry(source,q,mapping);assertLayers(q,profile,P.original,'before DWG');
 const dwg=await convert(enc(q),'dxf-dwg',false);if(!/^AC10[0-9]{2}$/.test(new TextDecoder().decode(dwg.slice(0,6))))throw Error('Invalid DWG output');
 const reopen=dec(await convert(dwg.slice(0),'dwg-dxf',false)),count=assertSameGeometry(source,reopen,mapping),layers=assertLayers(reopen,profile,P.original,'after DWG reopen');
 return {dxf:q,dwg,count,layers}
}
export async function openUSAExport({build,convert,save,t,name}){
 const module=await import('../cad-capas.js?v=20261230-us-profile1'),profile=module.default||globalThis.BlacklineUSLayerProfile;if(!profile)throw Error('USA profile unavailable');
 const dialog=document.createElement('dialog'),h=document.createElement('h3');h.textContent=t('USA layer export copy','Exportar copia con capas USA');dialog.style.cssText='max-width:min(680px,92vw);max-height:80vh;overflow:auto;padding:16px;border-radius:12px;border:1px solid #68717d;background:#25292f;color:white';dialog.append(h);
 const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''}),p=make('p',t('Explicit mapping only. The model and normal export are unchanged. Existing conflicting USA definitions or unsupported geometry stop the export.','Mapeo explícito. No modifica el modelo ni la exportación normal. Si hay definiciones USA en conflicto o geometría no compatible, se detiene la exportación.'));dialog.append(p);
 const mode=make('select');mode.append(new Option(t('2D plan','Planta 2D'),'plan'),new Option(t('3D model','Modelo 3D'),'3d'));const rows=make('div'),status=make('p'),close=make('button',t('Close','Cerrar')),dxf=make('button','DXF · USA'),dwg=make('button','DWG · USA');dialog.append(mode,rows,dxf,dwg,close,status);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});let src,fields=[];const render=async()=>{dxf.disabled=dwg.disabled=true;rows.replaceChildren();fields=[];try{src=await build(mode.value);const names=layerRecords(parseRecords(src));for(const n of names.keys()){if(n==='0')continue;const line=make('label',n+' '),sel=make('select');sel.append(new Option(t('Keep original','Conservar original'),' '));for(const x of profile.list)sel.append(new Option(x.name,x.name));line.style.cssText='display:grid;grid-template-columns:1fr minmax(120px,50%);margin:4px 0';line.append(sel);rows.append(line);fields.push([n,sel])}dxf.disabled=dwg.disabled=false;status.textContent=t('29 USA layer definitions, explicit mapping optional.','29 definiciones de capas USA, mapeo explícito opcional.')}catch(e){status.textContent=String(e.message||e)}};mode.onchange=render;close.onclick=()=>dialog.close();let busy=false;
 const go=async fmt=>{if(busy||!src)return;busy=true;mode.disabled=dxf.disabled=dwg.disabled=close.disabled=true;status.textContent=t('Checking local conversion and exact geometry…','Comprobando conversión local y geometría exacta…');try{const map=Object.fromEntries(fields.filter(([,s])=>s.value.trim()).map(([n,s])=>[n,s.value]));const x=await buildUSAExport(src,profile,convert,map);save(fmt==='dxf'?x.dxf:x.dwg,name()+'-usa-'+mode.value+'.'+fmt,fmt==='dxf'?'application/dxf':'application/acad');status.textContent=t('Verified exported copy: ','Copia verificada: ')+x.count+' entities / '+x.layers+' layers'}catch(e){status.textContent=t('Export stopped, model unchanged: ','Exportación detenida, modelo intacto: ')+String(e.message||e)}finally{busy=false;mode.disabled=dxf.disabled=dwg.disabled=close.disabled=false}};dxf.onclick=()=>go('dxf');dwg.onclick=()=>go('dwg');dialog.showModal();await render()
}
