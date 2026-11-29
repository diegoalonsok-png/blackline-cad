/* Experimental concrete-related analytical benchmarks, NOT RC or geotechnical design.
 * SI: m, kN, kN/m², kN·m. Loads and dimensions are explicitly supplied.
 * No code factors, strength, reinforcement, punching or settlement checks.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklineConcrete=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function n(v,k){if(typeof v!=='number'||!Number.isFinite(v))throw new RangeError(k+' must be finite');return v;}
 function p(v,k){n(v,k);if(v<=0)throw new RangeError(k+' must be positive');return v;}
 function nn(v,k){n(v,k);if(v<0)throw new RangeError(k+' must be nonnegative');return v;}
 function checked(o){for(const v of Object.values(o))if(typeof v==='number'&&!Number.isFinite(v))throw new RangeError('Numerical overflow');return Object.freeze(o);}
 // Gross, uncracked rectangular section. Positive N = compression.
 // Positive Mx adds compression at +y; positive My at +x.
 function rectangularGrossSection({width,depth,N,Mx,My}){
  p(width,'width');p(depth,'depth');n(N,'N');n(Mx,'Mx');n(My,'My');
  const area=width*depth,Ix=width*depth**3/12,Iy=depth*width**3/12;
  if(!(area>0&&Ix>0&&Iy>0&&[area,Ix,Iy].every(Number.isFinite)))throw new RangeError('Section outside numerical range');
  const mean=N/area,sx=Mx*(depth/2)/Ix,sy=My*(width/2)/Iy;
  return checked({status:'gross-uncracked-elastic-only',area,Ix,Iy,meanCompressionKPa:mean,minCompressionKPa:mean-Math.abs(sx)-Math.abs(sy),maxCompressionKPa:mean+Math.abs(sx)+Math.abs(sy),warning:'Not reinforced concrete strength; no cracking, slenderness or interaction checks.'});
 }
 // Rigid rectangular footing, linear full-contact pressure distribution only.
 // Positive N is downward resultant INCLUDING all relevant service vertical loads.
 // Moments about centroid, positive Mx increases pressure at +y, My at +x.
 // No tension accepted. Reject partial contact rather than reporting fictitious tension.
 function footingFullContact({width,length,N,Mx,My}){
  p(width,'width');p(length,'length');p(N,'N');n(Mx,'Mx');n(My,'My');
  const area=width*length,ex=My/N,ey=Mx/N,kernUtilization=6*(Math.abs(ex)/width+Math.abs(ey)/length);
  if(![area,ex,ey,kernUtilization].every(Number.isFinite)||area<=0)throw new RangeError('Invalid footing geometry');
  if(kernUtilization>1)return checked({status:'unsupported-partial-contact',ex,ey,kernUtilization,warning:'Resultant outside biaxial kern. A no-tension contact solver is required; no pressure or sizing returned.'});
  const q=N/area,px=6*ex/width,py=6*ey/length;
  return checked({status:'full-contact-linear-only',area,ex,ey,kernUtilization,meanKPa:q,minKPa:q*(1-kernUtilization),maxKPa:q*(1+kernUtilization),cornerPP:q*(1+px+py),cornerPN:q*(1+px-py),cornerNP:q*(1-px+py),cornerNN:q*(1-px-py),warning:'Ideal rigid base and full contact only; no allowable bearing, settlement, overturning, sliding, punching or reinforcement checks.'});
 }
 // One-way strip, simply supported, constant gross EI and uniform area load.
 // Unit-width strip unless explicitly set. No two-way action or continuity.
 function simpleSlabStrip({span,stripWidth,areaLoad,E,thickness}){
  p(span,'span');p(stripWidth,'stripWidth');nn(areaLoad,'areaLoad');p(E,'E');p(thickness,'thickness');
  const w=areaLoad*stripWidth,I=stripWidth*thickness**3/12;
  if(!Number.isFinite(I)||I<=0)throw new RangeError('Invalid gross inertia');
  return checked({status:'one-way-uncracked-elastic-only',stripWidth,lineLoadKNPerM:w,grossInertiaM4:I,reactionKN:w*span/2,maxMomentKNm:w*span**2/8,midspanDeflectionM:5*w*span**4/(384*E*I),warning:'Uniform total load supplied by caller; not slab strength, serviceability or two-way design.'});
 }
 // Straight inclined waist slab, thickness measured normal to slope.
 // Only own weight of waist, not steps, landings, finishes or live load.
 function stairWaistWeight({horizontalRun,rise,width,waistThickness,unitWeight}){
  p(horizontalRun,'horizontalRun');nn(rise,'rise');p(width,'width');p(waistThickness,'waistThickness');p(unitWeight,'unitWeight');
  const inclinedLength=Math.hypot(horizontalRun,rise),volume=inclinedLength*width*waistThickness,weight=volume*unitWeight;
  return checked({status:'waist-self-weight-only',inclinedLength,volumeM3:volume,weightKN:weight,horizontalProjectedAreaLoadKPa:weight/(horizontalRun*width),warning:'Excludes steps, landings, finishes and imposed loads; not a stair analysis or design.'});
 }
 return Object.freeze({rectangularGrossSection,footingFullContact,simpleSlabStrip,stairWaistWeight});
});