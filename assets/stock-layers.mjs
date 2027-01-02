/* Entrega del catálogo. Sólo se modifica la copia DXF del stock antes de
   insertarla o bajarla. Se conservan unidades, vértices, INSERT, cotas y
   definiciones de bloque. Las piezas heredan color y pluma de la familia. */
const paths=/\/assets\/(?:arq-tipologias|ambientes|seleccion|arq-room-cad|plans-vectorized|arq-reference-dxf)\/v1\/(?:sheets\/)?([a-z0-9_-]+)\.dxf(?:\.gz)?(?:[?#].*)?$/i;
const families=[
 ['SANITARIOS',/^(?:SAN_|BATH_|WC|BIDET)/,[
  [/BIDET/,'BIDET'],[/WC|INODOR/,'INODOROS'],[/DUCHA|SHOWER/,'DUCHAS'],[/BANERA|TUB/,'BANERAS'],[/LAV|BASIN/,'LAVATORIOS']]],
 ['LAVADERO',/^KQ_(?:TERMO|PILETA|LAVARROP)/,[
  [/TERMO/,'TERMOTANQUES'],[/LAVARROP/,'LAVARROPAS'],[/PILETA/,'PILETAS']]],
 ['COCINA',/^KQ_|^KITCH_|^BAJOMESADA/,[
  [/HELADER|FRIDGE/,'HELADERAS'],[/MESADA|COUNTER/,'MESADAS'],[/COCINA|ANAFE|COOKTOP/,'ANAFES'],[/BACHA|SINK/,'BACHAS']]],
 ['MOBILIARIO',/^(?:MOB_|DOR_|SOFA|BUTACA|CAMA|COMEDOR|DESK|CHAIR|WARDROBE|TV_|TABLE_|PLACARD)/,[
  [/CAMA|QUEEN|KING/,'CAMAS'],[/PLACARD|WARDROBE/,'PLACARES'],[/COMODA/,'COMODAS'],[/ESCRITORIO|DESK/,'ESCRITORIOS'],
  [/RATONA|MESA|TABLE|COMEDOR/,'MESAS'],[/SOFA/,'SOFAS'],[/SILLON|BUTACA/,'SILLONES'],[/CHAIR/,'SILLAS'],[/BIBLIOT/,'BIBLIOTECAS'],[/TV/,'TV']]]
];
function typeFor(id,type,layer,name){
 if(/^(?:HATCH|SOLID)$/.test(type))return /muro|wall/i.test(layer)?'HATCH_MUROS':null;
 if(/^(?:TEXT|MTEXT|DIMENSION|LEADER|VIEWPORT)$/.test(type))return null;
 if(/^sel-/.test(id)&&/^(?:CONTORNO|DETALLE)$/.test(layer)){
  const use=[
   [/^escalera-caracol/,'ESCALERAS_CARACOL'],[/^(?:cocina-[alu]|cocina-isla)/,'COCINA_MESADAS'],
   [/^anafe/,'COCINA_ANAFES'],[/^bacha/,'COCINA_BACHAS'],[/^inodoro/,'SANITARIOS_INODOROS'],[/^bidet/,'SANITARIOS_BIDET'],
   [/^ducha/,'SANITARIOS_DUCHAS'],[/^(?:banera|jacuzzi)/,'SANITARIOS_BANERAS'],[/^vanitory/,'SANITARIOS_LAVATORIOS'],
   [/^(?:cama|cuna)/,'MOBILIARIO_CAMAS'],[/^placard/,'MOBILIARIO_PLACARES'],[/^sofa/,'MOBILIARIO_SOFAS'],
   [/^sillon/,'MOBILIARIO_SILLONES'],[/^(?:mesa|reunion)/,'MOBILIARIO_MESAS'],[/^(?:escritorio|puesto)/,'MOBILIARIO_ESCRITORIOS'],
   [/^(?:arbol|palmera)/,'VEGETACION'],[/^auto/,'VEHICULOS']
  ].find(([pattern])=>pattern.test(id.slice(4)));
  return use?use[1]+'_'+layer:null;
 }
 if(layer==='ESCALERA')return 'ESCALERAS';
 if(layer==='BARANDAS')return 'BARANDAS_PASAMANOS';
 if(type!=='INSERT')return null;
 if(/escaler|stair/i.test(name))return /espiral|caracol|spiral/i.test(name)?'ESCALERAS_CARACOL':'ESCALERAS';
 if(/puert.*corred|slid.*door|pocket.*door/i.test(name))return 'PUERTAS_CORREDIZAS';
 if(!/^(?:CAD2D3D|BL)_/i.test(name)||!/^(?:EQUIPAMIENTO|MOBILIARIO|SANITARIOS|COCINA|A-FURN(?:ITURE)?|A-FIXT(?:URES)?|A-KITCH|A-EQUIPMENT|A-CASE(?:WORK)?)$/.test(layer))return null;
 const key=name.toUpperCase().replace(/^(?:CAD2D3D|BL)_/,'');
 if(/BATH_(?:DOOR|WINDOW)/.test(key))return null;
 if(/^SINK/.test(key))return layer==='A-KITCH'?'COCINA_BACHAS':'SANITARIOS_LAVATORIOS';
 const family=families.find(([,re])=>re.test(key));
 const sub=family?.[2].find(([re])=>re.test(key));
 return sub?family[0]+'_'+sub[1]:null;
}

export function stockDXF(text,url){
 const id=paths.exec('/'+String(url||'').replace(/^\/+/,''))?.[1];
 if(!id)return text;
 const nl=text.includes('\r\n')?'\r\n':'\n',lines=text.split(nl),layers=new Map(),used=new Map(),edits=[];
 let section='',table='',index=-1,count=-1,seed=-1,h=0;
 for(let i=0;i+1<lines.length;){
  if(+lines[i]!==0){i+=2;continue}
  const start=i,type=lines[i+1].trim(),codes=new Map();
  for(i+=2;i+1<lines.length&&+lines[i]!==0;i+=2){
   const c=+lines[i],v=lines[i+1].trim();
   if(!codes.has(c))codes.set(c,i+1);
   if(c===9&&v==='$HANDSEED')seed=i+3;
   if(c===5||c===105)h=Math.max(h,parseInt(v,16)||0);
  }
  const value=k=>lines[codes.get(k)]?.trim()||'';
  if(type==='SECTION')section=value(2);
  if(type==='ENDSEC')section='';
  if(section==='TABLES'){
   if(type==='TABLE'){table=value(2);if(table==='LAYER')count=codes.get(70)}
   if(type==='LAYER'&&table==='LAYER')layers.set(value(2),[start,i]);
   if(type==='ENDTAB'&&table==='LAYER'){index=start;table=''}
  }
  if(section!=='ENTITIES'||!codes.has(8)||value(67)==='1')continue;
  const layer=value(8),next=typeFor(id,type,layer,value(2));
  if(!next||next===layer)continue;
  if(!layers.has(next))used.set(next,layer);
  edits.push([codes.get(8),next]);
 }
 if(index<0||!edits.length||![...used.values()].every(k=>layers.has(k)))return text;
 const extra=[];
 for(const [name,src] of used){
  const [a,b]=layers.get(src);
  for(let i=a;i<b;i+=2){
   const c=+lines[i];
   extra.push(lines[i],c===2?name:c===370&&name==='HATCH_MUROS'?'0':c===5?(++h).toString(16).toUpperCase():lines[i+1]);
  }
 }
 for(const [i,name] of edits)lines[i]=name;
 if(Number.isInteger(count)&&count>=0)lines[count]=String(layers.size+used.size);
 if(seed>=0&&seed<lines.length)lines[seed]=(h+1).toString(16).toUpperCase();
 lines.splice(index,0,...extra);
 return lines.join(nl);
}

export async function stockText(response,url){
 if(!response.ok)throw Error('HTTP '+response.status);
 let b=await response.arrayBuffer();
 const bytes=new Uint8Array(b);
 if(bytes[0]===31&&bytes[1]===139)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(b)}
 catch{text=new TextDecoder('windows-1252').decode(b)}
 return armado(stockDXF(text,url));
}
/* Toda planta del stock sale con cada objeto en su bloque, con nombre y capa; los archivos del stock no se tocan. */
async function armado(text){try{return (await import('../axo/en-bloques.mjs?v=1')).armar(text)}catch(e){console.warn('BLOQUES',e);return text}}
// Al descargar conservar byte por byte los textos DXF originales (también ANSI).
export async function stockBlob(blob,url){
 if(!paths.test(String(url)))return blob;
 const bytes=new Uint8Array(await blob.arrayBuffer()),chunks=[];
 for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
 const before=chunks.join(''),after=await armado(stockDXF(before,url));
 if(before===after)return blob;
 return new Blob([Uint8Array.from(after,c=>c.charCodeAt(0))],{type:'application/dxf'});
}
