'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const directory='assets/atelier-patio/';
const homes=JSON.parse(read(directory+'plans.json')),objects=JSON.parse(read(directory+'blocks.json'));
const editor=read('index.html'),lab=read('cad3d-lab.js'),browser=read('cad-block-browser.js');
require('../cad-dxf-parser.js');
const part=(s,start,stop)=>{
 const a=s.indexOf(start),b=s.indexOf(stop,a+start.length);assert(a>=0&&b>a,start);
 return s.slice(a,b);
};
const scripts=Object.fromEntries(['plans','blocks'].map(p=>[p,read(p+'/index.html').split('<script>').at(-1).split('</script>')[0]]));

function localFetch(path){
 if(!/^\/(plans|assets)\//.test(path)||path.includes('..')||!fs.existsSync('.'+path))return Promise.resolve(new Response(null,{status:404}));
 return Promise.resolve(new Response(fs.readFileSync('.'+path)));
}
function context(){
 const nodes=new Map();
 function element(){
   const events={};
   return {style:{},dataset:{},value:'',events,children:[],get childNodes(){return this.children},classList:{add(){},toggle(){}},
     addEventListener(k,fn){events[k]=fn},setAttribute(k,v){this[k]=v},
     append(...children){this.children.push(...children)},prepend(...children){this.children.unshift(...children)},
     replaceChildren(...children){this.children=children},querySelectorAll(){return []}};
 }
 const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},
   documentElement:element(),body:element(),createElement:element,querySelectorAll(){return []}};
 class BroadcastChannel{postMessage(msg){this.last=msg}}
 const scope={document,location:{search:'?collection=patio&lang=es',origin:'https://blackline-cad.org'},URL,URLSearchParams,
  fetch:localFetch,Response,Blob,TextDecoder,TextEncoder,AbortController,AbortSignal,BroadcastChannel,
  setInterval(){},setTimeout(){},clearTimeout(){},addEventListener(){},performance};
 scope.window=scope;scope.parent=scope;return vm.createContext(scope);
}

async function page(site){
 const scope=context();
 const src=scripts[site];
 // Full page with local catalogues. Exclude deferred network-only generators and thumbnail decoding.
 const init=src.slice(0,src.lastIndexOf('load();'));
 vm.runInContext(init,scope);
 if(site==='blocks')vm.runInContext('libraryScripts=()=>Promise.resolve()',scope);
 await vm.runInContext('load()',scope);
 return cmd=>vm.runInContext(cmd,scope);
}

test('Patio plans filter by measured area, bedrooms and bathrooms in ES/EN',async()=>{
 const run=await page('plans');
 assert.equal(run("all.filter(x=>x.patio).length"),5);
 assert.equal(run("$('grid').children[1].children.length"),5);
 for(const [q,id] of [['casa de 90m2 con 2 dormitorios','patio-sauce'],['3-bedroom house 129.6 m²','patio-jacaranda'],
   ['monoambiente 50 m2','patio-ceibo'],['casa de 154 mts2 4 dormitorios 2 baños','patio-tipa'],
   ['casa de 60 m² 1 dormitorio','patio-tala']]){
   assert.equal(run("all.find(x=>x.patio&&match(x,planQuery("+JSON.stringify(q)+")))?.id"),id);
 }
 assert(!run("all.some(x=>x.patio&&match(x,planQuery('90 m2 4 dormitorios')))"));
 run("$('beds').onchange({target:{value:'2'}});$('onlyCad').onclick()");
 assert.equal(run("$('grid').children[1].children.length"),1);
 run("$('area').onchange({target:{value:'large'}})");
 assert.equal(run("$('grid').children.length"),0);
 run("$('patio').onclick()");
 assert(run("$('grid').children.length")>2);
 assert(!run("all.some(x=>x.id==='commons-15078307'||qualityHold.has(x.id))"));
});

test('Every 2D/3D pair has two valid individual files, and a category switch keeps the search',async()=>{
 const run=await page('blocks');
 assert.equal(run("all.filter(x=>x.patio).length"),32);
 assert.equal(run("$('grid').children.length"),16);
 run("$('search').value='lámparas';$('search').oninput();chooseCategory('lighting')");
 assert.equal(run("$('grid').children.length"),6);
 run("$('modes').children[1].onclick()");
 assert.equal(run("$('search').value"),'lámparas');assert.equal(run('dimension'),'3D');
 assert.equal(run("$('grid').children.length"),6);
 for(const obj of objects){
   const x=run("all.find(x=>x.id==='patio-"+obj.code+"-2d')");
   const y=run("all.find(x=>x.id==='patio-"+obj.code+"-3d')");
   assert.equal(x.pair,y.id);assert.equal(y.pair,x.id);
   for(const row of [x,y]){
     assert.equal(row.cat,obj.cat);
     assert(fs.statSync('.'+row.preview).size>130);
     const payload=await run("blockPayload(all.find(x=>x.id==='"+row.id+"'))");
     assert.equal(payload.plan,false);
     if(row.dimension==='3D'){
       assert.equal(payload.fmt,'glb');assert.equal(payload.url,row.files.GLB);
       await run("download(all.find(x=>x.id==='"+row.id+"'),'GLB',()=>{})");
     }else{
       const parsed=CAD2DDxfParser.parse(payload.text);
       assert.equal(parsed.unitCode,6);assert.deepEqual(parsed.warnings,[]);
       assert.equal(parsed.entities.length,1);assert.equal(parsed.entities[0].type,'blockRef');
       assert.equal(parsed.entities[0].scale,1);
     }
   }
 }
});

test('Each GLB decodes in both the rotating preview and the actual CAD3D importer, at nominal size',()=>{
 const parse=new Function('cad3dImportObjects',part(lab,'function cad3dParseGLTFDocument(','/* STEP / IGES')+
    ';return cad3dParseGLTFDocument')(objects=>objects);
 const decode=new Function(part(read('blocks/patio-viewer.js'),'function decode(','export async function mount')+';return decode')();
 for(const {code,w,d,h} of objects){
   const raw=fs.readFileSync(directory+code+'.glb');
   const data=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
   const length=raw.readUInt32LE(12),doc=JSON.parse(raw.toString('utf8',20,20+length));
   const meshes=parse(doc,[data.slice(length+28)],code),views=decode(data);
   assert.equal(views.length,meshes.length);
   const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity);
   for(const [i,mesh] of meshes.entries()){
     const view=views[i];assert.equal(mesh.faces.length*3,view.indices.length);assert.equal(mesh.vertices.length*3,view.normals.length);
     assert(mesh.faces.length>0);assert(view.normals.every(Number.isFinite));
     for(const pt of mesh.vertices)for(let j=0;j<3;j++){
       low[j]=Math.min(low[j],pt[j]);high[j]=Math.max(high[j],pt[j]);
     }
   }
   for(const [j,target] of [w,d,h].entries())assert(Math.abs(high[j]-low[j]-target)<.005,code+' axis '+j);
   assert(Math.abs(low[2])<.005,code+' base');
 }
});

test('ArqAssist receives all five original floor plans from the actual Plans bridge',async()=>{
 const run=context();
 const got=[];
 run.parent={postMessage:(message,origin)=>got.push({message,origin})};
 run.location.search='?arqassist-catalogue=1';
 await vm.runInContext(scripts.plans.trim(),run);
 assert.equal(got[0].origin,run.location.origin);
 const describe=new Function('const T=(a,b)=>b;'+part(browser,' function sitePlanDescriptor(',' function openSitePlans(')+';return sitePlanDescriptor')();
 const rows=got[0].message.rows.filter(x=>x.id.startsWith('patio-'));
 assert.equal(rows.length,5);
 for(const x of rows){
   const info=describe(x);assert.equal(info.siteReference,false);
   assert.equal(info.cadUrl,x.files.DXF);assert.equal(info.roomCad,true);
   assert.equal(x.files.PDF,'/'+directory+x.id+'.pdf');
   assert(read(directory+x.id+'.pdf').startsWith('%PDF-'));
   assert(fs.statSync('.'+info.thumb).size>10000);
 }
});

test('Full-plan insertion by pointer and drop keeps native references, dimensions, scale and pen weights',async()=>{
 const run=await page('plans');
 const state={entities:[],blocks:{},layers:[],stage:[],unit:'m',tool:'select',nextId:1};
 let cursor;
 const canvas={style:{},addEventListener(k,f){cursor=f},removeEventListener(){},getBoundingClientRect(){return {left:0,top:0}}};
 const api=vm.createContext({state,canvas,document:{addEventListener(){},removeEventListener(){}},cadPendingPlanCancel:null,
   cadDrawEpoch:0,U:{m:1000},cadParseDXFWorker:txt=>CAD2DDxfParser.parse(txt),AbortController,clone:structuredClone,
   P:(x,y)=>({x,y}),world:p=>p,snapPoint:null,setTool:t=>{state.tool=t},transformEntity:(e,move)=>{
     for(const key of ['a','b','c','p'])if(e[key])e[key]=move(e[key]);
     if(e.pts)e.pts=e.pts.map(move);return e;
   }});
 for(const name of ['saveHistory','readDimensionStyle','renderLayers','updateAll','log','toast'])api[name]=()=>{};
 const insert=vm.runInContext(part(editor,'async function cadInsertDxfPlan(','window.cadInsertDxfPlan=')+';cadInsertDxfPlan',api);
 for(const row of homes){
   const get="all.find(x=>x.id==='"+row.id+"')";
   const payload=await run('planPayload('+get+')');
   assert(payload.plan);assert.equal(payload.fmt,'dxf');
   const drag=run("(()=>{const a=E('article'),d={};wirePlanTransfer(a,E('div'),"+get+");a.events.dragstart({dataTransfer:{setData:(k,v)=>d[k]=v}});return JSON.parse(d[PLAN_MIME])})()");
   assert.equal(drag.id,row.id);
   const parsed=CAD2DDxfParser.parse(payload.text);
   assert.equal(parsed.unitCode,6);assert.deepEqual(parsed.warnings,[]);
   const refs=parsed.entities.filter(x=>x.type==='blockRef');
   assert.equal(refs.filter(r=>r.blockName==='BL_INODORO').length,row.baths);
   assert.equal(refs.filter(r=>r.blockName==='BL_BIDET').length,row.baths);
   assert.equal(refs.filter(r=>['BL_SINGLE','BL_QUEEN'].includes(r.blockName)).length,row.dorms||1);
   assert(refs.every(r=>r.scale===1));
   for(const [layer,width] of Object.entries({VENTANAS:.09,VENTANAS_VIDRIO:0,PUERTAS:.09,PUERTAS_HOJA:.05,COTAS:0,SANITARIOS:.15,MUROS:.40})){
     assert.equal(parsed.layers.find(l=>l.name===layer)?.width,width);
   }
   for(const [name,b] of Object.entries(parsed.blocks)){
     const weights=new Set(b.entities.map(e=>e.width));
     if(/^BL_(WINDOW|SLIDER)_/.test(name))assert.deepEqual(weights,new Set([.09,0]));
     if(/^BL_DOOR_/.test(name))assert.deepEqual(weights,new Set([.09,.05]));
   }
   for(const drop of [false,true]){
     const start=state.entities.length;
     await insert(null,row.name,{asBlock:!payload.plan,text:payload.text,...(drop?{base:{x:11,y:15}}:{})});
     if(!drop)cursor({button:0,clientX:11,clientY:15,preventDefault(){},stopImmediatePropagation(){}});
     const added=state.entities.slice(start),actual=added.filter(e=>e.type==='blockRef');
     assert.equal(added.length,parsed.entities.length);assert.equal(actual.length,refs.length);
     assert(added.filter(e=>e.type==='dimension').length>=6);
     for(const [i,r] of actual.entries()){
       assert.equal(r.scale,1);assert.equal(r.rotation,refs[i].rotation);assert.equal(r.layer,refs[i].layer);
       assert.deepEqual(state.blocks[r.blockName].entities,parsed.blocks[refs[i].blockName].entities);
     }
   }
 }
});
