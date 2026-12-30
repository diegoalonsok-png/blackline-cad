// Original D-series material artwork, registered to its native DXF metre geometry.
const num=/[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi;
const attrs=s=>Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
const polygon=d=>/^M[-+\d. eL,]+Z$/i.test(d||'')?(d.match(num)||[]).map(Number).reduce((a,n,i)=>(i%2?a.at(-1).push(n):a.push([n]),a),[]):[];
const box=p=>[Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1])),Math.max(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))];
const close=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.035;
const same=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>close(p,q)));
const legalTag=/^(?:pattern|g|path|circle|rect|line|polyline|polygon|ellipse)$/;
const legalAttr=/^(?:id|width|height|patternUnits|patternTransform|x|y|cx|cy|r|rx|ry|x1|x2|y1|y2|d|points|fill|stroke|stroke-width|stroke-dasharray|fill-rule|stroke-linecap|stroke-linejoin|transform|opacity)$/;
function checked(s){
 if(!s||s.length>30000||/[&<>]/.test(s.replace(/<\/?[a-z][^>]*>/gi,'')))return false;
 for(const m of s.matchAll(/<\/?([a-z]+)\b([^>]*)>/gi)){if(!legalTag.test(m[1]))return false;const rest=m[2].trim().replace(/\/$/,'').trim();if(rest.replace(/([\w:-]+)="[^"]*"/g,'').trim())return false;for(const [k,v] of Object.entries(attrs(rest))){if(!legalAttr.test(k)||/[<>&]/.test(v)||/javascript:|https?:|data:|url\((?!#[\w-]+\))/i.test(v))return false}}
 return true;
}
export function materialRegistration(svg,entities){
 if(typeof svg!=='string'||svg.length>100000)return null;
 const defs=svg.match(/<defs>([\s\S]*?)<\/defs>/)?.[1],drawing=svg.match(/<g stroke-linejoin="round" stroke-linecap="round">([\s\S]*)<\/g>\s*<\/svg>/)?.[1];if(!checked(defs)||!drawing)return null;
 const candidates=[...drawing.matchAll(/<path\b[^>]*\/>/g)].map(m=>({raw:m[0],a:attrs(m[0])})).filter(x=>x.a.stroke==='none'&&x.a.fill&&x.a.fill!=='none'&&polygon(x.a.d).length>=3&&checked(x.raw));
 const h=entities.filter(e=>e.type==='hatch'&&Array.isArray(e.pts)&&!(e.holes||[]).length).map(e=>e.pts.map(p=>[p.x,p.y]));
 let reg=null;for(const c of candidates){const p=polygon(c.a.d),b=box(p);for(const q of h){if(p.length!==q.length)continue;const a=box(q),k=(b[2]-b[0])/(a[2]-a[0]),ky=(b[3]-b[1])/(a[3]-a[1]);if(!Number.isFinite(k)||k<10||Math.abs(k-ky)>.1)continue;const ox=b[0]-k*a[0],oy=b[1]+k*a[3];if(same(p,q.map(([x,y])=>[ox+x*k,oy-y*k]))){reg={k,ox,oy};break}}if(reg)break}
 if(!reg)return null;const {k,ox,oy}=reg;
 const matched=candidates.filter(c=>h.some(q=>same(polygon(c.a.d),q.map(([x,y])=>[ox+x*k,oy-y*k]))));
 const patterns=matched.filter(c=>c.a.fill.startsWith('url(#'));if(!patterns.length)return null;
 return {...reg,defs,paths:matched.map(c=>c.raw).join(''),patternCount:patterns.length};
}
let serial=0;
export function materialArtwork(m,x,y,z){
 if(!m)return '';const id='bl-ref-material-'+(++serial)+'-',ns=s=>s.replace(/id="([\w-]+)"/g,(_,v)=>'id="'+id+v+'"').replace(/url\(#([\w-]+)\)/g,(_,v)=>'url(#'+id+v+')');
 return '<g data-reference-material="'+m.patternCount+'" transform="translate('+(x+m.tx*z)+' '+(y+m.ty*z)+') scale('+m.factor*z+')"><defs>'+ns(m.defs)+'</defs>'+ns(m.paths)+'</g>';
}
