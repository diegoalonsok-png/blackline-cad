const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('ArqAssist shares published editable room models without mixing sheets or fixtures',async()=>{
 const src=fs.readFileSync('cad-arq-pro.js','utf8'),start=src.indexOf('let sharedRoomIndexPromise=null;'),end=src.indexOf('async function appendSharedRoomModels',start);
 const clean=src.slice(src.indexOf('function arqCleanRequest'),src.indexOf('function arqCatalogueCategory'));
 const get=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL(url).pathname.slice(1),'utf8'))});
 const api=new Function('fetch','document',clean+src.slice(start,end)+'\nreturn {sharedRoomIndex,plainSharedRoomCategory};')(get,{baseURI:'https://blackline-cad.org/'});
 const rows=await api.sharedRoomIndex();
 for(const c of ['bedroom','bathroom','kitchen'])assert.ok(rows.some(x=>x.category===c),c);
 assert.ok(rows.every(x=>x.dxf.endsWith('.dxf')&&x.preview&&!/^bath-install-/.test(x.id)));
 assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
 for(const [q,c] of [['habitacione','bedroom'],['Habitaciones','bedroom'],['baño','bathroom'],['cocinas','kitchen'],['baño con ducha',null],['crear cocina 3x4',null]])assert.equal(api.plainSharedRoomCategory(q),c,q);
 assert.match(src,/appendSharedRoomModels\(category,grid,dlg\)/);
 assert.match(src,/cadInsertDxfPlan\(x\.dxf,name,\{isCurrent:/);
});
