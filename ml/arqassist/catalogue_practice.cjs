'use strict';
// Reproducible practice variants from original Blackline native CAD catalogues.
// Never overwrite catalogue records or use unverified third-party image submissions.
const SOURCES=['plan-075','plan-078','plan-086','plan-092','T-2D-075a','T-3D-150a','T-2D-L-075a','T-3D-H-150a'];
const sourcePath=id=>'assets/'+(id.startsWith('plan-')?'arq-catalogue':'arq-tipologias')+'/v1/'+id+'.json';
const EPS=1e-6,copy=p=>JSON.parse(JSON.stringify(p));
const round=v=>Math.round(v*1e6)/1e6;
function candidates(plan,id,attempt=0){
 if(!Number.isInteger(attempt)||attempt<0||attempt>8)throw Error('Invalid practice attempt');
 if(!SOURCES.includes(id)||plan.schema!=='blackline.architecture.v1'||plan.units!=='m'||!Array.isArray(plan.walls)||!Array.isArray(plan.openings)||!Array.isArray(plan.rooms)||!Array.isArray(plan.blocks))throw Error('Unsupported reference '+id);
 const walls=new Map(plan.walls.map(w=>[w.id,w]));
 const length=w=>Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);
 const valid=(o,i)=>{
  const w=walls.get(o.host);if(!w||!Number.isFinite(o.offset)||!Number.isFinite(o.width)||o.width<=0)return false;
  const lo=o.offset-o.width/2,hi=o.offset+o.width/2;
  if(lo<.05-EPS||hi>length(w)-.05+EPS)return false;
  return plan.openings.every((q,j)=>i===j||q.host!==o.host||(Number.isFinite(q.offset)&&Number.isFinite(q.width)&&(hi+.05<=q.offset-q.width/2+EPS||lo-.05>=q.offset+q.width/2-EPS)));
 };
 const out=[];
 // Recovery changes the search strategy, never the clearance or scale rules.
 const recovery=attempt>=5,delta=recovery?.05:.1;
 const clearance=(o,i)=>{const w=walls.get(o.host),lo=o.offset-o.width/2,hi=o.offset+o.width/2;return Math.min(lo,length(w)-hi,...plan.openings.flatMap((q,j)=>j===i||q.host!==o.host?[]:[Math.max(q.offset-q.width/2-hi,lo-q.offset-q.width/2)]));};
 for(const [tag,changes] of [['window-width',[{width:delta},{width:-delta}]],['window-position',[{offset:delta},{offset:-delta}]]]){
  const alternatives=[];
  for(let i=0;i<plan.openings.length;i++){
   const o=plan.openings[i];if(o.kind!=='framed-window'||!valid(o,i))continue;
   for(const change of changes){
    const q={...o};for(const [k,v] of Object.entries(change))q[k]=round(q[k]+v);
    if(q.width<.5||!valid(q,i))continue;
    const p=copy(plan);p.openings[i]=q;
    const variantId=id+'--practice-'+tag;
    if('code' in p)p.code=variantId;
    if('name' in p)p.name=String(p.name)+' · práctica '+tag;
    p.practice={id:variantId,sourceId:id,sourcePath:sourcePath(id),status:'experimental-not-for-publication',change:{openingIndex:i,host:o.host,field:Object.keys(change)[0],before:o[Object.keys(change)[0]],after:q[Object.keys(change)[0]]},limitations:['Checks opening host boundaries and adjacent openings on the same wall only.','Does not verify rendered cuts, light, ventilation, structure or code compliance.']};
    if(recovery)p.practice.strategy='recovery-clearance-first-5cm';
    alternatives.push({plan:p,clearance:clearance(q,i),index:i});
   }
  }
  if(recovery)alternatives.sort((a,b)=>b.clearance-a.clearance||a.index-b.index);
  const choice=alternatives[recovery?attempt-5:attempt];
  if(choice)out.push(choice.plan);
 }
 return out;
}
function batch(read,attempt=0){
 const plans=[],skipped=[];
 for(const id of SOURCES){try{const src=read(sourcePath(id));const result=candidates(src,id,attempt);plans.push(...result);if(result.length<2)skipped.push({id,generated:result.length});}catch(e){skipped.push({id,error:String(e.message||e)});}}
 return {schema:'blackline-catalogue-practice-v1',sourceCount:SOURCES.length,generated:plans.length,skipped,plans};
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),out=process.argv[2];
 if(!out)throw Error('Specify dedicated output directory');
 const root=path.resolve(out);if(root===path.resolve('.')||root.startsWith(path.resolve('assets')+path.sep)||root===path.resolve('assets'))throw Error('Output must not overwrite source assets');
 const attempt=Number(process.argv[3]||0);
 const data=batch(p=>JSON.parse(fs.readFileSync(p,'utf8')),attempt);fs.mkdirSync(root,{recursive:true});
 for(const p of data.plans)fs.writeFileSync(path.join(root,p.practice.id+'.json'),JSON.stringify(p,null,2)+'\n');
 const {plans,...report}=data;fs.writeFileSync(path.join(root,'catalogue-practice-report.json'),JSON.stringify({...report,variants:plans.map(p=>p.practice)},null,2)+'\n');
 console.log(JSON.stringify(report));// The independent Python verifier decides whether incomplete batches need another attempt.
}
module.exports={SOURCES,sourcePath,candidates,batch};
