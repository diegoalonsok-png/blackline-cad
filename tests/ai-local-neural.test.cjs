const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),vm=require('node:vm');
const AI=require('../ai-lab/neural-local.js'),L=require('../ai-lab/layout.js'),S=require('../architecture/site-intelligence.js'),A=require('../architecture/blackline-engine.js');
const root=path.join(__dirname,'..','ai-lab');
const hash={plant:'b13e422195635d5f27d3ae23426fffd52e756861e30604c297a405197542bc44',general:'a417e96b05eccc2df3ab25bcceed7407e7145a400f70390350ad5b0ca1b34bbe',facade:'a270c1c77e66dd727d485ebb744838a9b5d1d249eff1b7cd97456688c46b1adb'};
function pack(n){const b=zlib.inflateSync(Buffer.from(fs.readFileSync(path.join(root,n+'.z64'),'utf8'),'base64'));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),hash[n]);return JSON.parse(b);}
const close=(a,b,tol=0.0001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
test('ARQ neural checkpoint matches PyTorch reference logits after int8 decoding',()=>{
 const p=pack('plant'),m=AI.decode(p,'arq-ranker-62');
 const refs=[-.36250069737434387,-1.8949697017669678,-.5005912184715271],f=[i=>0,i=>(i%7-3)*.25,i=>((i*13)%17-8)*.125];
 for(let j=0;j<3;j++)close(AI.score(m,p.mean.map((v,i)=>v+p.std[i]*f[j](i))),refs[j]);
});
const renderRefs={general:[.4631170630455017,.4730907678604126,.4571284055709839,.48911362886428833,.47356632351875305,.4914816617965698],facade:[.44382479786872864,.41930586099624634,.3870187997817993,.45326176285743713,.449490487575531,.49059468507766724]};
for(const n of ['general','facade'])test(n+' neural checkpoint matches independent PyTorch convolution reference',()=>{
 const m=AI.decode(pack(n),'sketch-cnn-11'),x=Float32Array.from({length:330},(_,i)=>(i*13%23)/22),y=AI.tones(m,x,6,5);
 [0,4,10,15,20,29].forEach((v,i)=>close(y[v],renderRefs[n][i]));
});
test('same-origin compressed model registry loads all bundled assets without localStorage',async()=>{
 const ctx={console,atob,Blob,Response,DecompressionStream,Uint8Array,Float32Array,Map,fetch:async url=>new Response(fs.readFileSync(path.join(root,path.basename(url)))),BlacklineLocalAI:AI,localStorage:{getItem(){throw Error('unexpected fallback')}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'model-store.js'),'utf8'),ctx);
 for(const n of ['plant','general','facade'])assert.equal((await ctx.BlacklineLocalModels.load(n)).arch,n==='plant'?'arq-ranker-62':'sketch-cnn-11');
});
const programme=[{kind:'bedroom',w:3.3,h:3.5},{kind:'bedroom',w:3.3,h:3.5},{kind:'bathroom',w:1.8,h:2.3},{kind:'living',w:4.4,h:4.5},{kind:'kitchen',w:3,h:3.2}];
test('native site validation, deterministic candidate geometry and hard-gated neural ranking',()=>{
 const site=S.parcel([[0,0],[24,0],[24,20],[0,20]]),c=L.generate(site,programme,291126,96),m=AI.decode(pack('plant'),'arq-ranker-62');
 assert.equal(c.length,96);assert.deepEqual(c,L.generate(site,programme,291126,96));assert.equal(c.filter(v=>L.valid(v,site,programme)).length,89);
 const ranked=AI.rank(m,c,v=>L.valid(v,site,programme));assert.equal(ranked.length,89);assert.ok(ranked.every(v=>L.valid(v.candidate,site,programme)&&Number.isFinite(v.score)));
 const bad=JSON.parse(JSON.stringify(ranked[0].candidate));bad.rooms[0].rect[0]=100;assert.deepEqual(AI.rank(m,[bad],v=>L.valid(v,site,programme)),[]);
});
test('concave parcel validates every room and rejects insufficient sites',()=>{
 const site=S.parcel([[0,0],[24,0],[24,12],[14,12],[14,22],[0,22]]),c=L.generate(site,programme,12,96);const good=c.filter(v=>L.valid(v,site,programme));assert.ok(good.length>0&&good.length<96);
 const tiny=S.parcel([[0,0],[3,0],[3,3],[0,3]]);assert.ok(L.generate(tiny,programme,12,48).every(v=>!L.valid(v,tiny,programme)));
});
test('render tone blend preserves background, explicit edge map, ground, glass, cutouts, and alpha',()=>{
 const w=48,h=48,n=w*h,id=new Uint16Array(n),light=new Uint8Array(n).fill(180),materials=[null,{rgb:[185,180,170]},{rgb:[180,210,230],glass:true},{rgb:[170,150,120],ground:true},{rgb:[110,150,90],cutout:true}],edges=new Uint8Array(n);
 for(let y=8;y<40;y++)for(let x=6;x<42;x++)id[y*w+x]=x<29?1:x<33?2:x<37?3:4;
 edges[18*w+18]=1;const gb={w,h,id,light,materials},before=new Uint8ClampedArray(n*4);for(let i=0;i<n;i++)before.set([100,110,120,255],i*4);
 const m=AI.decode(pack('general'),'sketch-cnn-11'),after=AI.blendSketch(m,gb,before,edges,1,.2);let changed=0;
 for(let i=0;i<n;i++){const j=i*4;assert.equal(after[j+3],before[j+3]);if(id[i]!==1||edges[i])assert.deepEqual(after.slice(j,j+4),before.slice(j,j+4));else{for(let k=0;k<3;k++)assert.ok(Math.abs(after[j+k]-before[j+k])<=6);if(after[j]!==before[j])changed++;}}
 assert.ok(changed>0);assert.equal(before[4*(18*w+18)],100);
});
test('rejects incompatible model and feature schemas',()=>{assert.throws(()=>AI.decode(pack('plant'),'sketch-cnn-11'));assert.throws(()=>AI.score(AI.decode(pack('plant'),'arq-ranker-62'),[1]));assert.throws(()=>AI.tones(AI.decode(pack('general'),'sketch-cnn-11'),new Float32Array(11),65,1));});
test('native parser and local lab entry are wired without changing the default studio engine',()=>{
 const p=A.run('casa con 3 dormitorios de 3,3 x 3,5, bano de 1,8 x 2,3, cocina de 3 x 3,2, living de 4,4 x 4,5');
 assert.equal(p.rooms.filter(r=>r.kind==='bedroom').length,3);assert.ok(p.rooms.every(r=>Array.isArray(r.clearBounds)));
 const arq=fs.readFileSync(path.join(root,'..','cad-arq-pro.js'),'utf8'),cad3d=fs.readFileSync(path.join(root,'..','cad3d-lab.js'),'utf8'),studio=fs.readFileSync(path.join(root,'..','cad3d-croquis-studio.js'),'utf8');
 assert.match(arq,/window\.open\('\/ai-lab\/'/);assert.match(cad3d,/data-sketch-neural/);assert.match(cad3d,/cad3dLoadNeural\(mode\)/);assert.match(cad3d,/BlacklineLocalAI\.blendSketch/);assert.match(studio,/typeof input\?\.neuralTone==='function'/);
});
