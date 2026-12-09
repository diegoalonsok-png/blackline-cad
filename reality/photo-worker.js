/* Tareas pesadas de fotogrametría, una por mensaje. */
importScripts('photo-sfm.js?v=1');
let rec=null,small=null;
self.onmessage=e=>{const {id,type,d}=e.data;try{const S=self.BlacklineSfM;let out,tr=[];
 if(type==='sift'){out=S.sift(d.gray,d.w,d.h,d.max);tr=[out.desc.buffer]}
 else if(type==='match')out=S.match(d.a,d.b);
 else if(type==='solve'){const r=S.reconstruct(d.images,d.focal,{feats:d.feats,cand:d.cand,matches:d.matches,progress:(s,i,n)=>self.postMessage({id,progress:[s,i,n]})});out={cams:r.cams,intr:r.intr,tracks:r.tracks,rms:r.rms,registered:r.registered,ctr:r.ctr}}
 else if(type==='pairs')out=S.candidates(d.feats);
 else if(type==='setup'){rec=d.rec;small=d.small;out=true}
 else if(type==='depth'){out=S.dense(rec,small,{only:d.i,planes:d.planes,radius:d.radius});if(out)tr=[out.F.buffer]}
 else if(type==='fuse'){const q=S.dense(rec,small,{maps:d.maps}),l=S.level(rec,q.pos,d.pitch);out={pos:l.pos,col:new Uint8Array(q.col),cams:rec.cams.map(c=>c&&S.sub(S.mv(l.R,S.mul(S.tmv(c.R,c.t),-1)),l.c))};tr=[out.pos.buffer,out.col.buffer]}
 self.postMessage({id,out},tr)}catch(err){self.postMessage({id,error:String(err&&err.message||err)})}};
