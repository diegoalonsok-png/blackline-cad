/* Blackline Structural Engineering — experimental elastic beam analysis.
 * SI input: m, kN, kN/m, kN/m², m⁴. Downward loads positive.
 * Euler–Bernoulli, constant EI, simply supported, small deflections.
 * No design/code compliance, material strength, or construction approval.
 * Derived from equilibrium and EI*v'' = -M (downward v positive).
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklineStructural=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function finite(v,label,positive=false){if(typeof v!=='number'||!Number.isFinite(v)||(positive?v<=0:v<0))throw new RangeError(label+' invalid');return v;}
 function solveBeam(input){
  if(!input||typeof input!=='object'||input.support!=='simple')throw new Error('Only explicit simply supported beams are implemented');
  const L=finite(input.length,'length',true),E=finite(input.E,'E',true),I=finite(input.I,'I',true),EI=E*I;
  if(!Number.isFinite(EI)||EI<=0)throw new RangeError('EI invalid');
  const w=finite(input.uniformLoad,'uniform load');
  if(!Array.isArray(input.pointLoads))throw new Error('Explicit pointLoads array required');
  const ps=input.pointLoads.map(p=>{const x=finite(p.x,'point position'),P=finite(p.P,'point load');if(x<=0||x>=L)throw new RangeError('Point loads must be inside span');return{x,P};}).sort((a,b)=>a.x-b.x);
  const total=w*L+ps.reduce((s,p)=>s+p.P,0), RB=(w*L*L/2+ps.reduce((s,p)=>s+p.P*p.x,0))/L,RA=total-RB;
  const C=(RA*L**3/6-w*L**4/24-ps.reduce((s,p)=>s+p.P*(L-p.x)**3/6,0))/L;
  function at(x,side='right'){
   finite(x,'station');if(x>L)throw new RangeError('Station outside span');if(side!=='left'&&side!=='right')throw new Error('Invalid shear side');
   let V=RA-w*x,M=RA*x-w*x*x/2,d=C*x-RA*x**3/6+w*x**4/24;
   for(const p of ps){let a=Math.max(0,x-p.x);if(x>p.x||(x===p.x&&side==='right'))V-=p.P;M-=p.P*a;d+=p.P*a**3/6;}
   return{x,shear:V,moment:M,deflection:d/EI};
  }
  const stations=[...new Set([0,...ps.map(p=>p.x),L])];const critical=stations.slice();
  if(w>0)for(let i=0;i<stations.length-1;i++){const a=stations[i],z=stations[i+1],x=a+at(a).shear/w;if(x>a&&x<z)critical.push(x);}
  const maxMoment=critical.map(x=>at(x)).reduce((a,b)=>b.moment>a.moment?b:a);
  const samples=Array.from({length:101},(_,i)=>at(L*(i/100))); 
  if(![RA,RB,total,maxMoment.moment,...samples.flatMap(p=>[p.shear,p.moment,p.deflection])].every(Number.isFinite))throw new RangeError('Calculation overflow');
  return {status:'experimental-elastic-analysis',units:{length:'m',force:'kN',moment:'kN·m',deflection:'m'},reactions:{left:RA,right:RB},totalLoad:total,maxMoment,samples,at,assumptions:['Simply supported','Linear elastic','Constant EI','Small deflections','Uniform full-span and interior downward point loads only','No automatic self-weight or load factors','No design-code checks']};
 }
 return Object.freeze({solveBeam});
});