/* Mesadas. Resolver en los ejes propios del contorno, antes del recorte de
   líneas de la guía. No llenar el rectángulo que encierra una L o una U. */
const wall=/muro|tabique|wall|pared|mamp/i,top=/mesad|work.?top|counter|encimer|bajo.?mes|bancada/i;
const cabinet=/mobili|muebl|furn|cocin|kitchen|equip|lavadero|laundry|artef|electro/i;
const wet=/baño|bano|sanit|bath|toilet|vanit|lavatori/i;
const appliance=/helader|fridge|refrig|nevera|lavarrop|lavadora|washing|washer|anafe|cooktop|hob|estufa|cocina de pie/i;
const presentsBathroom=d=>d.entities.some(e=>/^(vista|alzado|section|elevation)/i.test(e.layer));
const axis=a=>[Math.cos(a),Math.sin(a)];
const local=(b,p)=>{
 const [c,s]=axis(b.r*Math.PI/180),x=p.x-b.x,y=p.y-b.y;
 return [x*c+y*s,y*c-x*s];
};
function inUnit(b,p,g=.025){
 const [x,y]=local(b,p);
 return Math.abs(x)<b.p.w/2+g&&Math.abs(y)<b.p.d/2+g;
}
// Cortar por bandas y reunir los intervalos consecutivos. Los frentes de
// las patas no se pisan en los encuentros. Se conserva el hueco central.
function bands(P){
 const Y=[...new Set(P.map(p=>p[1]))].sort((a,b)=>a-b),B=[];
 for(let j=1;j<Y.length;j++){
  const b=Y[j-1],t=Y[j],v=(b+t)/2,X=[];
  P.forEach(([x,y],i)=>{if((P[(i+1)%P.length][1]>v)!==(y>v))X.push(x)});
  X.sort((a,b)=>a-b);
  for(let i=1;i<X.length;i+=2){
   const a=X[i-1],z=X[i],prior=B.find(q=>q.a===a&&q.z===z&&q.t===b);
   if(prior)prior.t=t;else B.push({a,z,b,t});
  }
 }
 return B;
}
const dot=(x,y,c,s)=>x*c+y*s;
export function kitchenOf(d,{at:{c:origin,k},things=[]}){
 if(!k)return [];
 const fronts=[],walls=[],out=[],anchors=things.filter(q=>q.k==='kitchen'&&q.sub||q.k==='fridge');
 const bathOnly=things.some(t=>/^(wc|shower|tub|bidet)$/.test(t.k))&&!anchors.some(t=>t.k==='fridge'||t.sub==='hob');
 const xy=p=>[(p.x-origin[0])*k,(p.y-origin[1])*k];
 for(const e of d.entities){
  if(!['line','polyline','rect'].includes(e.type)||wet.test(e.layer))continue;
  const label=(e.layer||'')+' '+(d.inserts?.[e.src]?.name||'');
  const P=(e.pts||[e.a,e.b]).filter(Boolean).map(xy).filter(([x,y],i,a)=>!i||Math.hypot(x-a[i-1][0],y-a[i-1][1])>.01);
  if(P.length<2)continue;
  if(wall.test(e.layer)&&!top.test(label)){
   for(let i=1;i<P.length+Number(!!e.closed)&&walls.length<6000;i++)walls.push([...P[i-1],...P[i%P.length]]);
  }else if(P.length<=12&&(cabinet.test(label)||top.test(label)||appliance.test(label)||/^(0|default)$/i.test(e.layer)))fronts.push({P,label,closed:e.closed});
 }
 const loose=[],anchored=b=>anchors.some(q=>inUnit(b,q)),near=(u,q,D)=>Math.hypot(u.x-q.x,u.y-q.y)<D;
 for(const {P,label,closed} of fronts.slice(0,5000)){
  if(P.length<3||out.length>300||bathOnly&&!/cocin|kitchen/i.test(label)&&!appliance.test(label)&&top.test(label)&&!anchors.length||/banquina|ledge|ducha|ba[nñ]era|vanity|vanitory|placar|wardrobe/i.test(label))continue;
  let [x,y]=P[0],a=Math.atan2(P[1][1]-y,P[1][0]-x),[c,s]=axis(a);
  const mm=v=>Math.round(v*1000)/1000;
  const Q=P.map(([X,Y])=>[mm(dot(X-x,Y-y,c,s)),mm(dot(X-x,Y-y,-s,c))]);
  const loop=closed||Math.hypot(...Q.at(-1))<.012;
  if(loop&&Math.hypot(...Q.at(-1))<.012)Q.pop();
  if(Q.some(([u,v],i)=>{const [U,V]=Q[(i+1)%Q.length];return (i+1<Q.length||loop)&&Math.min(Math.abs(u-U),Math.abs(v-V))>.003}))continue;
  const make=(u,v,w,d,r)=>({o:'kitchen',x:x+c*u-s*v,y:y+s*u+c*v,r:a*180/Math.PI+r,p:{w,d,sink:'none',hob:'none',upper:false},ids:[]});
  const B=[];
  if(loop&&[4,6,8].includes(Q.length)){
   const choices=[0,1].map(f=>bands(f?Q.map(([x,y])=>[y,x]):Q).map(({a,z,b,t})=>{
    const u=(a+z)/2,v=(b+t)/2,w=z-a,h=t-b;
    return make(f?v:u,f?u:v,Math.max(w,h),Math.min(w,h),(w<h)!==!!f?90:0);
   }));
   const good=choices.filter(L=>L.length<=3&&L.every(b=>b.p.d>=.37&&b.p.d<=1.06&&b.p.w>=.48&&b.p.w<=18));
   if(!good.length)continue;
   B.push(...good.sort((a,b)=>a.length-b.length)[0]);
   if(B.length===1&&B[0].p.w<1.24&&appliance.test(label)){
    const b=B[0];
    if(/helader|fridge|refrig|nevera|lavarrop|lavadora|washing|washer/i.test(label)){
     b.o=/lavarrop|lavadora|washing|washer/i.test(label)?'washer':'fridge';
     b.l=b.o==='washer'?'laundry':'kitchen';
    }else b.p.hob=0;
   }else if(B.length===1&&B[0].p.w<1.1&&!anchored(B[0])&&!/cocin|kitchen/i.test(label))continue;
   else if(!top.test(label)&&!B.some(anchored)){
    // Una barra larga con sillas en el área de trabajo. Evitar dormitorios y placares.
    const b=B[0];
    if(!cabinet.test(label)||B.length!==1||b.p.w<1.1||b.p.d<.5)continue;
    const seats=things.filter(q=>q.k==='chair'&&inUnit(b,q,.54)).length;
    if(!anchors.some(q=>near(b,q,2.7))||seats<2){loose.push(b);continue}
   }
  }else if(!loop&&walls.length&&(cabinet.test(label)||top.test(label))){
   // Un frente abierto sólo cierra contra líneas paralelas reales a profundidad de mesada.
   for(let i=1;i<P.length;i++){
    const [x,y]=P[i-1],[X,Y]=P[i],w=Math.hypot(X-x,Y-y);
    if(w<.9||w>18)continue;
    const c=(X-x)/w,s=(Y-y)/w;
    let z=Infinity;
    for(const [l,m,r,n] of walls){
     const v=dot(l-x,m-y,-s,c);
     if(Math.abs(v)<.44||Math.abs(v)>Math.min(.91,Math.abs(z))||Math.abs(dot(r-l,n-m,-s,c))>.015)continue;
     const u=dot(l-x,m-y,c,s),U=dot(r-x,n-y,c,s);
     if(Math.min(w,Math.max(u,U))-Math.max(0,Math.min(u,U))>w*.84)z=v;
    }
    if(!Number.isFinite(z))continue;
    const b={...make(0,0,w,Math.abs(z),0),x:(X+x-s*z)/2,y:(Y+y+c*z)/2,r:Math.atan2(s,c)*180/Math.PI+(z<0?180:0)};
    if(B.length){
     const prev=B.at(-1),[u,v]=local(prev,b),[C,S]=axis(prev.r*Math.PI/180);
     if(Math.abs(Math.abs(u)-prev.p.w/2-b.p.d/2)<.02&&Math.abs(Math.abs(v)-prev.p.d/2-w/2)<.02){
      const ext=Math.sign(u)*b.p.d/2;prev.p.w+=b.p.d;prev.x+=C*ext;prev.y+=S*ext;
     }
    }
    B.push(b);
   }
   if(!B.length||B.length>3||!B.some(anchored)&&!top.test(label))continue;
  }else continue;
  for(const b of B){
   if(b.o==='kitchen'&&bathOnly&&presentsBathroom(d)&&!anchored(b)&&!appliance.test(label))continue;
   if(b.o==='kitchen'&&!anchored(b)&&things.some(t=>/^(wc|bidet|shower|tub)$/.test(t.k)&&near(t,b,2))&&!anchors.some(t=>near(t,b,2)))continue;
   if(b.o==='kitchen'&&things.some(q=>q.k==='kitchen'&&Math.max(q.w,q.d)>b.p.w+.12&&inUnit({x:q.x,y:q.y,r:q.r,p:{w:q.w,d:q.d}},b)))continue;
   if(b.o==='kitchen'&&!Number.isFinite(b.p.hob)&&things.some(t=>/^(wc|bidet|basin|shower|tub)$/.test(t.k)&&inUnit(b,t,.35)))continue;
   if(!out.some(t=>near(b,t,.06)))out.push(b);
  }
 }
 // En el conjunto de la cocina cuentan también los módulos rectos sin bacha.
 // Exigir más de un indicio, profundidad de mueble y ausencia de un muro separador.
 const separate=(a,b)=>walls.some(([x,y,X,Y])=>{
  const dx=b.x-a.x,dy=b.y-a.y,u=X-x,v=Y-y,z=dx*v-dy*u;
  if(Math.abs(z)<.001)return false;
  const t=((x-a.x)*v-(y-a.y)*u)/z,s=((x-a.x)*dy-(y-a.y)*dx)/z;
  return t>.01&&t<.99&&s>=0&&s<=1;
 });
 for(const b of loose){
  if(b.p.d>.78||b.p.w>8||b.p.w<1.2||things.some(q=>/^(bed|wc|shower|bidet|basin|sofa|table|dining)$/.test(q.k)&&inUnit(b,q,.28)))continue;
  const adjacent=anchors.filter(q=>near(b,q,3.6)&&!separate(q,b));
  const signs=new Set(adjacent.map(q=>q.sub||q.k));
  if(signs.size<2||out.some(t=>inUnit(b,t)||inUnit(t,b)))continue;
  out.push(b);
 }
 return out;
}
export function fitKitchen(units,items){
 if(!units?.length)return items;
 const result=[...items],ready=[];
 for(const src of units){
  const b={...src,p:{...src.p},ids:[]};
  const hits=result.filter(t=>inUnit(b,t));
  if(hits.some(t=>/^(wc|bidet|basin|shower|tub|bed)$/.test(t.o)||b.o==='kitchen'&&/^(washer|fridge)$/.test(t.o)))continue;
  if(items.some(t=>t.o==='kitchen'&&t.p.w>b.p.w+.12&&inUnit({...t,p:{...t.p,d:t.p.d||.63}},b)))continue;
  const drop=[];
  for(const t of hits){
   if(t.o==='kitchen'){
    const sign=Math.cos((t.r-b.r)*Math.PI/180);
    for(const v of ['hob','sink'])if(Number.isFinite(t.p[v]))b.p[v]=local(b,t)[0]+t.p[v]*sign;
   }
   if(t.o===b.o||/^(kitchen|coffee|desk|armchair|wardrobe|island)$/.test(t.o))drop.push(t);
  }
  for(const t of drop){b.ids.push(...(t.ids||[]));result.splice(result.indexOf(t),1)}
  ready.push(b);
 }
 return [...result,...ready];
}
