const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),vm=require('vm');
const root=path.join(__dirname,'..'),R=f=>fs.readFileSync(path.join(root,f),'utf8');
test('el catálogo de Plans está al día y conserva las obras documentadas',()=>{
 execFileSync('python3',['scripts/organize-plans.py','--check'],{cwd:root});
 const c=JSON.parse(R('plans/catalog.json')).items,html=R('plans/index.html');
 for(const w of JSON.parse(R('plans/works.json')).works)for(const f of w.files)if(c[f])assert.ok(!c[f].hide,w.id);
 for(const x of Object.values(c))if(x.period)assert.ok(new RegExp('[{,]'+x.period+':\\[').test(html),x.period);
 new vm.Script(html.match(/"use strict";[\s\S]*?(?=<\/script>)/)[0]);
});
test('la barra del CAD enlaza Plantas y Bloques',()=>{const h=R('index.html');assert.match(h,/id="cadPlansOpen" href="\/plans\/"/);assert.match(h,/id="cadBlocksOpen" href="\/blocks\/"/);assert.match(h,/id="cadConvertOpen" href="\/convert\/"/)});
