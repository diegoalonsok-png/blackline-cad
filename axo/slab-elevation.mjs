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
