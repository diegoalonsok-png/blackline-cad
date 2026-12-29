'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),crypto=require('node:crypto');
const fetcher=async u=>new Response(await fs.readFile('.'+u));
test('AXO detail catalogue consumes all validated same-origin originals and renders actual editable source lines',async()=>{
 const {loadAxoDetails,detailBytes,validatedDetails}=await import('../assets/axo-detail-library.mjs');
 const manifest=JSON.parse(await fs.readFile('axo/detail-library/validation.json','utf8')),items=await loadAxoDetails(fetcher);
 assert.equal(items.length,manifest.files.length);assert.ok(items.length>=10);
 assert.equal(new Set(items.map(x=>x.id)).size,items.length);
 const hash=b=>crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');
 for(const x of items){
  assert.equal(x.preview.unitCode,6);assert.equal(x.preview.lineCount,x.source.block_entities);
  assert.equal((x.preview.svg.match(/<line /g)||[]).length,x.source.block_entities);
  assert.ok(x.preview.bounds.every(Number.isFinite));assert.match(x.sourceText,/NOT FOR CONSTRUCTION/);
  assert.equal(hash(await detailBytes(x,'dwg',fetcher)),x.source.dwg_sha256);assert.equal(hash(await detailBytes(x,'dxf',fetcher)),x.source.dxf_sha256);
  assert.ok(x.image.startsWith('data:image/svg+xml'));assert.match(x.url,/^\/axo\/detail-library\//);
 }
 const bad={...manifest.files[0],roundtrip_lines_equal:false},injected={...manifest.files[0],file:'../other.dwg'};
 assert.equal(validatedDetails({files:[bad,injected]}).length,0);
 await assert.rejects(()=>detailBytes(items[0],'dwg',async()=>new Response('AC1015 counterfeit')),/validation mismatch/);
});
