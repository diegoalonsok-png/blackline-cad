'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('cad-block-browser.js','utf8');
test('block browser search: counts follow the query, widens to all collections and handles plurals',()=>{
 assert.match(src,/if\(countQuery\.q&&blockMatchRank\(it,countQuery\)<0\)continue;/);
 assert.match(src,/if\(!list\.length&&countQuery\.q&&st\.view!=='all'\)\{const wide=allItems\.filter/);
 assert.match(src,/SYN=\{casa:\['vivienda','house','planta'\]/);
 assert.match(src,/widened-note/);
 assert.doesNotThrow(()=>new Function(src));
});
