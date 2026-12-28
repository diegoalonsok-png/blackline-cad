/* A single, uniform metric calibration. Estimates never upgrade to measured accuracy. */
(function(root){
'use strict';
const KINDS=['dimension','known','door-estimate','wc-estimate'],TOLERANCE=.05;
const measured=kind=>kind==='dimension'||kind==='known';
function reference(r){
 if(!r||!KINDS.includes(r.kind)||!Array.isArray(r.points)||r.points.length!==2)return null;
 const p=r.points.map(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)?q.slice():null);
 if(p.some(q=>!q))return null;
 const pixels=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),metres=Number(r.metres);
 if(!Number.isFinite(pixels)||pixels<2||!Number.isFinite(metres)||metres<=0||metres>100000)return null;
 return {kind:r.kind,points:p,pixels,metres,metresPerPixel:metres/pixels,estimated:!measured(r.kind)};
}
function resolve(primary,secondary=null,confirmedEstimate=false){
 const a=reference(primary),b=secondary===null?null:reference(secondary);
 if(!a)return {ok:false,error:'primary'};
 if(secondary!==null&&!b)return {ok:false,error:'secondary'};
 // A measured/printed dimension takes precedence over an assumed object width.
 // Never average scales or stretch axes independently to force agreement.
 const use=b&&a.estimated&&!b.estimated?b:a,k=use.metresPerPixel,other=b?(use===a?b:a):null;
 const discrepancy=other?Math.abs(other.metresPerPixel-k)/k:null,estimated=use.estimated;
 const out={k,estimated,reference:use===a?'primary':'secondary',primary:a,secondary:b,discrepancy,tolerance:TOLERANCE,confirmedEstimate:estimated&&confirmedEstimate===true,ok:false};
 if(discrepancy!==null&&discrepancy>TOLERANCE+1e-12)return {...out,error:'mismatch'};
 if(estimated&&!out.confirmedEstimate)return {...out,error:'confirm'};
 return {...out,ok:true};
}
root.BlacklinePlanCalibration={resolve,reference,measured,TOLERANCE};
if(typeof module!=='undefined')module.exports=root.BlacklinePlanCalibration;
})(globalThis);
