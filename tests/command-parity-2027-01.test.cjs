'use strict';
/* Simetría de órdenes, segunda tanda (2 ene 2027): superficies, mallas, impresión 3D, nombres de arquitectura (...ADD)
 * y RC para repetir. Todo lleva a órdenes que ya existen y no pisa ninguna abreviatura anterior.
 * Run: node --test tests/command-parity-2027-01.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),three=fs.readFileSync(path.join(root,'cad3d-lab.js'),'utf8'),plus=fs.readFileSync(path.join(root,'cad-comandos-plus.js'),'utf8');
function resolver(lang){
 const a=html.indexOf('const CAD2D_TYPED_ALIASES='),b=html.indexOf('const CAD_COMMANDS=[',a);
 const ctx={document:{getElementById:()=>null},localStorage:{getItem:k=>k==='cad2d-alias-language'?lang:null},window:{},Object,String,JSON,Set,Error};
 vm.createContext(ctx);vm.runInContext(html.slice(a,b)+';this.n=cad2dNormalizeCommand;this.to3d=CAD2D_TO_3D;',ctx);return ctx;
}
/* El intérprete 3D en un cajón: cada ayudante anota su nombre; las órdenes de CAD3D_PLUS se reconocen por su tabla. */
function plusKeys(){const a=three.indexOf('const CAD3D_PLUS={'),o=three.indexOf('{',a);let d=0,e=0;for(let k=o;k<three.length;k++){const c=three[k];if(c==='{')d++;else if(c==='}'&&!--d){e=k;break}}
 const keys=new Set();d=0;for(let i=o+1;i<e;i++){const c=three[i];if('{(['.includes(c))d++;else if('})]'.includes(c))d--;else if(d===0&&(c===','||three[i-1]==='{')){const m=/^\s*(?:'([^']+)'|([A-Z0-9_]+))\s*(?:\(|:)/.exec(three.slice(c===','?i+1:i,i+60));if(m)keys.add(m[1]||m[2])}}
 const b=three.indexOf('const CAD3D_PLUS_ALIASES=');return {keys,al:Function('return '+three.slice(b+'const CAD3D_PLUS_ALIASES='.length,three.indexOf('};',b)+1))()}}
function sandbox(){
 const src=name=>{const i=three.indexOf('function '+name+'(');let d=0;for(let k=three.indexOf('{',i);k<three.length;k++){if(three[k]==='{')d++;else if(three[k]==='}'&&!--d)return three.slice(i,k+1)}};
 const vp=three.slice(three.indexOf('var viewPresets=['),three.indexOf('];',three.indexOf('var viewPresets=['))+2);
 const P=plusKeys(),calls=[],msgs=[],inputT={value:''};let rec;
 const input=new Proxy(inputT,{get:(t,k)=>k in t?t[k]:rec,set:(t,k,v)=>{t[k]=v;return true}});
 const known={__out:{},text:m=>msgs.push(String(m)),root:{querySelector:()=>input,querySelectorAll:()=>[]},placing:null,firstPoint:null,cursorPoint:null,
  cad3dPlusCommand:r=>{const n=String(r).split(/\s+/)[0].toUpperCase(),a=Object.hasOwn(P.al,n)?P.al[n]:n;if(P.keys.has(a)){calls.push('plus:'+a);return true}return false},
  selected:[],records:[],cad3dDraftProfile:[],cad3dZoomActive:false,cad3dLastCommand:'',renderer:{shadowMap:{},render(){}},cad3dStairsBetaEnabled:true,activePreset:{},
  ARCH_STYLES:{wall:[],door:[],window:[],slab:[],stair:[],railing:[],opening:[]},window:{prompt:()=>null,open:()=>calls.push('open:manual')},
  setPlacement:a=>calls.push('place:'+a),Object,Math,Number,String,Array,JSON,RegExp,Set,Error,isFinite};
 const named=name=>new Proxy(function(){},{apply:(t,th,args)=>{calls.push(name+(args.length&&typeof args[0]==='string'?':'+args[0]:''))},get:()=>rec});
 rec=new Proxy(function(){},{apply:()=>undefined,get:()=>rec});
 const p=new Proxy(known,{has:(t,k)=>k!=='__p',get:(t,k)=>k in t?t[k]:k===Symbol.unscopables?undefined:named(String(k)),set:(t,k,v)=>{t[k]=v;return true}});
 const ctx={__p:p};vm.createContext(ctx);
 vm.runInContext(`with(__p){${vp}\nvar draftModes={ortho:true,osnap:true,grid:true,dyn:false,snap:false,polar:false};var run3DCommand=${src('run3DCommand')};var action=${src('action')};var cad3dViewAlias=${src('cad3dViewAlias')};__out.run=run3DCommand;}`,ctx);
 return {known,run:typed=>{calls.length=0;msgs.length=0;inputT.value=typed;known.placing=null;known.firstPoint=null;known.__out.run();return calls.join(' ')+' | '+msgs.join(' ')}};
}

test('3D: surfaces, meshes, 3D print and section names reach the existing tools',()=>{
 const {run}=sandbox();
 for(const [typed,expected] of Object.entries({NETWORKSRF:'plus:SURFNETWORK',PATCH:'plus:SURFPATCH',OFFSETSRF:'plus:SURFOFFSET',EXTENDSRF:'plus:SURFEXTEND',
  REFINE:'plus:MESHREFINE','3DP':'plus:3DPRINT','3DPLOT':'plus:3DPRINT',RAPIDPROTOTYPE:'plus:3DPRINT',GENERATESECTION:'plus:SECTIONPLANETOBLOCK',CUBE:'plus:NAVVCUBE',
  '3DZOOM':'cad3dStartZoom',NORTHDIR:'plus:GEOGRAPHICLOCATION'})){const r=run(typed);assert.match(r,new RegExp(expected),typed);assert.doesNotMatch(r,/desconocido/,typed)}
});

test('3D: architecture names (...ADD, CONVERT, LEVELS) reach the BIM tools',()=>{
 const {run}=sandbox();
 for(const [typed,expected] of Object.entries({GRIDADD:'cad3dBimGridCommand',LEVELADD:'cad3dAssignBimLevel',LEVELS:'cad3dAssignBimLevel',BRACEADD:'cad3dCreateBimStructure:Beam',
  MEMBERADD:'cad3dCreateBimStructure:Beam',STRUCTUREMEMBERADD:'cad3dCreateBimStructure:Beam',SCHEDULEADD:'cad3dScheduleTo2D',SECTIONADD:'cad3dSectionTo2D',VERTICALSECTION:'cad3dSectionTo2D',
  MASSELEMENTADD:'place:box',WALLCONVERT:'cad3dConvertSelectionToWall',AECOBJRELUPDATE:'cad3dBimSyncCommand'})){const r=run(typed);assert.match(r,new RegExp(expected),typed);assert.doesNotMatch(r,/desconocido/,typed)}
});

test('3D: RC repeats the last command and earlier two-letter shortcuts keep their meaning',()=>{
 const {known,run}=sandbox();
 known.cad3dLastCommand='WALL';assert.match(run('RC'),/place:wall/);
 known.cad3dLastCommand='';assert.match(run('RC'),/desconocido/,'nothing to repeat yet');
 for(const [typed,expected] of Object.entries({SU:'booleanBox:subtract',WA:'place:wall',GR:'cad3dBimGridCommand',LL:'cad3dAssignBimLevel',SL:'cad3dSliceSelection',UN:'plus:UNITS'}))assert.match(run(typed),new RegExp(expected),typed);
});

test('2D: new names open the 3D, new abbreviations reach existing commands and nothing earlier is overwritten',()=>{
 const en=resolver('en'),es=resolver('es');
 for(const c of ['FSHOT','GEO','NORTHDIR','SMOOTH','MORE','LESS','REFINE','NETWORKSRF','PATCH','OFFSETSRF','EXTENDSRF','3DP','3DPLOT','RAPIDPROTOTYPE','GENERATESECTION','CUBE','3DZOOM',
  'GRIDADD','LEVELADD','LEVELS','BRACEADD','MEMBERADD','STRUCTUREMEMBERADD','SCHEDULEADD','SECTIONADD','VERTICALSECTION','MASSELEMENTADD','AECOBJRELUPDATE']){
  assert.ok(en.to3d.has(c),c);assert.equal(en.n(c),c,'en '+c+' is not an earlier 2D alias');assert.equal(es.n(c),c,'es '+c+' is not an earlier 2D alias');}
 assert.match(plus,/same\(\['DST'\],'DIMSTYLE'\);same\(\['TB'\],'TABLE'\);same\(\['COLOUR'\],'COLOR'\);same\(\['LE'\],'QLEADER'\);same\(\['MEA','MEASUREGEOM'\],'DIST'\);/);
 for(const k of ['DST','TB','COLOUR','LE','MEA','MEASUREGEOM'])assert.equal((plus.match(new RegExp("\\['"+k+"'|,'"+k+"'[,\\]]","g"))||[]).length,1,k+' registered once');
 for(const [k,v] of Object.entries({L:'LINE',D:'DIMSTYLE',LI:'LIST',TR:'TRIM'}))assert.equal(en.n(k),v,k);
 assert.equal(es.n('LI'),'LINE');
});

test('reference page lists the new names without third-party brands',()=>{
 const bim=fs.readFileSync(path.join(root,'bim-command-reference.html'),'utf8');
 for(const k of ['GRIDADD','LEVELADD, LEVELS','STRUCTUREMEMBERADD','WALLCONVERT','MASSELEMENTADD','SCHEDULEADD','AECOBJRELUPDATE','SECTIONADD, VERTICALSECTION','NETWORKSRF','GENERATESECTION','RAPIDPROTOTYPE','3DZOOM','FSHOT','REFINE'])assert.ok(bim.includes(k),k);
 assert.doesNotMatch(bim,/AutoCAD|Autodesk|Revit/i);
});
