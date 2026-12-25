/* Blackline Hatches · pattern files made in the browser: PAT, DXF and SVG. */
import {toLines,toPat,fill} from './weave.mjs';
const n=(v,d=8)=>{const r=+Number(v).toFixed(d);return String(Object.is(r,-0)?0:r)},rgb=h=>parseInt(h.slice(1),16);
export const factor=(p,scale)=>p.kind==='symbol'?scale:1;
export const pat=(list,scale=50)=>'; Blackline Hatches - blackline-cad.org/hatches\r\n; Units: millimetres. '+(list.some(p=>p.kind==='symbol')?'Drafting symbols are written for 1:'+scale+'.':'Real sizes: insert at scale 1.')+'\r\n;%UNITS=MM\r\n'+list.map(p=>(list.length===1?';%TYPE='+(p.kind==='symbol'?'DRAFTING':'MODEL')+'\r\n':'')+toPat(p,factor(p,scale))).join('')+'\r\n';
export const size=(p,scale)=>p.view*factor(p,scale)*(p.kind==='symbol'?3:2);
/** Drawing with a square filled by the pattern, in millimetres. */
export function dxf(p,{scale=50,ink=null,back=null}={}){
 const S=size(p,scale),L=toLines(p.lines,factor(p,scale)),o=[];let h=0x30;const H=()=>(h++).toString(16).toUpperCase(),w=(...a)=>o.push(...a.map(String));
 const tab=(name,count,rows)=>{const id=H();w(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,count);rows(id);w(0,'ENDTAB')};
 w(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1018',9,'$HANDSEED',5,'FFFF',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,n(S),20,n(S),30,0,0,'ENDSEC',0,'SECTION',2,'CLASSES',0,'ENDSEC',0,'SECTION',2,'TABLES');
 tab('VPORT',0,()=>{});
 tab('LTYPE',3,t=>{for(const l of ['ByBlock','ByLayer','Continuous'])w(0,'LTYPE',5,H(),330,t,100,'AcDbSymbolTableRecord',100,'AcDbLinetypeTableRecord',2,l,70,0,3,'',72,65,73,0,40,0)});
 tab('LAYER',2,t=>{for(const l of ['0','HATCH'])w(0,'LAYER',5,H(),330,t,100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,l,70,0,62,7,6,'Continuous')});
 tab('STYLE',1,t=>w(0,'STYLE',5,H(),330,t,100,'AcDbSymbolTableRecord',100,'AcDbTextStyleTableRecord',2,'Standard',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'txt',4,''));
 tab('VIEW',0,()=>{});tab('UCS',0,()=>{});tab('APPID',1,t=>w(0,'APPID',5,H(),330,t,100,'AcDbSymbolTableRecord',100,'AcDbRegAppTableRecord',2,'ACAD',70,0));
 {const id=H();w(0,'TABLE',2,'DIMSTYLE',5,id,330,0,100,'AcDbSymbolTable',70,0,100,'AcDbDimStyleTable',0,'ENDTAB')}
 const br=[];tab('BLOCK_RECORD',2,t=>{for(const b of ['*Model_Space','*Paper_Space']){const id=H();br.push(id);w(0,'BLOCK_RECORD',5,id,330,t,100,'AcDbSymbolTableRecord',100,'AcDbBlockTableRecord',2,b)}});
 w(0,'ENDSEC',0,'SECTION',2,'BLOCKS');['*Model_Space','*Paper_Space'].forEach((b,i)=>{const ps=i?[67,1]:[];w(0,'BLOCK',5,H(),330,br[i],100,'AcDbEntity',...ps,8,0,100,'AcDbBlockBegin',2,b,70,0,10,0,20,0,30,0,3,b,1,'',0,'ENDBLK',5,H(),330,br[i],100,'AcDbEntity',...ps,8,0,100,'AcDbBlockEnd')});
 w(0,'ENDSEC',0,'SECTION',2,'ENTITIES');const sq=[[0,0],[S,0],[S,S],[0,S]],path=()=>{w(91,1,92,3,72,0,73,1,93,4);for(const [x,y] of sq)w(10,n(x),20,n(y));w(97,0)},head=(c)=>{w(0,'HATCH',5,H(),330,br[0],100,'AcDbEntity',8,'HATCH');if(c)w(420,rgb(c));w(100,'AcDbHatch',10,0,20,0,30,0,210,0,220,0,230,1)};
 if(back){head(back);w(2,'SOLID',70,1,71,0);path();w(75,0,76,1,98,0)}
 head(ink);w(2,p.pat,70,0,71,0);path();w(75,0,76,2,52,0,41,1,77,0,78,L.length);for(const l of L){w(53,n(l.a),43,n(l.bx),44,n(l.by),45,n(l.ox),46,n(l.oy),79,l.d.length);for(const d of l.d)w(49,n(d))}w(98,0);
 w(0,'LWPOLYLINE',5,H(),330,br[0],100,'AcDbEntity',8,'0',100,'AcDbPolyline',90,4,70,1,43,0);for(const [x,y] of sq)w(10,n(x),20,n(y));
 w(0,'ENDSEC',0,'SECTION',2,'OBJECTS');const root=H(),grp=H();w(0,'DICTIONARY',5,root,330,0,100,'AcDbDictionary',281,1,3,'ACAD_GROUP',350,grp,0,'DICTIONARY',5,grp,330,root,100,'AcDbDictionary',281,1,0,'ENDSEC',0,'EOF');
 return o.reduce((s,v,i)=>s+v+(i%2?'\r\n':'\r\n'),'')}
/** Preview as SVG text. The box shows p.view millimetres. */
export function svg(p,{ink='#111318',back=null,px=null,stroke=1.1,label=''}={}){const v=p.view,D=fill(p.lines,v,v,30000).map(q=>'M'+n(q[0],2)+' '+n(v-q[1],2)+'L'+n(q[2],2)+' '+n(v-q[3],2)).join('');return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n(v,2)+' '+n(v,2)+'"'+(px?' width="'+px+'" height="'+px+'"':'')+(label?' role="img" aria-label="'+label.replace(/[&"<]/g,'')+'"':' aria-hidden="true"')+'>'+(back?'<path d="M0 0H'+n(v,2)+'V'+n(v,2)+'H0z" fill="'+back+'"/>':'')+'<path d="'+D+'" fill="none" stroke="'+ink+'" stroke-width="'+stroke+'" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>'}
