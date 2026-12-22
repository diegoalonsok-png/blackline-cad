'use strict';
/* Simetría de órdenes con los CAD de escritorio (22 dic 2026).
 * Las abreviaturas nuevas llevan a órdenes que ya existen, no pisan alias anteriores
 * y el 3D resuelve los nombres de arquitectura (...ADD) y los atajos de dos letras de los programas BIM.
 * Run: node --test tests/command-parity-2026-12.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const three=fs.readFileSync(path.join(root,'cad3d-lab.js'),'utf8');
const plus=fs.readFileSync(path.join(root,'cad-comandos-plus.js'),'utf8');

function resolver(lang){
 const a=html.indexOf('const CAD2D_TYPED_ALIASES='),b=html.indexOf('const CAD_COMMANDS=[',a);assert(a>=0&&b>a);
 const ctx={document:{getElementById:()=>null},localStorage:{getItem:k=>k==='cad2d-alias-language'?lang:null},window:{},Object,String,JSON,Set,Error};
 vm.createContext(ctx);vm.runInContext(html.slice(a,b)+';this.n=cad2dNormalizeCommand;this.to3d=CAD2D_TO_3D;',ctx);
 return ctx;
}

test('2D: standard abbreviations reach existing commands (English profile)',()=>{
 const {n}=resolver('en');
 const want={'3DW':'3DWALK','3DNAVIGATE':'3DWALK','3AL':'3DALIGN',PSOLID:'POLYSOLID',ISOLATE:'ISOLATEOBJECTS',UNISOLATE:'UNISOLATEOBJECTS',
  LINEWEIGHT:'LWEIGHT',LMAN:'LAYERSTATE',PROPS:'PROPERTIES',QP:'PROPERTIES',R:'REGEN',SE:'DSETTINGS',MREDO:'REDO',DXFIN:'IMPORT',
  FILLETRAD:'FILLET',ADC:'BLOCKBROWSER',DC:'BLOCKBROWSER',NVIEW:'VIEW',VGO:'VIEW',ATI:'ATTEDIT',ATTE:'ATTEDIT',ATE:'ATTEDIT',ATT:'ATTDEF',
  GCON:'PARAMETRIC',DCON:'PARAMETRIC',PAR:'PARAMETRIC',MLS:'DIMSTYLE',TI:'TILEMODE',WALLPROPS:'PROPERTIES'};
 for(const [k,v] of Object.entries(want))assert.equal(n(k),v,k);
});

test('2D: earlier aliases keep their meaning (nothing overwritten)',()=>{
 const en=resolver('en').n,es=resolver('es').n;
 for(const [k,v] of Object.entries({L:'LINE',CO:'COPY',TR:'TRIM',EX:'EXTEND',EXT:'EXTRUDE',B:'BLOCK',E:'ERASE',D:'DIMSTYLE',LI:'LIST',REG:'REGEN',RR:'TRIM',TS:'TS',IO:'IO',ER:'XREFMANAGER'}))assert.equal(en(k),v,'en '+k);
 for(const [k,v] of Object.entries({LI:'LINE',B:'ERASE',D:'MOVE',RR:'TRIM',AR:'ARC',CA:'LAYER',SB:'HATCH'}))assert.equal(es(k),v,'es '+k);
});

test('2D: new targets are real commands and 3D names open the 3D',()=>{
 for(const c of ['ISOLATEOBJECTS','UNISOLATEOBJECTS','LAYERSTATE','BLOCKBROWSER','PARAMETRIC','TILEMODE','BREAKLINE'])assert.ok(new RegExp("'"+c+"'").test(html+plus+fs.readFileSync(path.join(root,'cad-block-browser.js'),'utf8')+fs.readFileSync(path.join(root,'cad-arq-pro.js'),'utf8')),c);
 const {to3d}=resolver('en');
 for(const c of ['POLYSOLID','PSOLID','CAM','BEAMADD','COLUMNADD','ROOFSLABADD','SECTION','DVIEW','MAT'])assert.ok(to3d.has(c),c);
 assert.match(html,/!window\.BlacklineCAD3D&&typeof window\.BlacklineCAD3DLoad==='function'/,'3D command typed before the 3D module arrives loads it and runs');
 assert.match(plus,/const in3D=\(names,what,cmd3d\)=>/);
});

/* 3D parser in a sandbox where every helper records its name. */
function sandbox(){
 const src=name=>{const i=three.indexOf('function '+name+'(');let d=0;for(let k=three.indexOf('{',i);k<three.length;k++){if(three[k]==='{')d++;else if(three[k]==='}'&&!--d)return three.slice(i,k+1)}};
 const vp=three.slice(three.indexOf('var viewPresets=['),three.indexOf('];',three.indexOf('var viewPresets=['))+2);
 const calls=[],msgs=[],inputT={value:''};let rec;
 const input=new Proxy(inputT,{get:(t,k)=>k in t?t[k]:rec,set:(t,k,v)=>{t[k]=v;return true}});
 const known={__out:{},text:m=>msgs.push(String(m)),root:{querySelector:()=>input,querySelectorAll:()=>[]},placing:null,firstPoint:null,cursorPoint:null,
  selected:[],records:[],cad3dDraftProfile:[],cad3dZoomActive:false,cad3dLastCommand:'',renderer:{shadowMap:{},render(){}},cad3dStairsBetaEnabled:true,activePreset:{},
  ARCH_STYLES:{wall:[],door:[],window:[],slab:[],stair:[],railing:[],opening:[]},window:{prompt:()=>null,open:()=>calls.push('open:manual')},
  setPlacement:a=>calls.push('place:'+a),Object,Math,Number,String,Array,JSON,RegExp,Set,Error,isFinite};
 const named=name=>new Proxy(function(){},{apply:(t,th,args)=>{calls.push(name+(args.length&&typeof args[0]==='string'?':'+args[0]:''))},get:()=>rec});
 rec=new Proxy(function(){},{apply:()=>undefined,get:()=>rec});
 const p=new Proxy(known,{has:(t,k)=>k!=='__p',get:(t,k)=>k in t?t[k]:k===Symbol.unscopables?undefined:named(String(k)),set:(t,k,v)=>{t[k]=v;return true}});
 const ctx={__p:p};vm.createContext(ctx);
 vm.runInContext(`with(__p){${vp}\nvar draftModes={ortho:true,osnap:true,grid:true,dyn:false,snap:false,polar:false};var run3DCommand=${src('run3DCommand')};var action=${src('action')};var cad3dViewAlias=${src('cad3dViewAlias')};__out.run=run3DCommand;}`,ctx);
 return typed=>{calls.length=0;msgs.length=0;inputT.value=typed;known.placing=null;known.firstPoint=null;known.__out.run();return calls.join(' ')+' | '+msgs.join(' ')};
}

test('3D: abbreviations expanded before the shared resolver (SL, INF, 3DMIRROR) and modify aliases',()=>{
 const run=sandbox();
 for(const [typed,expected] of Object.entries({SL:'cad3dSliceSelection',INF:'cad3dInterferenceReport','3DMIRROR':'MIRROR3D',MI:'MIRROR3D',SC:'cad3dTransformSelection:scale',
  AR:'cad3dLegacyArray',AL:'cad3dAlignSelection',F:'cad3dEdgeSelection:fillet',CHA:'cad3dEdgeSelection:chamfer','3DW':'setViewPreset:walk','3AL':'cad3dAlignSelection',
  RR:'cad3dRenderPreview',CAM:'place:positioncamera',SEC:'cad3dSectionTo2D',MEA:'place:dist','VIEW SW':'setViewPreset:sw',ZA:'fit3DModel'}))
  assert.match(run(typed),new RegExp(expected),typed);
 assert.doesNotMatch(run('SL'),/desconocido/);
});

test('3D: architecture (...ADD) and two-letter BIM shortcuts reach the existing tools',()=>{
 const run=sandbox();
 for(const [typed,expected] of Object.entries({WALLADD:'place:wall',WA:'place:wall',POLYSOLID:'place:wall',DOORADD:'place:door',DR:'place:door',WN:'place:window',
  OPENINGADD:'place:opening',SLABADD:'place:slab',SB:'place:slab',ROOF:'place:slab',ROOFSLABADD:'place:slab',STAIRADD:'place:stair',RAILINGADD:'place:railing',
  CURTAINWALLADD:'cad3dCurtainCommand',CL:'cad3dCreateBimStructure:Column',COLUMNADD:'cad3dCreateBimStructure:Column',BM:'cad3dCreateBimStructure:Beam',
  FOOTING:'cad3dCreateBimStructure:Footing',GR:'cad3dBimGridCommand',LL:'cad3dAssignBimLevel',SCHEDULE:'cad3dScheduleTo2D',IFC:'exportIFC',SA:'cad3dBimSelectBy:class',
  MV:'Seleccion',DE:'Seleccion',WF:'setVisualStyle:wire3d',HL:'setVisualStyle:hidden',SD:'setVisualStyle:shaded',KS:'open:manual'}))
  assert.match(run(typed),new RegExp(expected),typed);
});

test('reference pages list the new abbreviations without third-party brand names',()=>{
 const bim=fs.readFileSync(path.join(root,'bim-command-reference.html'),'utf8'),man=fs.readFileSync(path.join(root,'manual-comandos.html'),'utf8');
 for(const k of ['WALLADD, WA','DOORADD, DR','COLUMN, COLUMNADD, CL','ROOFSLABADD','3DALIGN','BIMSELECTCLASS'])assert.ok(bim.includes(k),k);
 for(const k of ['>BREAKLINE<','>TILEMODE<','PROPS, QP'])assert.ok(man.includes(k),k);
 for(const h of [bim,man])assert.doesNotMatch(h,/AutoCAD|Autodesk|Revit/i);
});
