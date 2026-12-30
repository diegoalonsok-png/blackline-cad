/* Optional, explicit wood-framing WALL ASSEMBLY. Dimensions are real
 * dressed inches converted into model metres. The native wall envelope hosts
 * openings; the framing diagram is schematic, not a structural design.
 * NIST DOC PS 20-25, American Softwood Lumber Standard, Tables 1-4:
 * https://www.nist.gov/system/files/documents/2024/12/11/PS%2020-25%20Final.pdf
 * No region switch selects a profile, sizes a structural member, or
 * assigns load/fire/energy/plumbing compliance. */
export const INCH=.0254;
export const STUD_SIZES=Object.freeze(Object.fromEntries([['2x4',3.5],['2x6',5.5],['2x8',7.25],['2x10',9.25],['2x12',11.25]].map(([id,depth])=>[id,Object.freeze({nominal:id,thickness:1.5,width:depth})])));
export const WOOD_PRESETS=Object.freeze({
 '2x4-interior':Object.freeze({id:'2x4-interior',stud:'2x4',en:'2×4 interior partition',es:'Tabique interior 2×4',interior:.5,exterior:.5,sheathing:0,wrb:0,cladding:0,spacing:16,datum:'finished'}),
 '2x6-plumbing':Object.freeze({id:'2x6-plumbing',stud:'2x6',en:'2×6 plumbing partition',es:'Tabique sanitario 2×6',interior:.5,exterior:.5,sheathing:0,wrb:0,cladding:0,spacing:16,datum:'finished'}),
 '2x6-exterior':Object.freeze({id:'2x6-exterior',stud:'2x6',en:'2×6 exterior assembly',es:'Cerramiento exterior 2×6',interior:.5,exterior:0,sheathing:7/16,wrb:0,cladding:.75,spacing:16,datum:'finished'})
});
const clamp=(v,d,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
export function cleanWoodAssembly(raw){
 const d=WOOD_PRESETS[raw?.id];if(!d)return null;
 const ext=d.id==='2x6-exterior';
 const datum=['finished','face-of-stud','centerline',...(ext?['sheathing']:[])].includes(raw.datum)?raw.datum:d.datum;
 return {id:d.id,interior:clamp(raw.interior,d.interior,0,2),exterior:ext?0:clamp(raw.exterior,d.exterior,0,2),
  sheathing:ext?clamp(raw.sheathing,d.sheathing,0,2):0,wrb:ext?clamp(raw.wrb,d.wrb,0,.25):0,cladding:ext?clamp(raw.cladding,d.cladding,0,3):0,
  spacing:[16,24].includes(raw.spacing)?raw.spacing:d.spacing,datum};
}
export function woodAssembly(raw){
 const q=cleanWoodAssembly(raw);if(!q)return null;const d=WOOD_PRESETS[q.id],stud=STUD_SIZES[d.stud];
 // Coordinate convention: local -Y is interior, +Y is exterior.
 const L=[['gypsum-interior',q.interior,'Interior gypsum board','Placa de yeso interior'],
 ['stud',stud.width,'Stud / insulation cavity','Montantes / cámara de aislación'],
 ['gypsum-other',q.exterior,'Opposite gypsum board','Placa de yeso opuesta'],
 ['sheathing',q.sheathing,'Structural sheathing','Tablero estructural'],
 ['wrb',q.wrb,'Weather-resistive barrier','Barrera hidrófuga'],['cladding',q.cladding,'Cladding','Revestimiento exterior']];
 const thickness=L.reduce((a,b)=>a+b[1],0),m=thickness*INCH;let at=-m/2;
 const layers=L.map(([id,inches,en,es])=>{const from=at;at+=inches*INCH;return {id,inches,en,es,from,to:at}});
 const core=layers.find(l=>l.id==='stud'),sheathing=layers.find(l=>l.id==='sheathing');
 return {profile:q,definition:d,stud,thickness,metres:m,spacing:q.spacing*INCH,layers,core,sheathing,
  // |negative face, positive face|; centerline is the STRUCTURAL axis.
  refs:{finished:[-m/2,m/2],'face-of-stud':[core.from,core.to],centerline:[(core.from+core.to)/2],...(d.id==='2x6-exterior'&&q.sheathing>0?{sheathing:[sheathing.to]}:{})}};
}
export function woodReferenceLines(wall,reference){
 const A=wall?.o==='wall'&&woodAssembly(wall.wood);if(!A||!Number.isFinite(wall.p?.w)||wall.p.w<=0||wall.rx||wall.ry||wall.m||wall.s&&wall.s!==1)return [];
 const offsets=A.refs[reference??A.profile.datum];if(!offsets)return [];
 const r=(wall.r||0)*Math.PI/180,s=Math.sin(r),c=Math.cos(r),x=wall.x||0,y=wall.y||0,z=wall.z||0;
 const at=(u,v)=>[x+u*c-v*s,y+u*s+v*c,z];
 return offsets.map(v=>({reference:reference??A.profile.datum,offsetMetres:v,a:at(-wall.p.w/2,v),b:at(wall.p.w/2,v)}));
}
/* Actual metric schematic primitives. The transverse cut is layers and wood
 * plate X; vertical elevation uses the selected OC interval. Openings are
 * real explicit wall openings if available, never assigned a lintel/span.
 * Clipped stud segments illustrate where a design check is needed. */
export function schematicFraming(wall){
 const A=wall?.o==='wall'&&woodAssembly(wall.wood);if(!A||!Number.isFinite(wall.p?.w)||!Number.isFinite(wall.p?.h))return null;
 const W=wall.p.w,H=wall.p.h,t=A.stud.thickness*INCH,step=A.spacing;
 if(!(W>=t*2&&H>t*3&&W<=60&&H<=30))return null;
 const holes=(wall.op||[]).filter(o=>[o.at,o.w,o.sill,o.h].every(Number.isFinite)&&o.w>0&&o.h>0).map(o=>({x0:Math.max(-W/2,o.at-o.w/2),x1:Math.min(W/2,o.at+o.w/2),z0:Math.max(0,o.sill),z1:Math.min(H,o.sill+o.h)})).filter(o=>o.x1>o.x0&&o.z1>o.z0);
 function clip(a,b,ranges){let left=[[a,b]];for(const [l,h] of ranges){const next=[];for(const [s,e] of left){if(h<=s||l>=e)next.push([s,e]);else{if(l>s)next.push([s,Math.min(e,l)]);if(h<e)next.push([Math.max(s,h),e])}}left=next}return left.filter(([a,b])=>b-a>1e-7)}
 const plates=[],studs=[],centres=[];
 for(const z of [0,H-t,H-2*t]){
  const ranges=holes.filter(o=>z<o.z1&&z+t>o.z0).map(o=>[o.x0,o.x1]);
  for(const [a,b] of clip(-W/2,W/2,ranges))plates.push({x0:a,x1:b,z0:z,z1:z+t});
 }
 for(let c=-W/2+t/2;c<=W/2-t/2+1e-7;c+=step)centres.push(c);
 if(Math.abs(centres.at(-1)-(W/2-t/2))>t*.95)centres.push(W/2-t/2);
 for(const x of centres){
  const ranges=holes.filter(o=>x-t/2<o.x1&&x+t/2>o.x0).map(o=>[o.z0,o.z1]);
  for(const [a,b] of clip(t,H-2*t,ranges))studs.push({x0:x-t/2,x1:x+t/2,z0:a,z1:b});
 }
 return {assembly:A,wallLength:W,wallHeight:H,centres,plates,studs,holes,
  note:'Illustrative framing geometry only. Opening supports, member sizes, fastening, fire/thermal/moisture, and local design requirements must be checked. NOT FOR CONSTRUCTION.'};
}
