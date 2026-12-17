const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const fn=n=>{const i=src.indexOf('function '+n+'(');return src.slice(i,src.indexOf('\nfunction ',i+10));};
const a='function cad3dEncodeIFCBim(model,randomBytes,meta){',s=src.indexOf(a),e=src.indexOf('function exportIFC(){',s);
const ctx={BigInt};vm.createContext(ctx);vm.runInContext(src.slice(s,e)+fn('cad3dIsCurtainWall')+fn('cad3dCurtainSpacing')+fn('cad3dCurtainParts'),ctx);
test('curtain wall: mullions, transoms and glass panes fill the wall without gaps outside it',()=>{
 const parts=[];ctx.cad3dCurtainParts({type:'wall',styleId:'curtain-wall',w:6,h:3,d:.15},(w,d,h,x,y,z,c)=>parts.push({w,d,h,x,y,z,c}));
 const glass=parts.filter(p=>p.c===0x4d8297),frame=parts.filter(p=>p.c!==0x4d8297);
 assert.equal(glass.length,4*2);assert.equal(frame.length,5+3);
 for(const p of parts){assert.ok(p.x-p.w/2>=-3-1e-9&&p.x+p.w/2<=3+1e-9);assert.ok(p.z>=-1e-9&&p.z+p.h<=3+1e-9);}
 assert.equal(ctx.cad3dIsCurtainWall({type:'wall',curtainWall:{x:1,z:1}}),true);assert.equal(ctx.cad3dIsCurtainWall({type:'wall'}),false);
 assert.equal(JSON.stringify(ctx.cad3dCurtainSpacing({styleId:'curtain-wall-dense'})),'{"x":1,"z":1}');
});
test('curtain wall exports as IfcCurtainWall with its common property set',()=>{
 let seed=5;const random=()=>{const b=new Uint8Array(16);for(let i=0;i<16;i++){seed=(seed*1103515245+12345)>>>0;b[i]=seed>>>24;}return b;};
 const tri=[[[0,0,0],[1,0,0],[1,0,1]]];
 const {content,report}=ctx.cad3dEncodeIFCBim({walls:[],slabs:[],others:[{id:7,cls:'curtainwall',name:'Fachada',style:'Muro cortina',external:true,level:{name:'PB',elevation:0},parts:[{triangles:tri,color:[77,130,151],opacity:.3}],w:6,h:3}]},random,{date:'2026-12-17T00:00:00'});
 assert.match(content,/=IFCCURTAINWALL\('[^']+',\$,'Fachada'/);assert.match(content,/'Pset_CurtainWallCommon'/);assert.equal(report.others.curtainwall,1);
});
