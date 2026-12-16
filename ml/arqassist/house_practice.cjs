'use strict';
const A=require('../../architecture/blackline-engine.js'),P=require('../../architecture/plan-auditor.js');
const fs=require('node:fs'),D=require('./dimensional_practice.cjs');
const rows=[], failures=[];
for(const beds of [1,2,3,4,5,6])for(const baths of [1,2,3,4])for(const area of [60,90,120,150,180,240,300]){
 const prompt='casa de '+area+' m2 '+beds+' dormitorios '+baths+' baños cocina living';
 try{
  const p=A.run(prompt), entry=p.rooms.find(r=>r.kind==='circulation');
  const audit=P.audit(p,{counts:{bedroom:beds,bathroom:baths,kitchen:1,living:1},...(entry?{entryRoom:entry.id}:{})});
  const rooms=p.rooms, net=audit.metrics.netArea, corridor=audit.metrics.circulationArea;
  const ratios=rooms.filter(r=>r.kind!=='circulation').map(r=>Math.min(...r.clearBounds.slice(2))/Math.max(...r.clearBounds.slice(2)));
  const bedrooms=rooms.filter(r=>r.kind==='bedroom');
  const minBedroom=Math.min(...bedrooms.map(r=>r.clearBounds[2]*r.clearBounds[3]));
  const fit=p.areaFit?.relativeError;
  const hard=audit.issues.filter(i=>i.severity==='error'||['unverified-access','unverified-connection','block-overlap'].includes(i.code));
  const eligible=hard.length===0&&!!entry&&Number.isFinite(fit)&&Math.abs(fit)<=.05;
  // Heuristic practice score, not a code-compliance or architectural certification.
  const geometryScore=eligible?100*(.35*Math.max(0,1-Math.abs(fit)/.05)+.25*Math.min(1,net/area/.8)+.20*Math.max(0,1-Math.max(0,corridor/net-.12)/.25)+.10*ratios.reduce((a,b)=>a+b,0)/ratios.length+.10*Math.min(1,minBedroom/12)):null;
  const dimensions=D.evaluate(p);
  const score=eligible&&dimensions.ratio!==null?.85*geometryScore+15*dimensions.ratio:geometryScore;
  const reasons=[...new Set(hard.map(i=>i.code))];
  if(!entry)reasons.push('missing-circulation-entry');
  if(!Number.isFinite(fit))reasons.push('missing-area-fit');
  else if(Math.abs(fit)>.05)reasons.push('area-outside-tolerance');
  rows.push({prompt,beds,baths,area,eligible,score,geometryScore,dimensionalPractice:dimensions,net,corridor,fit,minBedroom,issues:audit.issues.map(i=>i.code),reasons,details:audit.issues.map(i=>({code:i.code,ids:i.ids,severity:i.severity}))});
 }catch(e){failures.push({prompt,beds,baths,area,error:String(e.message||e)})}
}
const eligible=rows.filter(r=>r.eligible);
const rejected=rows.filter(r=>!r.eligible);const reasonCounts={};for(const r of rejected)for(const code of r.reasons)reasonCounts[code]=(reasonCounts[code]||0)+1;
const dimensionalSummary=rows.reduce((a,r)=>{a.checks+=r.dimensionalPractice.checks;a.passed+=r.dimensionalPractice.passed;for(const f of r.dimensionalPractice.findings)a.findings[f.code]=(a.findings[f.code]||0)+1;return a;},{checks:0,passed:0,findings:{}});
const report={dimensionalSummary,reasonCounts,rejected,attempted:168,generated:rows.length,eligible:eligible.length,rows,failures,limitations:['Synthetic residential briefs, not independent designs.','Score combines the existing geometry heuristic (85%) with dimensional and equipment practice checks (15%); thresholds are original configurable targets, not Neufert quotations or building-code minima.','No proof of daylight, ventilation, privacy, egress, wall topology or regulations.']};
if(rows.length+failures.length!==168||!eligible.length)throw Error('Practice suite incomplete');
fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
console.log(JSON.stringify({attempted:168,generated:rows.length,eligible:eligible.length,reasonCounts,dimensionalSummary}));
for(const r of rejected)console.log('HOUSE_GAP '+JSON.stringify({prompt:r.prompt,fit:r.fit,reasons:r.reasons,details:r.details}));
for(const r of failures)console.log('HOUSE_FAILURE '+JSON.stringify(r));
