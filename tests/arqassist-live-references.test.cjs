'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('cad-block-browser.js','utf8');
const meta=source.slice(source.indexOf(' function safeHttps('),source.indexOf(' function webQuery('));
const part=source.slice(source.indexOf(' const REF_TYPES='),source.indexOf(' function syncSourceTabs('));
const {liveQuery,normalizeLiveRows}=new Function(meta+part+';return {liveQuery,normalizeLiveRows}')();
test('area and style are included in architectural image query',()=>{
 assert.match(liveQuery('casas','45','minimalist'),/house floor plan 45 square meters minimalist/);
 assert.match(liveQuery('house 75 m2','','modern'),/75 square meters.*floor plan.*modern/);
});
test('remote previews retain credits and exclude duplicates, non-plans and unsafe URLs',()=>{
 const a={title:'House floor plan',thumbnail:'https://api.openverse.org/v1/images/1234-abcd/thumb/',foreign_landing_url:'https://example.org/plan',creator:'Architect',license:'by'};
 const b={title:'House floor plan',thumbnail:'https://evil.example/plan.jpg',foreign_landing_url:'https://example.org/evil'};
 const c={title:'Garden photograph',thumbnail:'https://upload.wikimedia.org/a.jpg',foreign_landing_url:'https://example.org/garden'};
 const rows=normalizeLiveRows({results:[a,a,b,c,{...a,mature:true}]},{query:{pages:{1:{title:'File:Apartment floor plan.png',imageinfo:[{mime:'image/png',thumburl:'https://upload.wikimedia.org/x.png',descriptionurl:'https://commons.wikimedia.org/wiki/File:X.png',extmetadata:{Artist:{value:'<b>Author</b>'},LicenseShortName:{value:'CC BY'}}}]}}}});
 assert.equal(rows.length,2);assert.equal(rows[0].creator,'Architect');assert.equal(rows[1].creator,'Author');
});
test('image references are separate and are never imported into the CAD or stored',()=>{
 assert.match(source,/if\(liveRefs\)\{paintLiveRefs\(\);return;\}/);
 const live=source.slice(source.indexOf(' async function searchLiveRefs('),source.indexOf(' // Validate only the visible house page'));
 assert.match(live,/cache:'no-store'/);assert.match(live,/img\.loading='lazy'/);
 assert.doesNotMatch(live,/localStorage|indexedDB|importReference\(|cadInsertDxfPlan\(|\.blob\(/);
 assert.match(live,/pinterest\.com\/search\/pins/);assert.match(live,/google\.com\/search\?tbm=isch/);
});

test('sections and construction details have independent search and result filters',()=>{
 assert.match(liveQuery('casa','45','modern','section'),/architectural section/);
 assert.match(liveQuery('casa','45','modern','detail'),/construction detail/);
 const row=(title,id)=>({title,thumbnail:'https://upload.wikimedia.org/'+id+'.png',foreign_landing_url:'https://example.org/'+id});
 const data={results:[row('House cross section','1'),row('Roof construction detail','2'),row('Apartment floor plan','3'),row('Garden photograph','4')]};
 assert.equal(normalizeLiveRows(data,null,'section').length,1);
 assert.equal(normalizeLiveRows(data,null,'detail').length,1);
 assert.equal(normalizeLiveRows(data,null,'all').length,3);
});
