'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../architecture/blackline-engine.js');
const source=fs.readFileSync('cad-arq-pro.js','utf8');
const {arqVariantSummary,arqProposalNotice}=new Function(source.slice(source.indexOf('function arqVariantSummary('),source.indexOf('async function solveArchitecture('))+';return {arqVariantSummary,arqProposalNotice}')();
test('summary displays individual areas for five alternatives from actual engine',()=>{
 const p=A.run('casa de 120 m2 con tres dormitorios dos baños cocina living cinco variantes'),s=arqVariantSummary(p);
 assert.equal((s.match(/Variante \d+:/g)||[]).length,5);
 assert.equal((s.match(/dentro de tolerancia/g)||[]).length,5);
 assert.match(s,/120,91 m²/);assert.match(s,/no certificación/);
});
test('notice reports each out-of-tolerance proposal and preserves solver warning',()=>{
 const p=A.run('casa de 25 m2 con tres dormitorios dos baños cocina living dos variantes'),s=arqProposalNotice(p);
 assert.ok(s.includes(p.warning));assert.equal((s.match(/FUERA DE TOLERANCIA/g)||[]).length,2);
});
test('summary flags repeated sequences and omits invalid or absent estimates',()=>{
 assert.equal(arqVariantSummary({}), '');assert.equal(arqProposalNotice({warning:'Revisar'}),'Revisar');
 const s=arqVariantSummary({areaFits:[{variant:'v0',target:100,estimatedCoveredArea:100,relativeError:0,withinTolerance:true},{variant:'v1',target:100,estimatedCoveredArea:NaN,relativeError:0}],variantDiversity:[{variant:'v0',distinct:false}]});
 assert.match(s,/distribución funcional repetida/);assert.doesNotMatch(s,/NaN|Variante 2/);
});
test('command, semantic and panel paths confirm notices before arming insertion',()=>{
 const snippets=[source.slice(source.indexOf('EXT.commands.ARQAI='),source.indexOf('function solveGeometry(')),source.slice(source.indexOf('EXT.drawArchitectureCommand='),source.indexOf('/* Visual catalogue:')),source.slice(source.indexOf('async function drawInstruction(){'),source.indexOf('drawButton.onclick=drawInstruction;'))];
 for(const s of snippets){assert.ok(s.includes('arqProposalNotice(plan)'));assert.ok(s.indexOf('window.confirm')>=0&&s.indexOf('window.confirm')<s.indexOf('startPick'));}
 assert.match(source,/areaFits:plan\.areaFits\|\|\[\],variantDiversity:plan\.variantDiversity\|\|\[\]/);
});

test('diagnostics and asynchronous solver wrapper initialize together',async()=>{
 const start=source.indexOf('// Diagnostics from the solver');
 const end=source.indexOf('EXT.commands.ARQAI=',start);
 assert.ok(start>=0&&end>start);
 assert.doesNotMatch(source,/\basync\s*\/\/ Diagnostics from the solver/);
 const h=new Function('solveGeometry','arqValidateGeneratedHouse',source.slice(start,end)+';return {arqVariantSummary,solveArchitecture}')(async(...args)=>args,plan=>plan);
 assert.equal(h.solveArchitecture.constructor.name,'AsyncFunction');
 assert.deepEqual((await h.solveArchitecture('casa')).slice(0,3),['casa',null,false]);
 assert.equal(h.arqVariantSummary({}),'');
});
