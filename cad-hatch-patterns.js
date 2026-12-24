/* Non-destructive geometry pattern recipes, in drawing units. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BlacklineHatchPatterns=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const patterns=Object.freeze({
  single:'Líneas paralelas',cross:'Cruzado',horizontal:'Horizontal',vertical:'Vertical',
  diagonal:'Diagonal 45°',reverse:'Diagonal 135°',grid:'Cuadrícula',
  steel:'Acero · diagonal densa',concrete:'Hormigón · triple trazo',masonry:'Mampostería · ortogonal',
  ansi31:'ANSI31 · 45° simplificado',ansi32:'ANSI32 · cruzado simplificado',
  ansi33:'ANSI33 · doble 45° simplificado',ansi34:'ANSI34 · doble ortogonal simplificado',
  earth:'Tierra · trama esquemática',sand:'Arena · trama esquemática',
  ansi35:'ANSI35 · 45° con trazo fino',ansi36:'ANSI36 · 45° espaciado',ansi37:'ANSI37 · cruzado denso',ansi38:'ANSI38 · cruzado con horizontal',lib:'Biblioteca de sombreados',honey:'HONEY · panal 0/60/120°',net3:'NET3 · red triangular'
 });
 function passes(kind,spacing,angle){
  if(!Number.isFinite(spacing)||spacing<=0||!Number.isFinite(angle))return null;
  const one=(a,k=1)=>({angle:a,spacing:spacing*k});
  switch(kind){
   case 'single':case 'lib':return [one(angle)];
   case 'cross':return [one(angle),one(angle+90)];
   case 'horizontal':return [one(0)];
   case 'vertical':return [one(90)];
   case 'diagonal':return [one(45)];
   case 'reverse':return [one(135)];
   case 'grid':return [one(0),one(90)];
   case 'steel':return [one(45,.45)];
   case 'concrete':return [one(0,2),one(60,2),one(120,2)];
   case 'masonry':return [one(0),one(90,2)];
   case 'ansi31':return [one(45)];
   case 'ansi32':return [one(45),one(135)];
   case 'ansi33':return [one(45),one(45,.5)];
   case 'ansi34':return [one(0),one(90),one(45,3)];
   case 'earth':return [one(30,2),one(150,2)];
   case 'sand':return [one(0,4),one(90,4)];
   case 'ansi35':return [one(45),one(45,.33)];
   case 'ansi36':return [one(45,1.6)];
   case 'ansi37':return [one(45,.6),one(135,.6)];
   case 'ansi38':return [one(45),one(135),one(0,2)];
   case 'honey':return [one(0,1.5),one(60,1.5),one(120,1.5)];
   case 'net3':return [one(0),one(60),one(120)];
   default:return null;
  }
 }
 // Real line families of a hatch (from a drawing file or the hatch library) at its current scale and angle, or null.
 const D=Math.PI/180,turn=(x,y,t)=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)];
 function families(e){
  const p=e&&e.dxfPattern;if(!p||p.style!==e.hatchStyle||!Array.isArray(p.lines)||!p.lines.length)return null;
  const k=Number(p.spacing)>0&&Number(e.hatchSpacing)>0?e.hatchSpacing/p.spacing:1,g=(Number(e.hatchAngle)||0)-(Number(p.angle)||0),t=g*D;
  return p.lines.map(l=>{const [bx,by]=turn(l.bx*k,l.by*k,t),[ox,oy]=turn(l.ox*k,l.oy*k,t);return {a:(((l.a+g)%360)+360)%360,bx,by,ox,oy,d:l.d.map(v=>v*k)}});
 }
 // Dashes of those families inside the contour (islands excluded). window: only the part in view. Returns [x1,y1,x2,y2] or null over the limit.
 function segments(e,limit=60000,window=null){
  const fam=families(e);if(!fam)return undefined;const loops=[e.pts,...(Array.isArray(e.holes)?e.holes:[])].filter(l=>l&&l.length>2),out=[];if(!loops.length)return [];let work=0;
  for(const f of fam){const r=f.a*D,c=Math.cos(r),s=Math.sin(r),dv=-f.ox*s+f.oy*c,du=f.ox*c+f.oy*s;if(!(Math.abs(dv)>1e-9))continue;
   const bu=f.bx*c+f.by*s,bv=-f.bx*s+f.by*c,R=loops.map(l=>l.map(p=>[p.x*c+p.y*s,-p.x*s+p.y*c]));let lo=Infinity,hi=-Infinity,ua=-Infinity,ub=Infinity;
   for(const p of R[0]){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}
   if(window){const Q=[[window.minX,window.minY],[window.maxX,window.minY],[window.maxX,window.maxY],[window.minX,window.maxY]].map(([x,y])=>[x*c+y*s,-x*s+y*c]);lo=Math.max(lo,Math.min(...Q.map(q=>q[1])));hi=Math.min(hi,Math.max(...Q.map(q=>q[1])));ua=Math.min(...Q.map(q=>q[0]));ub=Math.max(...Q.map(q=>q[0]))}
   let n0=Math.ceil((lo-bv)/dv),n1=Math.floor((hi-bv)/dv);if(dv<0){n0=Math.ceil((hi-bv)/dv);n1=Math.floor((lo-bv)/dv)}if(!Number.isFinite(n0)||!Number.isFinite(n1)||n1-n0>limit)return null;
   const E=[];for(const l of R)for(let i=0;i<l.length;i++){const p=l[i],q=l[(i+1)%l.length];if(p[1]!==q[1])E.push(p[1]<q[1]?[p,q]:[q,p])}
   const period=f.d.reduce((a,x)=>a+Math.abs(x),0),dot=period*.004;
   for(let n=n0;n<=n1;n++){const v=bv+n*dv,xs=[];if((work+=E.length)>2e7)return null;for(const [p,q] of E)if(p[1]<=v&&q[1]>v)xs.push(p[0]+(v-p[1])*(q[0]-p[0])/(q[1]-p[1]));xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2){const A=Math.max(xs[i],ua),B=Math.min(xs[i+1],ub);if(B-A<=1e-9)continue;const add=(a,b)=>{if(b-a>1e-10)out.push([a*c-v*s,a*s+v*c,b*c-v*s,b*s+v*c])};
     if(!(period>1e-9))add(A,B);else{if((B-A)/period>limit)return null;let u=bu+n*du;u+=Math.floor((A-u)/period)*period;while(u<B)for(const d of f.d){const w=Math.abs(d);if(d>=0)add(Math.max(u,A),Math.min(u+(w||dot),B));u+=w}}
     if(out.length>limit)return null}}}
  return out;
 }
 // Mean distance between lines: below about one pixel a pattern is drawn as an even tone.
 function pitch(e){const fam=families(e);if(!fam)return 0;let q=0;for(const f of fam){const r=f.a*D,dv=Math.abs(-f.ox*Math.sin(r)+f.oy*Math.cos(r)),P=f.d.reduce((a,x)=>a+Math.abs(x),0),on=P?f.d.reduce((a,x)=>a+Math.max(0,x),0)/P:1;if(dv>1e-9)q+=on/dv}return q>0?1/q:0}
 return Object.freeze({patterns,passes,families,segments,pitch});
});
