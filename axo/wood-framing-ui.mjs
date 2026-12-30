/* Inspector for a selected native wall. Explicit Apply only. The preview is
 * an illustration of nominal/dressed dimensions, never a structural layout. */
import {woodAssembly,WOOD_PRESETS,cleanWoodAssembly,schematicFraming,woodReferenceLines,INCH} from './wood-framing.mjs?v=1';
const NS='http://www.w3.org/2000/svg';
export function woodWallPanel({e,openingGeometry,el,t,apply}){
 if(e?.o!=='wall')return null;
 const box=el('details',{id:'wood-wall-panel',open:!!e.wood});box.append(el('summary',{text:t('Wood framing assembly','Composición Wood Framing')}));
 const warn=el('p',{className:'fact',text:t('Optional assembly, not a structural design. Apply changes this wall thickness. Local requirements, supports, fastening, openings and performance need professional verification.','Composición opcional, no cálculo estructural. Aplicar cambia el espesor de este muro. Verificar normativa, apoyos, fijaciones, vanos y prestaciones con un profesional.')});
 box.append(warn);
 const row=(name,node)=>el('label',{className:'pick'},el('span',{text:name}),node);
 const select=el('select',{'aria-label':t('Wood framing preset','Familia Wood Framing')},el('option',{value:'',text:t('Existing / manual wall','Muro existente / manual'),selected:!e.wood}),
  ...Object.values(WOOD_PRESETS).map(p=>el('option',{value:p.id,text:t(p.en,p.es),selected:e.wood?.id===p.id})));
 box.append(row(t('Assembly','Composición'),select));
 const fields=el('div'),preview=el('div'),status=el('p',{className:'fact'}),buttons=el('div',{className:'grid2'});
 const applyBtn=el('button',{type:'button',className:'wide',text:t('Apply wall assembly','Aplicar composición al muro')});
 const guides=el('button',{type:'button',text:t('DXF reference lines','DXF líneas de referencia')});
 box.append(fields,preview,status,buttons);buttons.append(applyBtn,guides);
 let draft=e.wood?cleanWoodAssembly(e.wood):null;
 const svgNode=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
 const append=(p,tag,attrs)=>{const n=svgNode(tag,attrs);p.append(n);return n};
 const mms=v=>Math.round(v*1000*100)/100;
 const inches=v=>Number(v.toFixed(4)).toString()+'″';
 const set=(k,v)=>{draft=cleanWoodAssembly({...draft,[k]:v});renderPreview()};
 function renderPreview(){
  preview.replaceChildren();const A=woodAssembly(draft);guides.disabled=!A||!e.wood;
  if(!A){status.textContent=t('Manual wall: existing thickness is retained.','Muro manual: se conserva el espesor existente.');return}
  const note=el('p',{className:'fact',text:t('Dressed stud ','Montante real ')+inches(A.stud.thickness)+' × '+inches(A.stud.width)+t(' · wall total ',' · espesor total ')+inches(A.thickness)+' = '+mms(A.metres)+' mm · '+A.profile.spacing+'″ O.C.'});
  preview.append(note);
  const svg=svgNode('svg',{viewBox:'0 0 280 140',role:'img','aria-label':t('Illustrative wood wall section and framing','Corte esquemático y entramado del muro')});svg.style.cssText='width:100%;background:#fff;border:1px solid #899099;border-radius:7px';
  const text=(x,y,value,size=6)=>{const a=append(svg,'text',{x,y,'font-size':size,'font-family':'Arial,sans-serif',fill:'#182028'});a.textContent=value};
  const ln=(x1,y1,x2,y2,other={})=>append(svg,'line',{x1,y1,x2,y2,stroke:'#29313a','stroke-width':.55,...other});
  const X=10,Y=21,W=103,H=45,f=W/A.metres;
  text(X,11,t('TRANSVERSE SECTION – LAYERS','CORTE TRANSVERSAL – CAPAS'),7);
  // Orthogonal cross-section: solid rectangular cross-cut wood shown with an X.
  // Every layer width uses its exact physical proportion.
  for(const l of A.layers){if(l.to<=l.from)continue;const x=X+(l.from+A.metres/2)*f,w=(l.to-l.from)*f;
   append(svg,'rect',{x,y:Y,width:w,height:H,fill:l.id==='stud'?'#eddfc1':l.id==='cladding'?'#dededb':'#fafafa',stroke:'#29313a','stroke-width':.55});
   if(l.id==='stud'){
    // Schematic top/bottom plate cross-cut with X; cavity indicated by wavy line.
    ln(x,Y,x+w,Y+9);ln(x+w,Y,x,Y+9);ln(x,Y+H-9,x+w,Y+H);ln(x+w,Y+H-9,x,Y+H);ln(x,Y+9,x+w,Y+9);ln(x,Y+H-9,x+w,Y+H-9);
    let d='M'+(x+w*.15)+' '+(Y+11);for(let j=0;j<5;j++)d+=' q'+(w*.9)+' 2.4 0 4.8';append(svg,'path',{d,fill:'none',stroke:'#6e7c83','stroke-width':.65});
   }else for(let at=Y+5;at<Y+H;at+=6)ln(x,at,x+w,at-3,{'stroke-width':.3});
  }
  const choices=A.refs[A.profile.datum]||[],datumY=Y+H+12;
  for(const o of choices){const x=X+(o+A.metres/2)*f;ln(x,Y-3,x,datumY,{stroke:'#215b9e','stroke-dasharray':'2 1'});}
  ln(X,Y+H+5,X+W,Y+H+5);ln(X,Y+H+2,X,Y+H+9);ln(X+W,Y+H+2,X+W,Y+H+9);text(X+W/3,Y+H+16,inches(A.thickness),7);text(X,Y+H+24,t('Blue = selected dimension datum','Azul = referencia de cota'),6);
  const wall={...e,wood:draft,p:{...e.p,t:A.metres},op:openingGeometry||e.op||[]},D=schematicFraming(wall);
  text(126,11,t('FRAMING ELEVATION – SCHEMATIC','ALZADO DEL ENTRAMADO – ESQUEMA'),7);
  if(D){const bx=129,by=21,k=Math.min(141/D.wallLength,76/D.wallHeight),xx=x=>bx+(x+D.wallLength/2)*k,zz=z=>by+(D.wallHeight-z)*k;
   const rect=(s,color)=>append(svg,'rect',{x:xx(s.x0),y:zz(s.z1),width:(s.x1-s.x0)*k,height:(s.z1-s.z0)*k,fill:color,stroke:'#4b3b29','stroke-width':.4});
   for(const s of D.plates)rect(s,'#ddc5a0');for(const s of D.studs)rect(s,'#eee3d2');
   for(const h of D.holes){append(svg,'rect',{x:xx(h.x0),y:zz(h.z1),width:(h.x1-h.x0)*k,height:(h.z1-h.z0)*k,fill:'none',stroke:'#8a3327','stroke-width':.6,'stroke-dasharray':'2 1'});}
   text(bx,by+D.wallHeight*k+7,t('Opening support design is not shown','Apoyos de vanos no diseñados'),6);
  }
  text(10,130,t('ILLUSTRATIVE · NOT FOR CONSTRUCTION','ILUSTRATIVO · NO APTO PARA CONSTRUIR'),7);
  preview.append(svg);
  const layerList=el('ul',{className:'fact'});for(const l of A.layers.filter(l=>l.inches>0))layerList.append(el('li',{text:t(l.en,l.es)+' · '+inches(l.inches)}));preview.append(layerList);
  const v=A.refs[A.profile.datum]||[];status.textContent=t('Datum from wall envelope center: ','Referencia desde el eje de la envolvente: ')+v.map(x=>mms(x)+' mm').join(' / ')+t('. Apply saves assembly and exact thickness. Overall sheet dimensions are not silently moved.','. Aplicar guarda composición y espesor exacto. No se desplazan en silencio las cotas generales de la lámina.');
 }
 function rebuildFields(){
  fields.replaceChildren();
  if(!draft){renderPreview();return}
  const addNum=(key,en,es)=>{const input=el('input',{type:'number',step:'0.0625',min:'0',max:key==='cladding'?'3':key==='wrb'?'.25':'2',value:draft[key],'aria-label':t(en,es)+' (in)'});input.onchange=()=>set(key,Number(input.value));fields.append(row(t(en,es)+' (in)',input))};
  addNum('interior','Interior gypsum','Yeso interior');if(draft.id==='2x6-exterior'){addNum('sheathing','Sheathing','Tablero');addNum('wrb','WRB (0 = symbolic)','Barrera (0 = simbólica)');addNum('cladding','Exterior cladding','Revestimiento exterior')}else addNum('exterior','Opposite gypsum','Yeso opuesto');
  const oc=el('select',{'aria-label':t('Stud spacing','Separación de montantes')},...[16,24].map(v=>el('option',{value:String(v),text:v+'″ O.C.',selected:draft.spacing===v})));
  oc.onchange=()=>set('spacing',Number(oc.value));fields.append(row(t('Spacing','Separación'),oc));
  const dat=el('select',{'aria-label':t('Dimension reference','Referencia de cota')},...([['finished','Finished face','Cara terminada'],['face-of-stud','Face of stud','Cara de montante'],['centerline','Stud centerline','Eje de montante'],...(draft.id==='2x6-exterior'?[['sheathing','Outside sheathing','Cara exterior de tablero']]:[])]).map(([id,en,es])=>el('option',{value:id,text:t(en,es),selected:draft.datum===id})));
  dat.onchange=()=>set('datum',dat.value);fields.append(row(t('Dimension reference','Referencia de cota'),dat));renderPreview();
 }
 select.onchange=()=>{draft=select.value?cleanWoodAssembly({id:select.value}):null;rebuildFields()};
 applyBtn.onclick=()=>{if(draft?.datum==='sheathing'&&!woodAssembly(draft)?.refs.sheathing){status.textContent=t('Set a nonzero sheathing thickness or choose another reference.','Asigná un espesor de tablero mayor que cero o elegí otra referencia.');return}apply(draft)};
 guides.onclick=()=>{
  const ref=woodReferenceLines(e);if(!ref.length){status.textContent=t('No compatible wall reference. Reapply the assembly or use a straight unscaled wall.','No hay referencia compatible. Volvé a aplicar la composición o usá un muro recto sin escala.');return}
  const d=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSUNITS',70,6,0,'ENDSEC',0,'SECTION',2,'ENTITIES'];for(const l of ref)d.push(0,'LINE',8,'A-WALL-REFR',10,l.a[0],20,l.a[1],30,l.a[2],11,l.b[0],21,l.b[1],31,l.b[2]);d.push(0,'ENDSEC',0,'EOF');
  const u=URL.createObjectURL(new Blob([d.join('\r\n')+'\r\n'],{type:'application/dxf'})),a=document.createElement('a');a.href=u;a.download='wood-wall-reference-metres.dxf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);
 };
 rebuildFields();return box;
}
