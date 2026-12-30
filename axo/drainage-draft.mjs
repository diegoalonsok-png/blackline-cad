/* Optional conceptual draught only. The user's confirmed reference point
 * is not a plumbing outlet specification. All routes have no diameter/Z/slope. */
const finite=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite);
const wet=r=>/\b(?:bano(?:s)?|bath(?:room)?s?|toilet(?:te)?s?|wc|lavadero|laundry|cocina|kitchen|aseo)\b/.test(String((r?.name?.es||'')+' '+(r?.name?.en||'')).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
const spanOK=s=>[s.x0,s.y0,s.x1,s.y1].every(Number.isFinite)&&s.x1>s.x0&&s.y1>s.y0;
const contained=(p,S,e=1e-7)=>S.some(s=>p[0]>=s.x0-e&&p[0]<=s.x1+e&&p[1]>=s.y0-e&&p[1]<=s.y1+e);
const orthogonal=(a,b)=>Math.abs(a[0]-b[0])<1e-7||Math.abs(a[1]-b[1])<1e-7;
const blocked=(p,O)=>O.some(s=>p[0]>=s[0]-1e-7&&p[0]<=s[2]+1e-7&&p[1]>=s[1]-1e-7&&p[1]<=s[3]+1e-7);
function clearSegment(a,b,S,O){
 if(!orthogonal(a,b))return false;
 // Check entire interval against room span boundaries and obstacle extents,
 // not just endpoints or a sampled point that could jump over a thin wall.
 const x=Math.abs(a[0]-b[0])>=Math.abs(a[1]-b[1])?0:1,y=1-x,k=x?'y':'x',j=y?'y':'x',lo=Math.min(a[x],b[x]),hi=Math.max(a[x],b[x]),v=a[y];
 const ints=S.filter(s=>v>=s[j+'0']-1e-7&&v<=s[j+'1']+1e-7).map(s=>[s[k+'0'],s[k+'1']]).sort((a,b)=>a[0]-b[0]);let covered=lo;
 for(const q of ints){if(q[1]<covered)continue;if(q[0]>covered+1e-7)break;covered=Math.max(covered,q[1]);if(covered>=hi-1e-7)break}
 if(covered<hi-1e-7)return false;
 return !O.some(q=>v>=q[y]-1e-7&&v<=q[y+2]+1e-7&&Math.min(hi,q[x+2])-Math.max(lo,q[x])>=-1e-7);
}
const role={wc:'main',basin:'branch',shower:'branch',tub:'branch',bidet:'branch'};
export function measuredDrainFixtureRefs(spec,z){
 const rows=[];for(const [i,e] of (spec?.extra||[]).entries()){
  if(!role[e.o]||![e.x,e.y,e.z??0,e.p?.w,e.p?.d].every(Number.isFinite)||Math.abs((e.z??0)-z)>.35||e.p.w<=0||e.p.d<=0)continue;
  const a=(e.r||0)*Math.PI/180,dx=Math.abs(Math.cos(a))*e.p.w/2+Math.abs(Math.sin(a))*e.p.d/2,dy=Math.abs(Math.sin(a))*e.p.w/2+Math.abs(Math.cos(a))*e.p.d/2;
  rows.push({id:'native-'+(i+1),kind:e.o,role:role[e.o],p:[e.x,e.y],box:[e.x-dx,e.y-dy,e.x+dx,e.y+dy]});
 }return rows;
}
function simplify(p){const out=[];for(const q of p){if(out.length===0||Math.hypot(...q.map((v,i)=>v-out.at(-1)[i]))>1e-7){if(out.length>1&&orthogonal(out.at(-2),q)&&orthogonal(out.at(-2),out.at(-1))&&orthogonal(out.at(-1),q))out.pop();out.push(q)}}return out}
function route(a,b,S,O){
 const p=[a,[b[0],a[1]],b],q=[a,[a[0],b[1]],b],valid=A=>A.slice(1).every((x,i)=>clearSegment(A[i],x,S,O));
 if(valid(p))return simplify(p);if(valid(q))return simplify(q);
 // Bounded rectilinear visibility grid from actual room spans and known fixture footprints.
 // Reduced candidate coordinate set; never fall back to a route through a wall.
 const bounds=[Math.min(...S.map(q=>q.x0)),Math.min(...S.map(q=>q.y0)),Math.max(...S.map(q=>q.x1)),Math.max(...S.map(q=>q.y1))],step=Math.max(.08,(bounds[2]-bounds[0])/60,(bounds[3]-bounds[1])/60),round=x=>+x.toFixed(6);
 const coord=(n)=>{const A=[a[n],b[n]];for(let x=bounds[n]+step/2;x<bounds[n+2];x+=step)A.push(round(x));for(const f of O)A.push(round(f[n]-.03),round(f[n+2]+.03));return [...new Set(A)].sort((a,b)=>a-b)};
 const X=coord(0),Y=coord(1);if(X.length*Y.length>25000)return null;
 const N=Y.length,id=(x,y)=>x*N+y,point=i=>[X[Math.floor(i/N)],Y[i%N]],from=id(X.indexOf(a[0]),Y.indexOf(a[1])),to=id(X.indexOf(b[0]),Y.indexOf(b[1]));if(from<0||to<0)return null;
 const Q=[from],prev=new Map([[from,-1]]);for(let i=0;i<Q.length;i++){const u=Q[i];if(u===to){const P=[];for(let v=to;v>=0;v=prev.get(v))P.push(point(v));return simplify(P.reverse())}const xi=Math.floor(u/N),yi=u%N;for(const [x,y] of [[xi-1,yi],[xi+1,yi],[xi,yi-1],[xi,yi+1]]){if(x<0||x>=X.length||y<0||y>=Y.length)continue;const v=id(x,y);if(prev.has(v))continue;const P=point(v);if(!contained(P,S)||blocked(P,O)||!clearSegment(point(u),P,S,O))continue;prev.set(v,u);Q.push(v)}}return null;
}
export function conceptualDrainage({rooms=[],roomIndex,outlet,confirmed=false,fixtures=[],source=[]}={}){
 const message=['Conceptual draft only; fixture reference centres, not verified pipe connections. No diameter, slope, Z or code compliance.','Borrador conceptual; centros de referencia de artefactos, no conexiones verificadas. Sin diámetro, pendiente, cota Z ni cálculo normativo.'];
 const result=(status,extra={})=>({status,message,routes:[],...extra});
 if([...(source||[]),...(source?.symbols||[])].some(x=>x.system==='sewer'))return result('source-present');
 const r=rooms[roomIndex],S=(r?.spans||[]).filter(spanOK);
 if(!wet(r)||!S.length)return result('wet-room-required');
 if(!confirmed||!finite(outlet)||!contained(outlet,S))return result('confirmed-reference-required');
 const F=fixtures.filter(f=>typeof f.id==='string'&&finite(f.p)&&Array.isArray(f.box)&&f.box.length===4&&f.box.every(Number.isFinite)&&['main','branch'].includes(f.role)&&contained(f.p,S));
 if(!F.length)return result('fixture-reference-required');
 if(F.some(f=>blocked(outlet,[f.box])))return result('reference-over-fixture');
 const routes=[],unrouted=[];for(const f of F){const O=F.filter(q=>q.id!==f.id).map(q=>q.box),p=route(f.p,outlet,S,O);if(p?.length>1)routes.push({fixtureId:f.id,role:f.role,points:p,source:'conceptual-unverified'});else unrouted.push(f.id)}
 return result(routes.length?(unrouted.length?'partial-draft':'draft'):'blocked',{routes,unrouted,outlet:outlet.slice(0,2),roomIndex});
}

export function draftSvg(draft,px,t=(a,b)=>a){
 if(!draft?.routes?.length)return '';
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const colour=q=>q.role==='main'?'#c32222':'#805027',path=q=>q.points.map((p,i)=>(i?'L':'M')+px(p)).join(''),[x,y]=px(draft.outlet).split(' ');
 return '<g data-drainage-draft="unverified">'+draft.routes.map(q=>'<path data-draft-fixture="'+esc(q.fixtureId)+'" data-draft-role="'+q.role+'" d="'+path(q)+'" fill="none" stroke="'+colour(q)+'" stroke-width=".52" stroke-dasharray="1.8 1" style="print-color-adjust:exact;-webkit-print-color-adjust:exact"/>').join('')+'<circle cx="'+x+'" cy="'+y+'" r="1.8" fill="#fff" stroke="#c32222" stroke-width=".48"/><text x="'+x+'" y="'+(+y-2.8)+'" font-size="2.7" font-weight="700" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width=".7" fill="#442b23">'+esc(t('REFERENCE · DRAFT ONLY','REFERENCIA · BORRADOR'))+'</text></g>';
}
export function draftDXF(draft){
 if(!draft?.routes?.length)throw Error('No draft routes');const d=[],p=(...a)=>d.push(...a.map(String));p(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,3);
 const L={branch:'A-DRAFT-WASTEWATER',main:'A-DRAFT-SEWAGE'};
 for(const [name,c] of [[L.branch,32],[L.main,1],['A-DRAFT-WARNING',7]])p(0,'LAYER',2,name,70,0,62,c,6,'CONTINUOUS');p(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const q of draft.routes){p(0,'LWPOLYLINE',8,L[q.role],90,q.points.length,70,0);for(const xy of q.points)p(10,xy[0],20,xy[1])}
 p(0,'TEXT',8,'A-DRAFT-WARNING',10,draft.outlet[0],20,draft.outlet[1],30,0,40,.08,1,'BORRADOR CONCEPTUAL / NOT FOR CONSTRUCTION - NO VERIFIED PIPE CONNECTION, Z, SLOPE OR DIAMETER',0,'ENDSEC',0,'EOF');return d.join('\n')+'\n';
}
