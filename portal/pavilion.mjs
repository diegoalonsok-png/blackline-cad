// The sample's fins are individual native walls. Keep their end axes fixed.
export const nominal = Object.freeze({count:8, depth:760, angle:70});
export const isFin = item => /^Parasol \d+$/.test(item.name);
export const isRoof = item => ['Cubierta','Cielorraso'].includes(item.name);

function valid(count, depth, angle) {
  return [count,depth,angle].every(Number.isInteger) && count >= 4 && count <= 14 &&
    depth >= 350 && depth <= 800 && depth % 10 === 0 && angle >= 55 && angle <= 105;
}

// A link only describes this sample family, never a file or an external URL.
export function readDesign(hash) {
  const match = /^#pabellon=([1-9]\d?)-(\d{3})-([1-9]\d{1,2})$/.exec(hash);
  if (!match) return null;
  const [count,depth,angle] = match.slice(1).map(Number);
  return valid(count,depth,angle) ? {count,depth,angle} : null;
}

export function designUrl(base, language, study) {
  const url = new URL('/portal/', base);
  url.searchParams.set('lang',language === 'es' ? 'es' : 'en');
  const board = study.fins[0];
  url.hash = 'pabellon=' + [study.fins.length, Math.round(board.w*1000), board.rot].join('-');
  return url.href;
}

export function variant(source, {count, depth, angle}) {
  if (!valid(count,depth,angle)) throw new RangeError('Invalid pavilion dimensions');
  if (source.format !== 'BLACKLINE-CAD3D-1' || source.units !== 'm') throw new Error('Invalid sample');
  const original = source.records.filter(isFin).sort((a,b) => a.x-b.x);
  const first = original[0];
  if (original.length !== nominal.count || original.some(r => r.type !== 'wall' ||
      r.d !== .08 || r.h !== 2.93 || r.w !== nominal.depth/1000 || r.rot !== nominal.angle ||
      r.openings.length || r.y !== first.y || r.z !== first.z)) throw new Error('Unexpected fin family');
  const step = (original.at(-1).x - first.x) / (count-1);
  const radians = angle * Math.PI / 180;
  const rear = first.y + (depth / 1000 * Math.sin(radians) + first.d * Math.abs(Math.cos(radians))) / 2;
  if (step * Math.sin(radians) <= first.d || rear >= -2.195) throw new RangeError('Overlapping fins');
  const records = source.records.filter(r => !isFin(r));
  let next = Math.max(...source.records.flatMap(r => [r.id, ...(r.openings || []).map(o => o.id)]));
  const fins = Array.from({length:count}, (_, i) => ({
    ...first, id:original[i]?.id ?? ++next, name:'Parasol ' + (i+1),
    x:first.x + i*step, w:depth/1000, rot:angle
  }));
  records.splice(source.records.indexOf(first), 0, ...fins);
  const volume = fins.reduce((s,f) => s + f.w*f.d*f.h, 0);
  const initial = original.reduce((s,f) => s + f.w*f.d*f.h, 0);
  return {model:{...source, records}, fins, volume, step, delta:100*(volume/initial - 1)};
}

export function cutList(study) {
  const rows = ['id,name,material,width_mm,thickness_mm,height_mm,angle_deg,axis_x_mm,volume_m3'];
  for (const f of study.fins) {
    rows.push([f.id,f.name,f.ifcMaterial,Math.round(f.w*1000),Math.round(f.d*1000),
      Math.round(f.h*1000),f.rot,(f.x*1000).toFixed(3),(f.w*f.d*f.h).toFixed(7)].join(','));
  }
  return rows.join('\r\n')+'\r\n';
}

// Split just the rectangular walls in this preview. The native file keeps
// its complete opening records, frame styles, materials, layers and lights.
export function parts(r) {
  const boxes = [];
  function box(x,z,w,d,h,kind) {
    if (w>1e-6 && h>1e-6) boxes.push({x,z:z+h/2,w,d,h,kind});
  }
  let a=-r.w/2;
  for(const o of [...(r.openings || [])].sort((a,b) => a.offset-b.offset)) {
    const left=o.offset-o.w/2, top=o.sill+o.h;
    box((left+a)/2,0,left-a,r.d,r.h);
    box(o.offset,0,o.w,r.d,o.sill);
    box(o.offset,top,o.w,r.d,r.h-top);
    box(o.offset,o.sill,o.w,.045,o.h,o.kind);
    a=left+o.w;
  }
  box((a+r.w/2)/2,0,r.w/2-a,r.d,r.h);
  return boxes;
}
