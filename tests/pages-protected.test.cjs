/* Páginas protegidas: ningún cambio puede borrar ni vaciar una página publicada. Para agregar una, sumarla a pages-protected.json; para quitarla hace falta que lo pida el dueño del sitio. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
const list=JSON.parse(fs.readFileSync(path.join(__dirname,'pages-protected.json'),'utf8'));
test('Protected pages: every published page is still there and is not empty',()=>{
 assert.ok(list.length>=503,'the list of protected pages cannot shrink');
 const gone=list.filter(f=>{try{return !fs.statSync(path.join(root,f)).size}catch{return true}});
 assert.deepEqual(gone,[],'these pages were deleted or emptied');
});
