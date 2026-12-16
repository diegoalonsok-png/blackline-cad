'use strict';
// Original, configurable training targets in metres, not quoted Neufert values or statutory minima.
// Reference for further review: Ernst Neufert (ed.), Architects' Data, 6th English ed. (Wiley, 2023).
// https://www.wiley.com/en-us/-p-9781119873945
const TARGETS=Object.freeze({
 bedroom:{width:2.7,area:9,roles:[['bed','singlebed','doublebed','kingbed','bunk'],['wardrobe']]},
 bathroom:{width:1.2,area:2.4,roles:[['toilet','toiletCompact'],['basin','basin45'],['shower','shower75','bathtub','bathtub150']]},
 kitchen:{width:1.8,area:4,roles:[['sink'],['range'],['fridge']]},
 living:{width:3,area:12,roles:[['sofa']]},
 circulation:{width:1.0}, dining:{width:2.5,area:7,roles:[['table4','table6','table8']]},
 garage:{width:2.5,area:12.5}, laundry:{width:1.2,area:2.4,roles:[['washer']]}
});
const EPS=1e-7;
const rect=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>0&&b[3]>0;
const inside=(b,r)=>b[0]>=r[0]-EPS&&b[1]>=r[1]-EPS&&b[0]+b[2]<=r[0]+r[2]+EPS&&b[1]+b[3]<=r[1]+r[3]+EPS;
function evaluate(plan){
 if(plan?.units!=='m'||!Array.isArray(plan.rooms)||!Array.isArray(plan.blocks)||!Array.isArray(plan.walls)||!Array.isArray(plan.openings))throw Error('Expected explicit metric architectural plan');
 const findings=[];let checks=0;
 const test=(ok,code,id,actual,target)=>{checks++;if(!ok)findings.push({code,id,actual,target});};
 for(const r of plan.rooms){
  if(!rect(r.clearBounds))continue;
  const t=TARGETS[r.kind];if(!t)continue;
  const b=r.clearBounds,w=Math.min(b[2],b[3]),area=b[2]*b[3];
  test(w+EPS>=t.width,'practice-room-width',r.id,w,t.width);
  if(t.area)test(area+EPS>=t.area,'practice-room-area',r.id,area,t.area);
  const roles=new Set(plan.blocks.filter(x=>rect(x.envelope)&&inside(x.envelope,b)).map(x=>x.role));
  for(const group of t.roles||[])test(group.some(k=>roles.has(k)),'practice-room-equipment',r.id,[...roles],group);
 }
 const walls=new Map(plan.walls.map(w=>[w.id,w])),byHost=new Map();
 for(const o of plan.openings){
  const w=walls.get(o.host);
  const valid=w&&Array.isArray(w.a)&&Array.isArray(w.b)&&[...w.a,...w.b,o.offset,o.width].every(Number.isFinite)&&o.width>0;
  const L=valid?Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]):0;
  const fits=valid&&o.offset-o.width/2>=-EPS&&o.offset+o.width/2<=L+EPS;
  test(fits,'practice-opening-host-bounds',o.host,valid?{offset:o.offset,width:o.width,length:L}:null,'inside wall');
  if(o.kind==='swing-door'||o.kind==='double-door'||o.kind==='sliding-door'||o.kind==='pocket-door')test(Number.isFinite(o.width)&&o.width+EPS>=.7,'practice-door-width',o.host,o.width,.7);
  if(fits){if(!byHost.has(o.host))byHost.set(o.host,[]);byHost.get(o.host).push([o.offset-o.width/2,o.offset+o.width/2]);}
 }
 for(const [id,ranges] of byHost){ranges.sort((a,b)=>a[0]-b[0]);let end=-Infinity;for(const [lo,hi] of ranges){test(lo>=end-EPS,'practice-opening-overlap',id,lo,end);end=Math.max(end,hi);}}
 return {checks,passed:checks-findings.length,ratio:checks?(checks-findings.length)/checks:null,findings,profile:'blackline-original-residential-practice-v1'};
}
module.exports={evaluate,TARGETS};
