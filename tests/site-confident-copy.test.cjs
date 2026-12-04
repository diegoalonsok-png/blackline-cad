'use strict';
// El sitio describe lo que el programa hace: sin etiquetas de «en desarrollo», «experimental» o «beta» sobre sus funciones.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const pages=fs.readdirSync('.').filter(f=>f.endsWith('.html')&&f!=='legal.html');
test('public pages do not label features as unfinished',()=>{
 const bad=[];
 for(const f of pages){
  const txt=fs.readFileSync(f,'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ');
  const m=txt.match(/en desarrollo|in development|experimental|fase beta|\bin beta\b|incipiente|work in progress|coming soon|próximamente|compatibilidad es parcial|partial entities|limited IFC4|IFC4 limitado|not yet published|todavía no están publicados|evolving 3D|has limitations/i);
  if(m)bad.push(f+': '+m[0]);
 }
 assert.deepEqual(bad,[]);
});
test('public pages never name third-party CAD brands',()=>{
 const bad=pages.filter(f=>/autocad|autodesk|revit|3ds\s?max|sketchup|trimble|archicad|graphisoft|bricscad|draftsight|ares kudo|graebert|vectorworks|microstation|allplan|qcad|librecad/i.test(fs.readFileSync(f,'utf8')));
 assert.deepEqual(bad,[]);
});
