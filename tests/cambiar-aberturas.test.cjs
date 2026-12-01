const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../cad-aberturas.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('cambiar puertas y ventanas: mismos lugar, ángulo y vano; comandos, barra y menú',()=>{
 assert.match(html,/<script src="cad-aberturas\.js\?v=[^"]+"><\/script>/);
 for(const t of ['door-l','door-r','double','window','mullion','vano'])assert.ok(src.includes("id:'"+t+"'"),t);
 assert.match(src,/ref\.blockName=name;ref\.params=params;/);assert.match(src,/if\(info\.imported\)\{if\(info\.centerOffset&&ref\.p\)/,'solo una importación con origen desplazado puede corregir el punto de inserción');
 assert.match(src,/CORE\.saveHistory\(\)/);assert.match(src,/EXT\.context\.push/);
 for(const c of ['CAMBIARABERTURA','SWAPOPENING'])assert.ok(src.includes("'"+c+"'"));
});

test('native opening replacement keeps position, rotation, scale, layer and physical span',()=>{
 const ref={id:1,type:'blockRef',blockName:'original',p:{x:3,y:4},rotation:37,scale:1.2,layer:'doors',params:{width:.95,frameDepth:.15},wallThickness:.2};
 const st={entities:[ref],selected:[1],unit:'m',blocks:{original:{parametric:{kind:'swing-door',defaults:{width:.9,frameWidth:.04,frameDepth:.15,mirror:false}}}}};
 let history=0;const CORE={U:{m:1000},layerFor:()=>({locked:false,visible:true}),saveHistory:()=>history++,updateAll(){},toast(){}};
 const window={CAD2D_OPENING_CATALOGUE:{list:()=>[{id:'right',kind:'swing-door',reverse:true,w:.9}],ensure:id=>{st.blocks[id]={parametric:{kind:'swing-door',defaults:{width:.9,frameWidth:.04,frameDepth:.15}}};return id}}};
 const start=src.indexOf('const KINDS='),end=src.indexOf('/* ---------- Barra flotante',start);
 const swap=new Function('CORE','S','L','window','bar',src.slice(start,end)+';return swap')(CORE,()=>st,(a,b)=>b,window,{refresh(){}});
 assert.equal(swap('door-r',[ref],'right'),1);
 assert.deepEqual(ref.p,{x:3,y:4});assert.equal(ref.rotation,37);assert.equal(ref.scale,1.2);assert.equal(ref.layer,'doors');assert.equal(ref.params.width,.95);assert.equal(history,1);
});
