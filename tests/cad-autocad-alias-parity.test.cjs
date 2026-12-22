const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('index.html','utf8');
const three=fs.readFileSync('cad3d-lab.js','utf8');
function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i);return src.slice(i,j);}
test('English PGP aliases follow Autodesk and remain independent from legacy Spanish profile',()=>{
 const ctx={cad2dAliasLanguage:'en',cadCustomAliases:Object.create(null)};
 vm.runInNewContext(slice('const CAD2D_TYPED_ALIASES=','let cad2dAliasLanguage=')+slice('function cad2dNormalizeCommand(value){','// Additional bilingual command synonyms'),ctx);
 for(const [a,b] of Object.entries({EXT:'EXTRUDE',EX:'EXTEND',IN:'INTERSECT',I:'INSERT',UNI:'UNION',J:'JOIN',CH:'PROPERTIES',LI:'LIST',L:'LINE',CO:'COPY',RO:'ROTATE',SC:'SCALE',MI:'MIRROR'}))assert.equal(ctx.cad2dNormalizeCommand(a),b,a);
 ctx.cad2dAliasLanguage='es';assert.equal(ctx.cad2dNormalizeCommand('_LI'),'LIST');
 ctx.cadCustomAliases.LL='LINE';assert.equal(ctx.cad2dNormalizeCommand('LL'),'LINE');
});
test('CAD3D uses the shared command resolver',()=>{
 assert(src.includes('normalizeCommand:value=>cad2dNormalizeCommand(value)'));
 assert(three.includes("normalizeCommand?.((/^\\.?_/.test(typed)?'_':'')+raw)"));
 assert(three.includes('canonical!==upper?'));
});
