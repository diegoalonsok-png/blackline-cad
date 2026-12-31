// Casa Pinos is a portal study. Preserve the original CAD sample and its shared links.
export function pines(sample) {
  const records = sample.records.map(r => ({...r}));
  const find = name => {
    const r = records.find(o => o.name === name);
    if (!r) throw Error('Missing pavilion element: ' + name);
    return r;
  };
  let id = Math.max(...records.flatMap(r => [r.id,...r.openings.map(o => o.id)]));
  function finish(r,material) {
    r.ifcMaterial = material;
    r.faceMaterials = Object.fromEntries(Object.entries(r.faceMaterials).map(
      ([key,value]) => [key, {...value, id:material}]));
  }
  // All pieces use the editor's native walls and slabs. Positions are in metres.
  function add(name,material,x,y,z,w,d,h,type='slab') {
    const r={...find('Basamento'),id:++id,name,type,x,y,z,w,d,h,openings:[]};
    finish(r,material);
    records.push(r);
    return r;
  }
  const dark='color-black', stone='stone', oak='wood-oak', ivory='color-ivory';
  for(const r of records) if(r.name.startsWith('Montante')) finish(r,dark);
  for(const o of find('Fachada').openings) {
    for(const side of [-1,1]) {
      add('Jamba '+o.id+(side<0?' A':' B'),dark,o.offset+side*o.w/2,-2.17,.36,.06,.06,2.93,'wall');
    }
  }
  // The stone fireplace sits against the west wall. Four separate roof pieces
  // leave a full-depth opening, even with the roof lifted in the preview.
  Object.assign(find('Cubierta'),{x:.9,w:9.6});
  add('Cubierta oeste','concrete-form',-5.25,0,3.36,.9,6.75,.26);
  add('Cubierta sur','concrete-form',-4.35,-1.9125,3.36,.9,2.925,.26);
  add('Cubierta norte','concrete-form',-4.35,2.4875,3.36,.9,1.775,.26);
  add('Hogar',stone,-4.35,.575,.36,.9,2.05,4.62,'wall');
  add('Remate',dark,-4.35,.575,4.98,.8,1.9,.13);
  add('Boca del hogar',dark,-3.875,.4,.68,.05,1.25,.76,'wall');
  add('Base del hogar','slate',-3.7,.575,.36,.4,2.05,.18);
  // Recessed reading nook and low seating leave the entrance free.
  const shelf=find('Núcleo');
  Object.assign(shelf,{x:-1.85,y:2.68,w:3.7,d:.28,h:2.73});
  for(let i=0;i<5;i++)add('Estante '+(i+1),oak,-1.85,2.38,.78+i*.48,3.7,.32,.05);
  const partition=find('Tabique');
  Object.assign(partition,{x:3.27,y:2.66,w:2.65,d:.32,rot:0,h:.94});
  finish(partition,'wood-walnut');
  add('Sofá',ivory,-1.27,1.05,.36,2.6,.85,.42);
  add('Respaldo',ivory,-1.27,1.39,.78,2.6,.17,.32);
  add('Mesa baja','wood-walnut',-1.32,-.14,.36,1.36,.64,.35);
  add('Pie de mesa',dark,3.24,.43,.36,.5,.52,.68);
  add('Mesa de comedor',oak,3.24,.43,1.04,1.9,.91,.07);
  for(const x of [2.64,3.24,3.84])for(const y of [-.30,1.16])
    add('Asiento',ivory,x,y,.36,.45,.44,.45);
  // Open eastern loggia with a separate end wall and a slatted canopy.
  add('Zócalo de galería','concrete',7,0,0,3.2,6.5,.29);
  add('Deck de galería','deck',7,0,.29,3.2,6.5,.07);
  add('Muro de galería','concrete-form',8.33,0,.36,.2,5.8,2.95,'wall');
  add('Dintel de galería',dark,5.41,0,3.17,.12,5.8,.14);
  for(let i=0;i<=9;i++)add('Pérgola '+(i+1),dark,6.85,(i-4.5)*.625,3.18,2.76,.09,.13);
  for(const x of [6.22,7.54]) {
    add('Reposera',oak,x,-1.18,.36,.75,1.88,.23);
    add('Almohadón',ivory,x,-1.18,.59,.75,1.88,.1);
    add('Cabecera',ivory,x,-.43,.69,.75,.38,.18);
  }
  // Broad entrance steps and a reflecting pool separated by a stone path.
  records.filter(r=>r.name==='Escalón').forEach((r,i)=>{
    Object.assign(r,{x:1.5,y:-4+.5*i,w:5.35-i*.32,d:.5});
    finish(r,'travertine');
  });
  add('Solado','travertine',1.5,-4.75,0,14.2,1,.06);
  add('Espejo de agua','color-blue',1.5,-6.56,0,14.2,2.62,.038);
  add('Borde de pileta','travertine',1.5,-8,0,14.2,.26,.06);
  return {...sample,records};
}
