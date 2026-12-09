// Run: node tests/render-shadow-diagnostic.test.cjs
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=readFileSync(join(__dirname,'../cad3d-lab.js'),'utf8');
const start=source.indexOf('function checkVisibleShadows(){');
const end=source.indexOf('function verify3DSolids(){',start);
assert.ok(start>=0&&end>start);
const fn=source.slice(start,end);
for(const initial of [false,true])for(const ground of [false,true])for(const faces of [false,true])for(const fail of [false,true]){
 const output={textContent:''},sunSettings={enabled:initial,onGround:ground,onFaces:faces},sunLight={castShadow:initial};
 let applies=0,renders=0;
 const renderer={domElement:{width:640,height:400},shadowMap:{},render(){renders++}};
 const ctx={clearRect(){},drawImage(){},getImageData(){return {data:new Uint8Array(320*200*4).fill(sunLight.castShadow?100:0)}}};
 const env={root:{querySelector:()=>output},sunSettings,sunLight,renderer,modelRoot:{},records:[1],visibleRecord:()=>true,scene:{},camera:{},text:()=>{},applySunSettings(){applies++;sunLight.castShadow=sunSettings.enabled},document:{createElement:()=>({getContext:()=>fail?null:ctx})}};
 vm.runInNewContext(fn+'\ncheckVisibleShadows();',env);
 assert.equal(sunSettings.enabled,initial);
 assert.equal(sunLight.castShadow,initial);
 assert.equal(sunSettings.onGround,ground);
 assert.equal(sunSettings.onFaces,faces);
 assert.equal(applies,initial&&ground&&faces?0:2);
 assert.equal(renders,fail?1:3);
 assert.match(output.textContent,fail?/unavailable/:/confirmed/);
}
console.log('PASS: sixteen shadow diagnostic restoration cases');
