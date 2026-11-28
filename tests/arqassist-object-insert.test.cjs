const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html'),browser=read('cad-block-browser.js');
test('ArqAssist DXF objects use single-block insertion, not regular plan import',()=>{
 assert.match(browser,/cadInsertDxfPlan\(item\.uploaded\.cadUrl,item\.name,\{isCurrent:current,asBlock:true\}\)/);
 assert.ok(html.includes("opts.asBlock&&!(parsed.entities.length===1"));
});
test('Loose geometry is stored in a definition and one model reference on layer zero',()=>{
 assert.match(html,/galleryBlock=cadPrepareDynamicBlock\(\{name:'ARQ DXF/);
 assert.match(html,/c\.layer='0';c\.color='#ffffff'/);
 const branch=html.slice(html.indexOf('if(galleryBlock){'),html.indexOf('// Capas: se agregan las que faltan (por nombre).',html.indexOf('if(galleryBlock){')));
 assert.match(branch,/type:'blockRef'/);assert.match(branch,/state\.entities\.push\(ref\)/);assert.match(branch,/return \[ref\.id\]/);
});
test('Compact gallery uses bounded previews and non-overlapping rows',()=>{
 assert.match(browser,/arq-block-search \.grid\{[^}]*grid-auto-rows:max-content/);
 assert.match(browser,/arq-block-search \.card \.preview\{[^}]*height:116px;max-height:116px/);
 assert.match(browser,/arq-block-search \.card \.preview svg,[^}]*max-height:100%!important/);
});
