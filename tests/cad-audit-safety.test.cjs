'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'..','cad-comandos-plus.js'),'utf8');
const a=src.indexOf('function inspectDrawingAudit('),b=src.indexOf('/* ---------- COTA DE LONGITUD',a);
function setup(entities,accept=true,layers=[{id:'0'}]){
 const st={entities,layers,blocks:{}},calls=[],CORE={saveHistory(){calls.push(['history',structuredClone(st.entities)])},updateAll(){calls.push(['update'])},toast(s){calls.push(['toast',s])}};
 let run;new Function('S','CORE','window','reg',src.slice(a,b))(()=>st,CORE,{confirm:()=>accept},(names,fn)=>{if(names.includes('AUDIT'))run=fn});assert.equal(typeof run,'function');
 return {st,calls,run};
}
const line=(id,layer='0')=>({id,layer,type:'line',a:{x:0,y:0},b:{x:1,y:0}});
test('cancelled audit leaves orphan layers and invalid entities untouched',()=>{const x=setup([line(1,'missing'),{id:2,type:'line'}],false),before=structuredClone(x.st);x.run();assert.deepEqual(x.st,before);assert.deepEqual(x.calls,[])});
test('repair saves history before fixing orphan layers and preserves valid duplicate IDs',()=>{const x=setup([line(1,'missing'),{id:1,type:'line'}]);x.run();assert.equal(x.calls[0][0],'history');assert.equal(x.calls[0][1][0].layer,'missing');assert.deepEqual(x.st.entities,[line(1)]);assert.equal(x.calls[1][0],'update')});
test('malformed point lists and nonfinite circle or arc data are detected',()=>{const x=setup([{type:'polyline',pts:{}},{type:'circle',c:{x:0,y:0},r:Infinity},{type:'arc',c:{x:0,y:0},r:1,a0:0,a1:NaN},line(4)]);x.run();assert.deepEqual(x.st.entities,[line(4)])});
test('missing fallback layer prevents mutation',()=>{const x=setup([line(1,'missing')],true,[]);x.run();assert.equal(x.st.entities[0].layer,'missing');assert.equal(x.calls[0][0],'toast')});
