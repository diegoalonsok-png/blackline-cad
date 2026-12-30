/* Instance-only opening pose. No changes to aperture, family dimensions or host.
 * Fractions 0..1 correspond to the supported family's travel; not a clearance or hardware simulation. */
const familyOp=s=>/^bl-carp3-(.*?)-(?:white|black|oak|bronze|teak|walnut)-/.exec(String(s||''))?.[1]||null;
export function openingMotion(o){
 const door=!!o?.door||o?.o==='door',st=o?.st||o?.p?.st||(door?'plain':'panes'),op=familyOp(st)||st,bim=!!familyOp(st);
 if(door){
  if(/^(plain|panel|glazed|half|double|swing|vaiven|double-vaiven)$/.test(op))return {kind:'swing',max:90,unit:'deg'};
  if(op==='pivot')return {kind:'pivot',max:90,unit:'deg'};
  if(op==='sliding'&&!bim||/^(double|four)-sliding$/.test(op))return {kind:'slide',max:100,unit:'percent'};
  return null; // pockets, single track beside wall, folding and sectional need verified geometry
 }
 if(/sliding/.test(op))return {kind:'slide',max:100,unit:'percent'};
 if(op==='sash')return {kind:'sash',max:100,unit:'percent'};
 if(/awning/.test(op))return {kind:'awning',max:45,unit:'deg'};
 if(op==='hopper')return {kind:'hopper',max:45,unit:'deg'};
 if(op==='pivot-h')return {kind:'pivotH',max:45,unit:'deg'};
 if(op==='pivot')return {kind:'pivot',max:90,unit:'deg'};
 if(/casement|tilt-turn/.test(op)||['shutters','transom'].includes(op))return {kind:'swing',max:90,unit:'deg'};
 return null;
}
export function openFraction(o){return openingMotion(o)&&Number.isFinite(o?.openFraction)?Math.min(1,Math.max(0,o.openFraction)):0}
export function sashPose(o,mode,u,z,w,h,f=0,i=0,n=1,side=1,pitch=w){
 const q=openFraction(o),motion=openingMotion(o);if(!q||!motion||mode==='fixed')return null;
 const sign=o.swing==='out'?-1:1,deg=motion.max*q;
 if(motion.kind==='slide')return i%2===1?{du:-pitch*q,dz:0}:null;
 if(motion.kind==='sash')return i===0?{du:0,dz:Math.max(0,pitch)*q}:null;
 if(motion.kind==='awning'||motion.kind==='hopper'||motion.kind==='pivotH')return {axis:'u',u,z:motion.kind==='awning'?z+h:motion.kind==='hopper'?z:z+h/2,v:f,deg:deg*sign};
 if(motion.kind==='pivot')return {axis:'z',u,z,v:f,deg:deg*sign};
 const s=side<0?-1:1;return {axis:'z',u:u-s*w/2,z,v:f,deg:deg*s*sign}
}
export function poseLocal(pose,[u,v,z]){if(!pose)return [u,v,z];if(!pose.axis)return [u+(pose.du||0),v,z+(pose.dz||0)];
 const a=pose.deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=u-pose.u,y=v-pose.v,t=z-pose.z;
 return pose.axis==='u'?[u,pose.v+y*c-t*s,pose.z+t*c+y*s]:[pose.u+x*c-y*s,pose.v+x*s+y*c,z]
}
