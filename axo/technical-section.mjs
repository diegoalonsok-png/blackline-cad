/* Physical drawing conventions for technical AXO sheet views. No model mutation. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function technicalDepth(view,bounds){
 if(view.el!==0||view.id==='axon'||!bounds)return null;
 const a=view.az*Math.PI/180,normal=[Math.sin(a),-Math.cos(a),0].map(v=>Math.abs(v)<1e-9?0:v);
 const front=view.side?view.side[3]:normal.reduce((sum,v,i)=>sum+v*(v>=0?bounds.max[i]:bounds.min[i]),0);
 const back=normal.reduce((sum,v,i)=>sum+v*(v>=0?bounds.min[i]:bounds.max[i]),0);
 return {normal,front,span:Math.max(.5,front-back),hierarchy:view.hierarchy!==false};
}
export function depthInk(depth,span){
 return 1-.44*clamp(depth/Math.max(.5,span),0,1);
}
// m is the selected visual material (not structural certification). Unknown remains neutral.
export function cutMaterial(p){
 const m=String(p?.m||'').toLowerCase();
 if(m==='concrete')return'concrete';
 if(['brick','whitebrick','block'].includes(m))return'masonry';
 if(['wood','cladding','bim_oak','bim_walnut','bim_teak'].includes(m))return'wood';
 if(m==='insulation')return'insulation';
 return'neutral';
}
export function cutMaterialArt(groups,id,fmt,scale=1,patternOn=true,graphics=null){
 const keys=['neutral','masonry','concrete','wood','insulation'],s=Math.max(.9,scale),f=fmt,sp=3*s;
 const shapes={
 concrete:`<path d="M0 0V${f(sp)}" fill="none" stroke="#95979a"/><circle cx="${f(.6*s)}" cy="${f(.7*s)}" r=".16"/><path d="M${f(1.7*s)} ${f(.5*s)}l.4 .6 -.7 .1Z M${f(.8*s)} ${f(2.3*s)}l.4 -.4 .25 .65Z"/>`,
 masonry:`<path d="M0 0H${f(sp)}M0 ${f(sp/2)}H${f(sp)}M0 0V${f(sp/2)}M${f(sp/2)} ${f(sp/2)}V${f(sp)}" fill="none"/>`,
 wood:`<path d="M0 ${f(.5*s)} Q${f(1*s)} 0 ${f(sp)} ${f(.7*s)} M0 ${f(1.6*s)}Q${f(1.5*s)} ${f(2.2*s)} ${f(sp)} ${f(1.5*s)}" fill="none"/>`,
 insulation:`<path d="M0 ${f(sp/2)} Q${f(sp/4)} 0 ${f(sp/2)} ${f(sp/2)}T${f(sp)} ${f(sp/2)}" fill="none"/>`
 };
 const palette=graphics?.fills||{neutral:'#dadbdd',concrete:'#c6c9cb',masonry:'#e6e2dd',wood:'#e6dfd3',insulation:'#eee'},line=graphics?.line||'#161616';
 let defs='',body='';
 for(const k of keys){const d=groups[k]?.join('');if(!d)continue;const h=patternOn&&shapes[k],pid=id+'-'+k,hc=graphics?.hatches?.[k]||'#707276';if(h)defs+=`<pattern id="${pid}" width="${f(sp)}" height="${f(sp)}" patternUnits="userSpaceOnUse"${k==='concrete'?' patternTransform="rotate(45)"':''}><g stroke="${hc}" stroke-width=".13" fill="${hc}">${graphics?h.replaceAll('#95979a',hc):h}</g></pattern>`;
 body+=`<g data-cut-material="${k}"><path d="${d}" fill="none" stroke="${line}" stroke-width="${f(.8*s)}"/><path d="${d}" fill="${palette[k]}" fill-rule="nonzero"/>${h?`<path d="${d}" fill="url(#${pid})" fill-rule="nonzero"/>`:''}</g>`;}
 return body?`<defs>${defs}</defs><g data-section${graphics?` data-section-graphic="${graphics.kind}" data-section-palette="${graphics.look}"`:``} stroke-linejoin="miter">${body}</g>`:'';
}
