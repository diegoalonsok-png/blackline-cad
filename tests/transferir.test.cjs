const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
test("the open plan travels whole or only what is selected, and never hidden objects",async()=>{
 let sent=null,opened=[],stored=null;const list=[{id:1},{id:2},{id:3,cadUserHidden:true},{id:4,off:1}],w={document:{documentElement:{lang:"en"},querySelectorAll:()=>[],getElementById:()=>null},setTimeout,Response,console,caches:{delete:async()=>1,open:async()=>({put:async(k,r)=>{stored=[k,await r.text()]}})},open:u=>{opened.push(u);return {}},CAD2D_CORE:{state:{entities:list,layers:[]},layerFor:e=>({visible:!e.off}),dxf:{build:l=>{sent=l.map(e=>e.id);return "DXF"}}}};w.window=w;vm.runInNewContext(read("cad-transferir.js"),w);
 assert.ok(w.BlacklineTransfer.axo([]));assert.deepEqual(sent,[1,2]);await new Promise(r=>setTimeout(r,20));assert.equal(stored[1],"DXF");assert.equal(opened[0],"/axo/#plan="+stored[0].split("/").pop());
 w.BlacklineTransfer.axo([2]);assert.deepEqual(sent,[2]);w.BlacklineCAD3DWindow=()=>true;assert.ok(w.BlacklineTransfer.cad3d([1]));assert.equal(w.BLACKLINE_RAISE,"DXF");
 w.CAD2D_CORE.state.entities=[];assert.equal(w.BlacklineTransfer.axo([]),false);
});
test("the right-click menu offers both destinations and each one picks the plan up",()=>{const i=read("index.html");assert.match(i,/Raise in 3D CAD/);assert.match(i,/Enviar a Axo/);assert.match(read("axo/app.js"),/arriving=\/\^#plan=/);assert.match(read("cad-planta3d.js"),/BLACKLINE_RAISE/)});
