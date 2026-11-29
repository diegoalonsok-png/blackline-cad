/* Blackline Structural: experimental bar geometry, not reinforcement design.
 * Input mm, degrees, density kg/m³. Straight lengths are tangent-to-tangent,
 * never outside/inside dimension callouts. Bend radius is explicitly INNER.
 * No hook, anchorage, lap, springback, tolerance or code compliance inference.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklineRebar=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function num(v,name,min=0){if(typeof v!=='number'||!Number.isFinite(v)||v<=min)throw new RangeError(name+' must be finite and > '+min);return v;}
 function geometry(input){
  if(!input||typeof input!=='object')throw new TypeError('Bar input required');
  const d=num(input.diameter,'diameter'),density=num(input.density,'density'),quantity=input.quantity;
  if(!Number.isSafeInteger(quantity)||quantity<1)throw new RangeError('quantity must be a positive integer');
  if(!Array.isArray(input.straights)||!Array.isArray(input.bends)||!input.straights.length||input.straights.length!==input.bends.length+1||input.bends.length>100)throw new Error('Expected N straights and N-1 bends (maximum 100)');
  let x=0,y=0,h=0,length=0;const path=[];
  for(let i=0;i<input.straights.length;i++){
   const s=num(input.straights[i],'straight '+(i+1));const end={x:x+s*Math.cos(h),y:y+s*Math.sin(h)};
   path.push({type:'line',start:{x,y},end,length:s});x=end.x;y=end.y;length+=s;
   if(i===input.bends.length)break;
   const bend=input.bends[i],degrees=bend.angle;
   if(typeof degrees!=='number'||!Number.isFinite(degrees)||degrees===0||Math.abs(degrees)>180)throw new RangeError('Signed bend angle must be nonzero and within ±180°');
   const radius=num(bend.innerRadius,'inner radius')+d/2,angle=degrees*Math.PI/180,sign=Math.sign(angle);
   const cx=x-sign*radius*Math.sin(h),cy=y+sign*radius*Math.cos(h),startAngle=h-sign*Math.PI/2;
   const endAngle=startAngle+angle,arcLength=radius*Math.abs(angle);
   const next={x:cx+radius*Math.cos(endAngle),y:cy+radius*Math.sin(endAngle)};
   path.push({type:'arc',start:{x,y},end:next,center:{x:cx,y:cy},radius,startAngle,endAngle,angle,length:arcLength});x=next.x;y=next.y;h+=angle;length+=arcLength;
  }
  const nominalMassPerBar=Math.PI*(d/1000)**2/4*(length/1000)*density,totalMass=nominalMassPerBar*quantity,totalLength=length*quantity;
  if(![length,totalLength,nominalMassPerBar,totalMass,...path.flatMap(p=>[p.start.x,p.start.y,p.end.x,p.end.y])].every(Number.isFinite))throw new RangeError('Geometry overflow');
  return {status:'experimental-geometric-only',diameter:d,quantity,density,centerlineLengthMm:length,totalCenterlineLengthMm:totalLength,nominalMassPerBarKg:nominalMassPerBar,nominalTotalMassKg:totalMass,path,warning:'Not a fabrication cut length or code check; no tolerances, anchorage, laps, springback or collision checks.'};
 }
 return Object.freeze({geometry});
});