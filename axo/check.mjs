/* Blackline Axo · revisor de plantas levantadas (24 dic 2026). Compara el 3D con el dibujo por cálculo, no por opinión:
   corrige sólo lo que no admite duda y lo demás lo señala con su lugar. No reemplaza la revisión de un profesional. */
const rad=r=>r*Math.PI/180;
const local=(w,x,y)=>{const a=rad(w.r),c=Math.cos(a),s=Math.sin(a),dx=x-w.x,dy=y-w.y;return [dx*c+dy*s,-dx*s+dy*c]},world=(w,u,v)=>{const a=rad(w.r),c=Math.cos(a),s=Math.sin(a);return [w.x+u*c-v*s,w.y+u*s+v*c]};
const par=(a,b)=>Math.abs(Math.sin(rad(a-b)))<.06;
export function review(p,R){
 const fixed=[],issues=[],host=o=>R.walls.find(w=>{if(!par(w.r,o.r))return false;const [u,v]=local(w,o.x,o.y);return Math.abs(v)<w.t/2+.12&&Math.abs(u)<w.w/2+.05});
 // Dos vanos encimados: queda la puerta, o el más ancho.
 const keep=[];for(const o of [...R.openings].sort((a,b)=>(b.o==='door')-(a.o==='door')||b.w-a.w)){if(keep.some(k=>par(k.r,o.r)&&Math.hypot(k.x-o.x,k.y-o.y)<(k.w+o.w)/2-.08&&host(k)===host(o))){fixed.push({k:'twice',x:o.x,y:o.y});continue}keep.push(o)}
 // Un vano no puede salirse de su muro.
 for(const o of keep){const w=host(o);if(!w){issues.push({k:'loose',x:o.x,y:o.y});continue}const [u]=local(w,o.x,o.y),m=w.w/2-.02;if(Math.abs(u)+o.w/2>m+.02){const wide=Math.min(o.w,m*2),at=Math.max(-m+wide/2,Math.min(m-wide/2,u)),q=world(w,at,0);if(wide<.4){issues.push({k:'loose',x:o.x,y:o.y});continue}o.x=q[0];o.y=q[1];o.w=wide;fixed.push({k:'moved',x:o.x,y:o.y})}}
 R.openings=keep;
 // Muebles metidos en un muro: se apoyan contra su cara.
 for(const t of R.things||[]){if(/tree|car|person/.test(t.o))continue;for(const w of R.walls){const [u,v]=local(w,t.x,t.y);if(Math.abs(u)<w.w/2&&Math.abs(v)<w.t/2){const q=world(w,u,(v<0?-1:1)*(w.t/2+.3));t.x=q[0];t.y=q[1];fixed.push({k:'inside',x:t.x,y:t.y});break}}}
 // Puertas dibujadas (arco de giro junto a un muro) que no llegaron al 3D.
 for(const [x,y,r] of p.arcs||[]){if(r<.55||r>1.2)continue;const w=R.walls.find(w=>{const [u,v]=local(w,x,y);return Math.abs(v)<w.t/2+.1&&Math.abs(u)<w.w/2+.1});if(!w||keep.some(o=>Math.hypot(o.x-x,o.y-y)<(host(o)===w?r+.35+(o.w>1.3?o.w/2:0):Math.min(r,.7)+.1)))continue;if(!issues.some(i=>i.k==='door'&&Math.hypot(i.x-x,i.y-y)<.6))issues.push({k:'door',x,y})}
 // Locales cerrados sin puerta: se inunda la planta desde afuera y se mira por dónde se entra a cada recinto.
 const xs=R.walls.flatMap(w=>[world(w,-w.w/2,0),world(w,w.w/2,0)]);if(R.walls.length>=4&&R.walls.length<400){
  const x0=Math.min(...xs.map(q=>q[0]))-1,y0=Math.min(...xs.map(q=>q[1]))-1,W=Math.max(...xs.map(q=>q[0]))+1-x0,H=Math.max(...xs.map(q=>q[1]))+1-y0,s=Math.max(.07,Math.max(W,H)/420),nx=Math.ceil(W/s),ny=Math.ceil(H/s),G=new Int32Array(nx*ny),cell=(x,y)=>{const i=Math.floor((x-x0)/s),j=Math.floor((y-y0)/s);return i<0||j<0||i>=nx||j>=ny?-1:j*nx+i};
  for(const w of [...R.walls,...(R.glass||[]).map(g=>({...g,t:Math.max(.12,g.t||0)}))]){const n=Math.ceil((w.w+.16)/s*1.6),m=Math.ceil(w.t/s*1.6);for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const q=world(w,-w.w/2-.08+(w.w+.16)*i/n,-w.t/2+w.t*j/m),c=cell(...q);if(c>=0)G[c]=-1}}
  const rooms=[null];let id=0;for(let c0=0;c0<G.length;c0++){if(G[c0])continue;id++;const Q=[c0];G[c0]=id;let n=0,sx=0,sy=0,edge=false;while(Q.length){const c=Q.pop(),i=c%nx,j=(c-i)/nx;n++;sx+=i;sy+=j;if(!i||!j||i===nx-1||j===ny-1)edge=true;if(i&&!G[c-1]){G[c-1]=id;Q.push(c-1)}if(i<nx-1&&!G[c+1]){G[c+1]=id;Q.push(c+1)}if(j&&!G[c-nx]){G[c-nx]=id;Q.push(c-nx)}if(j<ny-1&&!G[c+nx]){G[c+nx]=id;Q.push(c+nx)}}rooms.push({id,area:n*s*s,x:x0+(sx/n+.5)*s,y:y0+(sy/n+.5)*s,edge,way:false})}
  for(const o of keep){if(o.o==='window'&&o.w<1.5)continue;const w=host(o);if(!w)continue;const [u]=local(w,o.x,o.y);const by=[];for(const side of [-1,1])for(const du of [-.25,0,.25]){const c=cell(...world(w,u+du*o.w,side*(w.t/2+s*1.5)));if(c>=0&&G[c]>0)by.push(rooms[G[c]])}if(o.o==='door'||by.some(q=>q.edge))for(const q of by)q.way=true}
  // Un vano que el plano deja en duda ya se pregunta en pantalla.
  for(const d of R.doubts||[])for(const [dx,dy] of [[.3,0],[-.3,0],[0,.3],[0,-.3]]){const c=cell(d.x+dx,d.y+dy);if(c>=0&&G[c]>0)rooms[G[c]].way=true}
  R.rooms=rooms.filter(q=>q&&!q.edge&&q.area>=1).length;for(const q of rooms)if(q&&!q.edge&&!q.way&&q.area>=1.4&&q.area<300)issues.push({k:'room',x:q.x,y:q.y,v:q.area});
 }
 R.review={fixed,issues:issues.slice(0,12),rooms:R.rooms||0};return R;
}
/** Lee la planta de dos maneras, con y sin los tramos cortos, y se queda con la que deja menos cosas por resolver. */
export function best(p,raise,o={}){if(o.stacked&&p.levels){const S=o.stacked(p,q=>best(q,raise));if(S?.walls.length)return S}const A=review(p,raise(p)),bad=R=>R.review.issues.length+R.review.fixed.length*.25;if(!bad(A)||!A.walls.length)return A;const B=review(p,raise(p,{coarse:true}));return bad(B)<bad(A)?B:A}
/** Lo que encontró, en una frase. t(inglés, español). */
export function report(R,t){
 const v=R.review;if(!v)return '';const n=k=>v.issues.filter(i=>i.k===k).length,say=(k,a,b,c,d)=>{const m=n(k);return m?[m+' '+(m===1?t(a,c):t(b,d))]:[]},todo=[...say('room','room without a door','rooms without a door','local sin puerta','locales sin puerta'),...say('door','door drawn but not placed','doors drawn but not placed','puerta dibujada sin colocar','puertas dibujadas sin colocar'),...say('window','window to check against the plan','windows to check against the plan','ventana para cotejar con la planta','ventanas para cotejar con la planta'),...say('windowConflict','window overlapping another opening','windows overlapping other openings','ventana superpuesta con otra abertura','ventanas superpuestas con otras aberturas'),...say('loose','opening outside a wall','openings outside a wall','vano fuera de un muro','vanos fuera de un muro')];
 return (v.fixed.length?t('Checked: ','Revisión: ')+v.fixed.length+t(' corrected. ',v.fixed.length===1?' corrección. ':' correcciones. '):'')+(todo.length?t('To look at: ','Para mirar: ')+todo.join(', ')+'.':R.verify?.left||v.postCount?'':v.fixed.length?t('Nothing pending.','Nada pendiente.'):t('Automatic check: nothing pending.','Revisión automática: nada pendiente.'));
}
/** Rótulo de cada marca sobre el modelo. */
export const label=(i,t)=>i.k==='window'?t('Check the window against the 2D plan','Revisá la ventana con la planta 2D'):i.k==='windowConflict'?t('The window overlaps another opening','La ventana se superpone con otra abertura'):i.k==='room'?t('Room without a door','Local sin puerta')+' · '+i.v.toFixed(1)+' m²':i.k==='door'?t('A door is drawn here','Acá hay una puerta dibujada'):t('Opening outside a wall','Vano fuera de un muro');
