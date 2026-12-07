'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function extract(start,end){const a=html.indexOf(start),b=html.indexOf(end,a+start.length);assert(a>=0&&b>a);return html.slice(a,b)}
const source=extract('const CAD2D_TYPED_ALIASES={','let cad2dAliasLanguage=')+extract('function cad2dNormalizeCommand(value){','// Additional bilingual command synonyms');
function profile(lang,custom={}){
 const ctx={cad2dAliasLanguage:lang,cadCustomAliases:custom};
 vm.createContext(ctx);
 vm.runInContext(source,ctx);
 return ctx.cad2dNormalizeCommand;
}
test('English AutoCAD-style aliases resolve to their existing canonical handlers',()=>{
 const normalize=profile('en');
 for(const [alias,cmd] of Object.entries({B:'BLOCK',E:'ERASE',D:'DIMSTYLE',LI:'LIST',AR:'ARRAY',POL:'POLYGON',AL:'ALIGN',ML:'MLINE',CH:'PROPERTIES',T:'MTEXT',DT:'TEXT',L:'LINE',PL:'PLINE',REC:'RECTANGLE',M:'MOVE',CO:'COPY',RO:'ROTATE',SC:'SCALE',MI:'MIRROR',TR:'TRIM',EX:'EXTEND',F:'FILLET',CHA:'CHAMFER',S:'STRETCH',X:'EXPLODE'})){
  assert.equal(normalize(alias),cmd,alias);
  assert.equal(normalize(cmd),cmd,cmd);
 }
});
test('Spanish profile preserves intentional language-specific aliases; underscore forces English',()=>{
 const normalize=profile('es');
 for(const [alias,es,en] of [['B','ERASE','BLOCK'],['D','MOVE','DIMSTYLE'],['LI','LINE','LIST'],['AR','ARC','ARRAY'],['AL','EXTEND','ALIGN']]){
  assert.equal(normalize(alias),es,alias);
  assert.equal(normalize('_'+alias),en,alias);
  assert.equal(normalize('._'+alias.toLowerCase()),en,alias);
 }
 assert.equal(normalize('línea'),'LINE');
 assert.equal(normalize('  _trim  '),'TRIM');
});
test('English prefix bypasses custom aliases and canonical names remain unchanged by default',()=>{
 const normalize=profile('es',{B:'COPY'});
 assert.equal(normalize('B'),'COPY');
 assert.equal(normalize('_B'),'BLOCK');
 for(const cmd of ['REGION','REFEDIT','SPLINEDIT','DIMBREAK','JUSTIFYTEXT','TOLERANCE','XREF'])assert.equal(normalize(cmd),cmd);
});
