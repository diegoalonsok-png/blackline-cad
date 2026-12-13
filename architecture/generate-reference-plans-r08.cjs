'use strict';
function generate(spec,template,lib){
 const [name,en,scheme,dorms,s,b,foot,walls,rooms,furniture,decks,pools]=spec;
 const parse=s=>s.trim().split(/\s+/).map(Number), pairs=s=>{let a=parse(s);return a.filter((_,i)=>!(i%2)).map((x,i)=>[x,a[2*i+1]])};
 const xy=(x,y)=>[(x-b[0])*s,(b[3]-y)*s], rad=a=>a*Math.PI/180;
 const n=v=>Number(v.toFixed(6)), num=v=>typeof v==="number"?String(n(v)):String(v);
 const enc=a=>a.map(q=>q.map(num).join("\n")).join("\n")+"\n";
 const lines=template.replace(/\r/g,"").trimEnd().split("\n"), rs=[];
 for(let i=0;i<lines.length;i+=2){let q=[+lines[i],lines[i+1]];if(q[0]===0)rs.push([]);rs.at(-1).push(q)}
 const typ=z=>z[0][1], get=(z,k)=>z.find(q=>q[0]===k)?.[1], section=k=>rs.findIndex(z=>typ(z)==="SECTION"&&get(z,2)===k), end=i=>rs.findIndex((z,j)=>j>i&&typ(z)==="ENDSEC");
 let handle=0x10000, H=()=> (handle++).toString(16).toUpperCase();
 const layer={ "A-WALL":["#222222",40],"A-WALL-HATCH":["#222222",0],"A-DOOR":["#f2bc79",9],"A-DOOR-LEAF":["#f2bc79",5],"A-WIND":["#82d5ff",9],"A-WIND-GLASS":["#82d5ff",0],"A-FURN":["#e1b5ff",13],"A-FIXT":["#8ae3df",15],"A-CASE":["#c9e28c",13],"A-FLOR":["#e9e9e9",5],"A-DECK":["#d3c3a5",5],"A-DECK-HATCH":["#e9e9e9",0],"A-ANNO":["#222222",9],"A-DIMS":["#222222",0],"A-DIMS-INT":["#222222",0],"A-SITE":["#c1cfb6",9],"A-KITCH":["#ffd17d",13],"A-STAIR":["#e2c7a3",13],"A-CAR":["#b8cee8",13],"POOL-WATER":["#82d5ff",5]};
 const wallRuns=[], mountRuns=[], occupied=[], doorJobs=[], doorReserved=[], sanitary=[];const ents=[], defs=new Map(), shapes=[], metrics={blocks:0,doors:0,windows:0,hatches:0,dimensions:0,walls:0,fixturesSnapped:0,fixturesUnresolved:0,blockOverlapCandidates:0,adjustedBlocks:0,hingedClear:0,slidingClear:0,doorUnresolved:0,doorAudit:[],fixtureClearanceWarnings:[],passageWarnings:[],wallTrims:0,unresolved:[]};
 const make=(t,l,sub,extra,owner="17",child=false)=>[[0,t],[5,H()],[330,owner],[100,"AcDbEntity"],[8,l],...(child?[[62,0]]:[]),[100,sub],...extra];
 const point=(k,p)=>[[k,p[0]],[k+10,p[1]],[k+20,0]];
 const pl=(l,p,closed,owner="17",child=false)=>make("LWPOLYLINE",l,"AcDbPolyline",[[90,p.length],[70,closed?1:0],...p.flatMap(v=>[[10,v[0]],[20,v[1]]])],owner,child);
 const line=(l,a,b,owner="17",child=false)=>make("LINE",l,"AcDbLine",[...point(10,a),...point(11,b)],owner,child);
 const circle=(l,p,r,owner="17",child=false)=>make("CIRCLE",l,"AcDbCircle",[...point(10,p),[40,r]],owner,child);
 const arc=(l,p,r,a,b,owner="17",child=false)=>make("ARC",l,"AcDbCircle",[...point(10,p),[40,r],[100,"AcDbArc"],[50,(a%360+360)%360],[51,(b%360+360)%360]],owner,child);
 const txt=(l,p,t,h,owner="17",child=false,ang=0)=>make("TEXT",l,"AcDbText",[...point(10,p),[40,h],[1,t],[50,ang],[7,"Standard"],[72,1],...point(11,p),[100,"AcDbText"],[73,2]],owner,child);
 const hatch=(l,p,color)=>{metrics.hatches++;return make("HATCH",l,"AcDbHatch",[...point(10,[0,0]),[210,0],[220,0],[230,1],[2,"SOLID"],[70,1],[71,0],[91,1],[92,3],[72,0],[73,1],[93,p.length],...p.flatMap(v=>[[10,v[0]],[20,v[1]]]),[97,0],[75,0],[76,1],[98,0]]).map((q,i,a)=>q).flatMap(q=>q[0]===100&&q[1]==="AcDbHatch"&&color?[[420,parseInt(color.slice(1),16)],q]:[q])};
 const rect=(x1,y1,x2,y2)=>[[x1,y1],[x2,y1],[x2,y2],[x1,y2]];
 const esc=t=>String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
 const svgColor=l=>({"A-WIND":"#2575a2","A-WIND-GLASS":"#53a9ce","A-DOOR":"#976129","A-DOOR-LEAF":"#976129","A-FURN":"#8055a1","A-FIXT":"#267d7c","A-KITCH":"#a36d22","A-CASE":"#648232","A-CAR":"#53789d","A-DECK":"#a08e72","A-DECK-HATCH":"#e5e0d8","A-FLOR":"#eee","POOL-WATER":"#b6e7ef"}[l]||"#333");
 const svgPts=p=>p.map(v=>`${n(v[0])},${n(-v[1])}`).join(" ");
 const S=(l,p,closed=true,fill="none",width)=>shapes.push(`<${closed?"polygon":"polyline"} points="${svgPts(p)}" fill="${fill}" stroke="${svgColor(l)}" stroke-width="${width??(l==="A-WALL"?.035:.017)}" stroke-linejoin="round"/>`);
 const P=(l,p,closed=true)=>{ents.push(pl(l,p,closed));S(l,p,closed)};
 const F=(l,p,color)=>{ents.push(hatch(l,p,color));S(l,p,true,color||svgColor(l),0)};
 const T=(l,p,t,h=.15,ang=0)=>{ents.push(txt(l,p,t,h,"17",false,ang));shapes.push(`<text x="${n(p[0])}" y="${n(-p[1])}" transform="rotate(${-ang} ${n(p[0])} ${n(-p[1])})" text-anchor="middle" dominant-baseline="central" font-size="${h}" fill="#303030">${esc(t)}</text>`)};
 const polys=foot.split("|").map(x=>pairs(x).map(p=>xy(...p)));
 
 for(const d of decks.split(";").filter(Boolean)){const [x,y,X,Y]=parse(d),a=xy(x,y),c=xy(X,Y),p=rect(a[0],c[1],c[0],a[1]);F("A-DECK-HATCH",p,"#e9e3d8");P("A-DECK",p);for(let x=a[0]+.22;x<c[0]-.05;x+=.22)P("A-DECK",[[x,c[1]],[x,a[1]]],false)}
 for(const d of pools.split(";").filter(Boolean)){const [x,y,X,Y]=parse(d),a=xy(x,y),c=xy(X,Y),p=rect(a[0],c[1],c[0],a[1]);F("POOL-WATER",p,"#b6e7ef");P("POOL-WATER",p)}
 for(const p of polys)F("A-FLOR",p,"#f5f5f3");
 const define=(key,fn)=>{if(defs.has(key))return defs.get(key);let owner=H(), records=fn(owner);let d={owner,records};defs.set(key,d);return d};
 const insert=(l,key,p,angle=0)=>{ents.push(make("INSERT",l,"AcDbBlockReference",[[2,key],...point(10,p),[41,1],[42,1],[43,1],[50,angle]]));metrics.blocks++};
 const project=(p,x,y,a)=>[p[0]+x*Math.cos(rad(a))-y*Math.sin(rad(a)),p[1]+x*Math.sin(rad(a))+y*Math.cos(rad(a))];
 const addDoor=(p,a,len,th,kind)=>{
  const key=`R08_${kind}_${Math.round(len*1000)}_${Math.round(th*1000)}`;const isD=kind==="D",isG=kind==="G",l=isD||isG?"A-DOOR":"A-WIND";
  define(key,o=>{const q=[];const L=(a,b,l="0")=>q.push(line(l,a,b,o,l==="0"));
    L([0,-th/2],[0,th/2]);L([len,-th/2],[len,th/2]);
    if(isD){L([0,0],[0,len],"A-DOOR-LEAF");q.push(arc("A-DOOR-LEAF",[0,0],len,0,90,o));}
    else{for(const y of [-th/2+.025,0,th/2-.025])L([0,y],[len,y],isG?"0":"A-WIND-GLASS");}return q});
  insert(l,key,p,a);
  const seg=(x,y,X,Y,ll=l)=>S(ll,[project(p,x,y,a),project(p,X,Y,a)],false);
  seg(0,-th/2,0,th/2);seg(len,-th/2,len,th/2);
  if(isD){metrics.doors++;seg(0,0,0,len,"A-DOOR-LEAF");S("A-DOOR-LEAF",Array.from({length:17},(_,i)=>project(p,len*Math.cos(Math.PI*i/32),len*Math.sin(Math.PI*i/32),a)),false)}
  else{metrics.windows+=!isG?1:0;for(const y of [-th/2+.025,0,th/2-.025])seg(0,y,len,y,isG?l:"A-WIND-GLASS")}
 };
 for(const [wi,w] of walls.split(";").filter(Boolean).entries()){
  const a=w.trim().split(/\s+/),p=xy(+a[0],+a[1]),q=xy(+a[2],+a[3]),dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy),ang=Math.atan2(dy,dx)*180/Math.PI;
  if(L<.01)continue;
  const exterior=polys.some(poly=>poly.some((u,i)=>{let v=poly[(i+1)%poly.length];const cross=z=>Math.abs((v[0]-u[0])*(z[1]-u[1])-(v[1]-u[1])*(z[0]-u[0]));const within=z=>z[0]>=Math.min(u[0],v[0])-.03&&z[0]<=Math.max(u[0],v[0])+.03&&z[1]>=Math.min(u[1],v[1])-.03&&z[1]<=Math.max(u[1],v[1])+.03;return cross(p)<.02&&cross(q)<.02&&within(p)&&within(q)}));
  const th=exterior?.24:.13, openings=[];
  for(let i=4;i<a.length;i+=3){let u=+a[i]*L,v=+a[i+1]*L,k=a[i+2];if(k==="D"){let width=Math.min(v-u,1.05);if(width<.75&&L>=1.2)width=.75;const c=(u+v)/2;u=Math.max(.05,c-width/2);v=Math.min(L-.05,c+width/2)}if(v>u)openings.push([u,v,k])}
  openings.sort((a,b)=>a[0]-b[0]);if(openings.every(v=>v[2]==='W'))mountRuns.push({a:p,b:q,th});let start=0;
  function run(u,v){if(v-u<.005)return;const poly=rect(u,-th/2,v,th/2).map(z=>project(p,z[0],z[1],ang));wallRuns.push({a:project(p,u,0,ang),b:project(p,v,0,ang),th,poly,wi});}
  for(let [u,v,k] of openings){u=Math.max(start,u);if(v<=u)continue;run(start,u);if(k==="D")doorJobs.push({p:project(p,u,0,ang),a:ang,len:v-u,th,wall:wi});else if(k!=="O")addDoor(project(p,u,0,ang),ang,v-u,th,k);start=v}run(start,L)
 }
 // Clip crossing wall returns out of the clear door opening before drawing or placing blocks.
 const clipConvex=(subject,clip)=>{let out=subject;const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 for(let i=0;i<clip.length;i++){const a=clip[i],b=clip[(i+1)%clip.length],input=out;out=[];if(!input.length)break;let p=input.at(-1),pv=cross(a,b,p);for(const q of input){const qv=cross(a,b,q);if((pv>=-1e-8)!==(qv>=-1e-8)){const t=pv/(pv-qv);out.push([p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])]);}if(qv>=-1e-8)out.push(q);p=q;pv=qv;}}
 return out;};
 for(const d of doorJobs){const cut=rect(.018,-d.th/2-.028,d.len-.018,d.th/2+.028).map(v=>project(d.p,v[0],v[1],d.a));const next=[];
 for(const w of wallRuns){if(w.wi===d.wall){next.push(w);continue}const hit=clipConvex(w.poly,cut);if(hit.length<3){next.push(w);continue}
 const area=Math.abs(hit.reduce((t,p,i)=>{const q=hit[(i+1)%hit.length];return t+p[0]*q[1]-p[1]*q[0]},0))/2;if(area<.00006){next.push(w);continue}
 const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],L=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)*180/Math.PI,ts=hit.map(p=>((p[0]-w.a[0])*dx+(p[1]-w.a[1])*dy)/L),lo=Math.max(0,Math.min(...ts)-.006),hi=Math.min(L,Math.max(...ts)+.006);
 for(const [u,v] of [[0,lo],[hi,L]])if(v-u>.035)next.push({...w,a:project(w.a,u,0,angle),b:project(w.a,v,0,angle),poly:rect(u,-w.th/2,v,w.th/2).map(z=>project(w.a,z[0],z[1],angle))});
 metrics.wallTrims++;}
 wallRuns.splice(0,wallRuns.length,...next);}
 for(const w of wallRuns){F("A-WALL-HATCH",w.poly);P("A-WALL",w.poly);metrics.walls++;}
 const fixtureLayer=id=>id.startsWith("san-")?"A-FIXT":id.startsWith("kq-")?"A-KITCH":id.startsWith("veh-")?"A-CAR":id.includes("placard")?"A-CASE":id.startsWith("esc-")?"A-STAIR":"A-FURN";
 const geomPts=e=>e.type==="rect"?rect(e.a.x,e.a.y,e.b.x,e.b.y):e.type==="polyline"||e.type==="hatch"?e.pts.map(v=>[v.x,v.y]):e.type==="line"?[[e.a.x,e.a.y],[e.b.x,e.b.y]]:e.type==="ellipse"?Array.from({length:48},(_,i)=>project([e.c.x,e.c.y],e.rx*Math.cos(i*Math.PI/24),e.ry*Math.sin(i*Math.PI/24),(e.rotation||0)*180/Math.PI)):e.type==="circle"?Array.from({length:40},(_,i)=>[e.c.x+e.r*Math.cos(i*Math.PI/20),e.c.y+e.r*Math.sin(i*Math.PI/20)]):e.type==="arc"?Array.from({length:25},(_,i)=>{let a=e.a0+(e.a1-e.a0)*i/24;return[e.c.x+e.r*Math.cos(a),e.c.y+e.r*Math.sin(a)]}):[];
 const overlaps=(A,B)=>{for(const poly of [A,B])for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],nx=p[1]-q[1],ny=q[0]-p[0],len=Math.hypot(nx,ny);if(len<1e-8)continue;const proj=x=>x.map(z=>(nx*z[0]+ny*z[1])/len),a=proj(A),b=proj(B);if(Math.max(...a)<=Math.min(...b)+.008||Math.max(...b)<=Math.min(...a)+.008)return false}return true};
 const envelope=(p,g,a)=>rect(-g.w/2,-g.d/2,g.w/2,g.d/2).map(z=>project(p,z[0],z[1],a));
 const blocked=poly=>wallRuns.some(w=>overlaps(poly,w.poly))||occupied.some(w=>overlaps(poly,w));
 const clearDoor=(p,a,len,th,hinge,side)=>{
  const h=hinge===0? .028:len-.028, y=side*(th/2+.024), sign=hinge===0?1:-1, rr=len-.055;
  const local=[[h,y],...Array.from({length:33},(_,i)=>[h+sign*rr*Math.cos(i*Math.PI/64),y+side*rr*Math.sin(i*Math.PI/64)])];
  return {poly:local.map(v=>project(p,v[0],v[1],a)),h,y,sign,side,rr,kind:'hinged',hinge};
 };
 const slideDoor=(p,a,len,th,hinge,side)=>{
  const y=side*(th/2+.045),x0=hinge===0?-len:0,x1=hinge===0?len:len*2;
  const track=rect(x0,y-.022,x1,y+.022).map(v=>project(p,v[0],v[1],a));
  // A surface-mounted leaf needs a continuous wall on the receiving side.
  const back=Array.from({length:9},(_,i)=>project(p,(hinge===0?-1:1)*((i+.5)*len/9)+(hinge===0?0:len),0,a));
  const support=back.every(pt=>wallRuns.some(w=>{const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],L=Math.hypot(dx,dy),t=((pt[0]-w.a[0])*dx+(pt[1]-w.a[1])*dy)/L;return Math.abs((pt[0]-w.a[0])*dy-(pt[1]-w.a[1])*dx)/L<.03&&t>=-.005&&t<=L+.005;}));
  return {poly:track,y,hinge,side,kind:'sliding',support};
 };
 const doorCandidates=d=>{const out=[];const passage=rect(.055,-d.th/2-.025,d.len-.055,d.th/2+.025).map(v=>project(d.p,v[0],v[1],d.a));if(blocked(passage))metrics.passageWarnings.push({wall:d.wall,position:d.p.map(n),wallHits:wallRuns.filter(w=>overlaps(passage,w.poly)).length,blockHits:occupied.filter(w=>overlaps(passage,w)).length});for(const side of [1,-1])for(const hinge of [0,1]){const h=clearDoor(d.p,d.a,d.len,d.th,hinge,side);if(!blocked(h.poly))out.push(h);const s=slideDoor(d.p,d.a,d.len,d.th,hinge,side);if(s.support&&!blocked(s.poly))out.push(s)}return out.sort((a,b)=>Number(a.kind==='sliding')-Number(b.kind==='sliding'))};
 const drawChosenDoor=(d,c)=>{
  const {p,a,len,th}=d,key='R08_CHECKED_'+Math.round(len*1000)+'_'+Math.round(th*1000)+'_'+c.kind+'_'+c.hinge+'_'+c.side;
  const parts=[[[0,-th/2],[0,th/2]],[[len,-th/2],[len,th/2]]], leaf=[];
  if(c.kind==='hinged'){leaf.push([[c.h,c.y],[c.h,c.y+c.side*c.rr]]);}
  else if(c.kind==='sliding'){leaf.push([[0,c.y],[len,c.y]],[[0,c.y+.035*c.side],[len,c.y+.035*c.side]],[[c.hinge===0?-len:len,c.y],[c.hinge===0?0:2*len,c.y]]);}
  define(key,o=>{const q=parts.map(([u,v])=>line("0",u,v,o,true));for(const [u,v] of leaf)q.push(line("A-DOOR-LEAF",u,v,o));if(c.kind==='hinged'){const a0=c.sign===1?0:180,a1=c.side===1?90:270,delta=(a1-a0+360)%360;q.push(arc("A-DOOR-LEAF",[c.h,c.y],c.rr,delta===90?a0:a1,delta===90?a1:a0,o))}return q});
  insert("A-DOOR",key,p,a);for(const [u,v] of parts)S("A-DOOR",[project(p,...u,a),project(p,...v,a)],false);for(const [u,v] of leaf)S("A-DOOR-LEAF",[project(p,...u,a),project(p,...v,a)],false);
  if(c.kind==='hinged')S("A-DOOR-LEAF",c.poly.slice(1),false);
  if(c.kind==='unresolved')T("A-ANNO",project(p,len/2,th/2+.16,a),"REVISAR VANO",.12,a);
  metrics.doors++;
 };
 const resolveDoors=()=>{
  const jobs=doorJobs.map((d,i)=>({...d,i,options:doorCandidates(d)})).sort((a,b)=>a.options.length-b.options.length);let best=null,visits=0;
  const search=(i,selected,cost)=>{if(++visits>160000||best&&cost>=best.cost)return;if(i===jobs.length){best={cost,selected:[...selected]};return}
   const d=jobs[i];for(const c of d.options){if(selected.some(x=>x.c.poly&&overlaps(c.poly,x.c.poly)))continue;selected.push({d,c});search(i+1,selected,cost+(c.kind==='sliding'?1:0));selected.pop();}
   selected.push({d,c:{kind:'unresolved',hinge:0,side:1}});search(i+1,selected,cost+100);selected.pop();
  };search(0,[],0);if(!best)throw Error('door solver failed');
  for(const {d,c} of best.selected.sort((a,b)=>a.d.i-b.d.i)){drawChosenDoor(d,c);if(c.poly)doorReserved.push(c.poly);if(c.kind==='hinged')metrics.hingedClear++;else if(c.kind==='sliding')metrics.slidingClear++;else metrics.doorUnresolved++;
   metrics.doorAudit.push({door:d.i+1,wall:d.wall,position:d.p.map(n),width:n(d.len),type:c.kind,hinge:c.hinge,side:c.side,candidates:d.options.length});}
 };
 
 const snapFixture=(original,g,id)=>{let best=null;for(const w of id==='san-banera'?[...wallRuns,...mountRuns]:wallRuns){const dx=w.b[0]-w.a[0],dy=w.b[1]-w.a[1],L=Math.hypot(dx,dy);if(L<g.w+.04)continue;const ux=dx/L,uy=dy/L,nx=-uy,ny=ux;
 const t=(original[0]-w.a[0])*ux+(original[1]-w.a[1])*uy;
 for(const sign of [1,-1]){if(((original[0]-w.a[0])*nx+(original[1]-w.a[1])*ny)*sign<-.04)continue;const angle=Math.atan2(dy,dx)*180/Math.PI+(sign===1?0:180);for(const off of [0,-.15,.15,-.3,.3,-.45,.45,-.6,.6,-.8,.8]){const at=Math.max(g.w/2+.02,Math.min(L-g.w/2-.02,t+off)),gap=w.th/2+g.d/2+.008,p=[w.a[0]+ux*at+nx*sign*gap,w.a[1]+uy*at+ny*sign*gap],dist=Math.hypot(p[0]-original[0],p[1]-original[1]);
 if(dist>1.15||blocked(envelope(p,g,angle)))continue;
 const front=rect(-g.w/2,g.d/2,g.w/2,g.d/2+.55).map(v=>project(p,v[0],v[1],angle));const penalty=blocked(front)?1:0,score=dist+penalty*.8;
 if(best&&score>=best.score)continue;best={p,angle,dist,score};}}}return best};
 const put=(id,x,y,a)=>{
  if(id==="kq-bachaDoble")id="kq-bacha2";
  let g=id==='san-lav2'&&name.includes('estudio y cochera doble')?lib.build(id,1.20,.45):id==='san-banera'&&name.includes('estudio y cochera doble')?lib.build(id,1.50,.75):lib.build(id);if(id==="dor-cama2"){const B=new lib.Builder();B.rect(.45,0,1.6,2);B.rect(.5,1.44,1.5,.51);B.rrect(.59,1.53,.62,.36,.04);B.rrect(1.29,1.53,.62,.36,.04);B.line(.45,1.35,2.05,1.35);B.rect(0,1.52,.4,.45);B.rect(2.1,1.52,.4,.45);g={entities:B.out,w:2.5,d:2}}
  const l=fixtureLayer(id),key="R08_LIB_"+id.replace(/-/g,"_").toUpperCase(),center=[g.w/2,g.d/2];let p=xy(x,y);if(/^san-/.test(id)){const fit=snapFixture(p,g,id);if(fit){p=fit.p;a=fit.angle;metrics.fixturesSnapped++}else {metrics.fixturesUnresolved++;metrics.unresolved.push({id,source:[x,y],reason:'no free wall placement within 1.15 m'});}}if(!/^san-/.test(id)&&blocked(envelope(p,g,a))){let best=null;for(const d of [.12,.24,.36,.48,.60,.75])for(let i=0;i<16;i++){const phi=i*Math.PI/8,q=[p[0]+d*Math.cos(phi),p[1]+d*Math.sin(phi)];if(!blocked(envelope(q,g,a))&&(!best||d<best.d))best={q,d}}if(best){p=best.q;metrics.adjustedBlocks++}}
 const env=envelope(p,g,a);if(blocked(env)){metrics.blockOverlapCandidates++;metrics.unresolved.push({id,source:[x,y],reason:"bounding envelope intersects wall or other block"});}occupied.push(env);if(/^san-/.test(id))sanitary.push({id,p,a,g,source:[x,y],env});
  define(key,o=>g.entities.map(e=>{const tr=v=>[v[0]-center[0],v[1]-center[1]];if(e.type==="text")return txt("0",tr([e.p.x,e.p.y]),e.text,e.h,o,true,e.rotation||0);if(e.type==="circle")return circle("0",tr([e.c.x,e.c.y]),e.r,o,true);if(e.type==="arc")return arc("0",tr([e.c.x,e.c.y]),e.r,e.a0*180/Math.PI,e.a1*180/Math.PI,o,true);const q=geomPts(e).map(tr);return q.length>=2?pl("0",q,e.type!=="line"&&e.type!=="arc"&&(e.type!=="polyline"||e.closed),o,true):null}).filter(Boolean));
  insert(l,key,p,a);
  for(const e of g.entities){const q=geomPts(e).map(v=>project(p,v[0]-center[0],v[1]-center[1],a));if(q.length>1)S(l,q,e.type!=="line"&&e.type!=="arc"&&(e.type!=="polyline"||e.closed))}
 };
 for(const f of furniture.split(";").filter(Boolean)){const [id,x,y,a]=f.split(" ");put(id,+x,+y,+a)}
 resolveDoors();
 for(const f of sanitary){const {id,p,a,g,env,source}=f;if(id==='san-ducha'||id==='san-banera')continue;
 const front=rect(-g.w/2,g.d/2+.012,g.w/2,g.d/2+.55).map(v=>project(p,v[0],v[1],a));
 if(wallRuns.some(w=>overlaps(front,w.poly))||occupied.some(w=>w!==env&&overlaps(front,w)))metrics.fixtureClearanceWarnings.push({id,source,reason:'0.55 m nominal front clearance intersects fixed geometry; review'});
 }
 if(scheme==="Patio lateral"){const a=xy(492,547),c=xy(560,605);P("A-STAIR",rect(a[0],c[1],c[0],a[1]));for(let y=c[1]+.27;y<a[1]-.05;y+=.27)P("A-STAIR",[[a[0],y],[c[0],y]],false)}
 const dim=(a,b,offset,l)=>{let dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<.2)return;let ux=dx/L,uy=dy/L,nx=-uy,ny=ux,p=[a[0]+nx*offset,a[1]+ny*offset],q=[b[0]+nx*offset,b[1]+ny*offset],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2],val=L.toFixed(2),angle=Math.atan2(dy,dx)*180/Math.PI,key="*D"+(++metrics.dimensions);
 const segments=[[p,q],[a,[p[0]+nx*.08,p[1]+ny*.08]],[b,[q[0]+nx*.08,q[1]+ny*.08]],[[p[0]-.05*ux-.05*nx,p[1]-.05*uy-.05*ny],[p[0]+.05*ux+.05*nx,p[1]+.05*uy+.05*ny]],[[q[0]-.05*ux-.05*nx,q[1]-.05*uy-.05*ny],[q[0]+.05*ux+.05*nx,q[1]+.05*uy+.05*ny]]];
 const label=[mid[0]+nx*.13,mid[1]+ny*.13];define(key,o=>[...segments.map(([a,b])=>line("0",a,b,o,true)),txt("0",label,val,.13,o,true,angle)]);
 ents.push(make("DIMENSION",l,"AcDbDimension",[[2,key],...point(10,q),...point(11,label),[70,33],[1,"<>"],[3,"Standard"],[100,"AcDbAlignedDimension"],...point(13,a),...point(14,b)]));
 for(const seg of segments)S(l,seg,false,"none",.012);shapes.push(`<text x="${n(label[0])}" y="${n(-label[1])}" transform="rotate(${-angle} ${n(label[0])} ${n(-label[1])})" text-anchor="middle" font-size=".13" fill="#333">${val}</text>`)
 };
 for(const rr of rooms.split(";").filter(Boolean)){const [label,...v]=rr.split(","),[x,y,X,Y]=v.map(Number),a=xy(x,y),q=xy(X,Y),w=q[0]-a[0],h=a[1]-q[1];T("A-ANNO",[(a[0]+q[0])/2,a[1]-.20],label,.14);if(w*h>=8&&Math.min(w,h)>=1.8){dim([a[0]+.12,q[1]+.25],[q[0]-.12,q[1]+.25],0,"A-DIMS-INT");dim([q[0]-.23,q[1]+.12],[q[0]-.23,a[1]-.12],0,"A-DIMS-INT")}}
 if(scheme==="Pabellones oblicuos"){for(const [label,x,y] of [["ESTAR",433,365],["COMEDOR",548,398],["COCINA",650,449],["SUITE",800,464],["PATIO",470,550]])T("A-ANNO",xy(x,y),label,.14);const a=xy(748,627),q=xy(1018,842);P("A-SITE",rect(a[0],q[1],q[0],a[1]));}
 const W=(b[2]-b[0])*s,D=(b[3]-b[1])*s;dim([0,0],[W,0],-.65,"A-DIMS");dim([W,0],[W,D],-.65,"A-DIMS");
 const area=polys.reduce((sum,p)=>sum+Math.abs(p.reduce((t,a,i)=>{const q=p[(i+1)%p.length];return t+a[0]*q[1]-a[1]*q[0]},0))/2,0);
 T("A-ANNO",[W/2,-1.1],"R08 | REDIBUJO PRELIMINAR | MEDIDAS ESTIMADAS",.16);
 // Preserve the original ezdxf document tables and object dictionary. Replace only model entities, add new block records and layers.
 const blockSection=section("BLOCKS"),entitySection=section("ENTITIES"),tableSection=section("TABLES");
 const blockTable=rs.findIndex(z=>typ(z)==="TABLE"&&get(z,2)==="BLOCK_RECORD"),blockEnd=rs.findIndex((z,i)=>i>blockTable&&typ(z)==="ENDTAB");
 const layerTable=rs.findIndex(z=>typ(z)==="TABLE"&&get(z,2)==="LAYER"),layerEnd=rs.findIndex((z,i)=>i>layerTable&&typ(z)==="ENDTAB");
 const extraLayers=Object.keys(layer).filter(l=>!rs.some(z=>typ(z)==="LAYER"&&get(z,2)===l)).map(l=>[[0,"LAYER"],[5,H()],[330,"1"],[100,"AcDbSymbolTableRecord"],[100,"AcDbLayerTableRecord"],[2,l],[70,0],[62,7],[6,"Continuous"],[370,layer[l][1]],[390,"13"],[347,"21"],...(l==="POOL-WATER"?[[420,0x82d5ff]]:[])]);
 const newRecords=[],newBlocks=[];
 for(const [key,{owner,records}] of defs){newRecords.push([[0,"BLOCK_RECORD"],[5,owner],[330,"9"],[100,"AcDbSymbolTableRecord"],[100,"AcDbBlockTableRecord"],[2,key],[70,0],[280,1],[281,0]]);newBlocks.push([[0,"BLOCK"],[5,H()],[330,owner],[100,"AcDbEntity"],[8,"0"],[100,"AcDbBlockBegin"],[2,key],[70,key.startsWith("*")?1:0],...point(10,[0,0]),[3,key],[1,""]],...records,[[0,"ENDBLK"],[5,H()],[330,owner],[100,"AcDbEntity"],[8,"0"],[100,"AcDbBlockEnd"]])}
 // Remove unused source definitions and records; preserve model/paper spaces and all source dictionaries.
 const keepBlockRecords=rs.slice(blockTable+1,blockEnd).filter(z=>/^\*Model_Space$|^\*Paper_Space/.test(get(z,2)||""));
 const preservedBlocks=[];let keep=false;for(let i=blockSection+1;i<end(blockSection);i++){const z=rs[i];if(typ(z)==="BLOCK")keep=/^\*Model_Space$|^\*Paper_Space/.test(get(z,2)||"");if(keep)preservedBlocks.push(z);if(typ(z)==="ENDBLK")keep=false}
 const header=rs[0];let seed=header.findIndex(q=>q[0]===9&&q[1]==="$HANDSEED");header[seed+1][1]=H();
 const count=(z,k)=>z.map(q=>q[0]===70?[70,k]:q);
 const out=[...rs.slice(0,layerTable),count(rs[layerTable],layerEnd-layerTable-1+extraLayers.length),...rs.slice(layerTable+1,layerEnd),...extraLayers,...rs.slice(layerEnd,blockTable),count(rs[blockTable],keepBlockRecords.length+newRecords.length),...keepBlockRecords,...newRecords,...rs.slice(blockEnd,blockSection+1),...preservedBlocks,...newBlocks,rs[end(blockSection)],rs[entitySection],...ents,rs[end(entitySection)],...rs.slice(end(entitySection)+1)];
 const dxf=enc(out.flat());
 const vbox=[-1.2,-D-1.2,W+2.4,D+2.8];if(scheme==="Pabellones oblicuos")vbox[2]+=4.7;if(scheme==="Patio lateral")vbox[0]-=3.5,vbox[2]+=3.5;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbox.map(n).join(" ")}" width="1200" height="${Math.round(1200*vbox[3]/vbox[2])}"><title>${esc(name)}</title><rect x="${vbox[0]}" y="${vbox[1]}" width="${vbox[2]}" height="${vbox[3]}" fill="#fff"/>${shapes.join("")}</svg>`;
 if(!Number.isFinite(area)||dxf.includes("NaN")||svg.includes("NaN")||metrics.doors<1||metrics.hatches<1||metrics.dimensions<2)throw Error("Invalid geometry "+name);
 return {dxf,svg,area:Math.round(area),metrics,name,en,scheme,dorms};
}
module.exports=generate;
