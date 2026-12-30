/* Real orthographic slab-edge spans for imported/fragmented horizontal prism meshes.
 * Never infer missing slabs or use a mesh's overall bounding box as a filled plane.
 * Only emit top/bottom intervals backed by actual horizontal cap faces at the same
 * two elevations. Sloping roofs, stair treads and non-prismatic solids stay with
 * the existing renderer. The model and actual openings remain untouched. */
const EPS=1e-5;
const interval=(V,project,depth)=>{const x=V.map(project),y=V.map(depth);return {a:Math.min(...x),b:Math.max(...x),near:Math.min(...y),far:Math.max(...y)}};
export function horizontalMeshSpans(p,project,depth,faces,projectionEps=1e-6){
 if(p?.t!=='mesh'||!['roof','slab'].includes(p.k))return [];
 const F=[];let z0=Infinity,z1=-Infinity;faces(p,(V,n)=>{if(V.length<3||!V.every(q=>q.length===3&&q.every(Number.isFinite)))return;F.push({V,n});for(const q of V){z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2])}});
 if(!Number.isFinite(z0)||z1-z0<.02||z1-z0>1||F.some(({V})=>V.some(q=>Math.abs(q[2]-z0)>EPS&&Math.abs(q[2]-z1)>EPS)))return [];
 const cap=z=>F.filter(({V,n})=>Math.abs(n[2])>.999&&V.every(q=>Math.abs(q[2]-z)<EPS)).map(({V})=>interval(V,project,depth)).filter(q=>q.b-q.a>projectionEps);
 const upper=cap(z1),lower=cap(z0),out=[];if(!upper.length||!lower.length)return [];
 // A real projection can cover a hole behind a nearer slab, but a through-gap
 // with no top/bottom material along the sightline must stay discontinuous.
 for(const u of upper)for(const l of lower){const a=Math.max(u.a,l.a),b=Math.min(u.b,l.b);if(b-a<=projectionEps)continue;if(Math.min(u.far,l.far)<Math.max(u.near,l.near)-EPS)continue;out.push({a,b,near:Math.min(u.near,l.near),far:Math.max(u.far,l.far),z0,z1})}
 return out;
}

/* Classify existing visible orthogonal slab edges by real nearest depth.
 * No new geometry: partition the already computed silhouette only. Oblique
 * boxes/mesh caps with a varying depth are left neutral rather than guessed.
 * The result uses physical paper stroke widths, not BIM slab thickness. */
export function slabDepthInk(edges,sources,eps=1e-6){
 const result=[],close=(a,b)=>Math.abs(a-b)<=eps;
 for(const edge of edges){
  const [x0,y0,x1,y1]=edge,vertical=close(x0,x1),a=vertical?Math.min(y0,y1):Math.min(x0,x1),b=vertical?Math.max(y0,y1):Math.max(x0,x1);
  if(b-a<=eps)continue;
  const cand=sources.filter(q=>vertical?x0>=q.a-eps&&x0<=q.b+eps&&q.bottom>=a-eps&&q.top<=b+eps:(close(y0,q.top)||close(y0,q.bottom))&&q.b>=a-eps&&q.a<=b+eps);
  const extent=q=>vertical?[q.top,q.bottom]:[q.a,q.b],cuts=[a,b];
  for(const q of cand){const [lo,hi]=extent(q);if(lo>a+eps&&lo<b-eps)cuts.push(lo);if(hi>a+eps&&hi<b-eps)cuts.push(hi)}
  cuts.sort((x,y)=>x-y);
  for(let i=1;i<cuts.length;i++){const lo=cuts[i-1],hi=cuts[i];if(hi-lo<=eps)continue;const mid=(lo+hi)/2,cover=cand.filter(q=>{const [l,h]=extent(q);return l-eps<=mid&&h+eps>=mid}).sort((q,r)=>q.near-r.near),front=cover[0];
   result.push({line:vertical?[x0,lo,x0,hi]:[lo,y0,hi,y0],depth:front?.reliable&&Number.isFinite(front.near)?front.near:null})
  }
 }
 const levels=[];for(const d of result.map(q=>q.depth).filter(Number.isFinite).sort((a,b)=>a-b))if(!levels.length||d-levels.at(-1)>.02)levels.push(d);
 if(levels.length<2)return [{tier:'uniform',width:.25,lines:edges}];
 const buckets=new Map(),add=(tier,width,line)=>{if(!buckets.has(tier))buckets.set(tier,{tier,width,lines:[]});buckets.get(tier).lines.push(line)};
 for(const q of result){if(q.depth===null){add('unknown',.25,q.line);continue}let i=0;for(let j=1;j<levels.length;j++)if(Math.abs(q.depth-levels[j])<Math.abs(q.depth-levels[i]))i=j;const rank=Math.round(i*2/(levels.length-1));add(['near','middle','far'][rank],[.35,.25,.15][rank],q.line)}
 return ['far','middle','unknown','near'].map(k=>buckets.get(k)).filter(Boolean);
}
