/* Styles presentation-only detail. Patterns follow recognised materials and
 * are never added to or interpreted as geometry in the source drawing. */
const hex=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#6d6b65';
export function tone(a,b,k){a=hex(a);b=hex(b);return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-k)+parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('')}
export function detailMaterial(value){const n=String(value||'').toLowerCase();if(/sofa|armchair|chair|bed|cama|sill[oó]n|silla|textil|curtain|cortina/.test(n))return 'fabric';if(/basin|wc|bidet|tub|shower|lavabo|bañera|inodoro/.test(n))return 'ceramic';if(/fridge|washer|heladera|lavarropa/.test(n))return 'metal';if(/kitchen|wardrobe|dresser|table|coffee|desk|shelf|island|cocina|mesa|placar|mueble|estante|roble/.test(n))return 'wood';return 'plain'}
export function detailPatterns(id,u,ink){const p=n=>+(n*u).toFixed(3),c=hex(ink),pat=(key,w,h,inner)=>`<pattern id="${id}-${key}" width="${p(w)}" height="${p(h)}" patternUnits="userSpaceOnUse">${inner}</pattern>`,line=(d,o=.12)=>`<path d="${d}" stroke="${c}" stroke-width="${p(.12)}" opacity="${o}" fill="none"/>`;
 return [pat('wood',4,8,line(`M${p(.7)} 0Q${p(1.1)} ${p(2)} ${p(.8)} ${p(4)}T${p(.7)} ${p(8)}M${p(2.7)} 0Q${p(2.3)} ${p(3)} ${p(2.7)} ${p(8)}`,.14)),
 pat('fabric',2,2,line(`M0 ${p(.5)}H${p(2)}M${p(.5)} 0V${p(2)}`,.12)),
 pat('stone',3,3,`<circle cx="${p(.7)}" cy="${p(.8)}" r="${p(.12)}" fill="${c}" opacity=".12"/><circle cx="${p(2.2)}" cy="${p(2.1)}" r="${p(.10)}" fill="${c}" opacity=".09"/>`)].join('')
}
export const patternFor=k=>k==='wood'?'wood':k==='fabric'?'fabric':k==='plain'?'stone':null;
