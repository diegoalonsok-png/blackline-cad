/* Hoja de layout: lupa, viewports con escala propia y hojas claras en blanco y negro.
 * Run: node --test tests/layout-viewports.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),arq=fs.readFileSync('cad-arq-tools.js','utf8'),view=fs.readFileSync('cad-layout-view.js','utf8');
test('the sheet view loads after the viewport tools',()=>{const a=html.indexOf('cad-arq-tools.js?v='),b=html.indexOf('cad-layout-view.js?v=');assert.ok(a>0&&b>a);assert.match(arq,/window\.CAD2D_VIEWPORTS=/);for(const k of ['lens','hand','fit','add'])assert.ok(view.includes(k+":'<"),k)});
test('every viewport keeps its own scale when it is printed',()=>{const s=html.slice(html.indexOf('function cadViewportsResolved('),html.indexOf('function layoutPlotOptions('));const c={cadLayoutViewports:[],getBounds:()=>({minX:0,minY:0,maxX:10,maxY:8}),U:{m:1000},state:{unit:'m'}};vm.createContext(c);vm.runInContext(s+';this.go=cadViewportsResolved',c);const r=c.go([{x:0,y:0,w:100,h:80,cx:5,cy:4,scale:'100'},{x:0,y:0,w:100,h:80,cx:5,cy:4,scale:'25'}]);assert.deepEqual(Array.from(r,v=>v.factor),[10,40])});
test('light fills of a drawing with its own white sheet do not print black',()=>{const i=html.indexOf('function colorOutput('),s=html.slice(i,html.indexOf('\nfunction escXML',i)),c={layerFor:()=>({color:'#ffffff'}),cadLightSheetVisible:()=>c.sheet,cadHexLum:h=>{const n=parseInt(h.slice(1),16),r=(n>>16)/255,g=(n>>8&255)/255,b=(n&255)/255;return {r,g,b,l:.2126*r+.7152*g+.0722*b}},cadCtbEntry:()=>null,cadSrcColor:()=>'#ffffff'};vm.createContext(c);vm.runInContext(s+';this.go=colorOutput',c);const white={type:'hatch',hatchStyle:'solid',color:'#ffffff'},o={style:'mono'};c.sheet=true;assert.equal(c.go(white,o),'#ffffff');assert.equal(c.go({...white,color:'#222222'},o),'#161616');assert.equal(c.go({type:'line',color:'#ffffff'},o),'#161616');c.sheet=false;assert.equal(c.go(white,o),'#161616')});
test('each viewport can take its own visual style on screen and in the PDF',()=>{
 const i=html.indexOf('function colorOutput('),s=html.slice(i,html.indexOf('\nfunction escXML',i)),ink=html.slice(html.indexOf('function cadCtbInk('),html.indexOf('\nfunction colorOutput(')),c={layerFor:()=>({color:'#ff0000'}),cadLightSheetVisible:()=>false,cadHexLum:()=>null,cadCtbEntry:()=>null,cadSrcColor:e=>e.color,cadIsGradient:e=>/^gradient/.test(e.hatchStyle||'')};
 vm.createContext(c);vm.runInContext(ink+';'+s+';this.go=colorOutput',c);
 assert.equal(c.go({type:'line',color:'#ff0000'},{style:'gray'}),'#363636');
 assert.equal(c.go({type:'line',color:'#ff0000'},{style:'line'}),'#161616');
 assert.match(html,/const CAD_VP_LOOKS=\['color','mono','mono-hatch','gray','line','ctb'\]/);
 assert.match(html,/style:cadVpStyle\(v,o\.style\)/,'SVG viewport uses its own style');
 assert.match(html,/style:cadVpStyle\(v,saved\.style\)/,'PDF viewport uses its own style');
 assert.match(html,/if\(o\.style==='line'&&\(!e\.hatchStyle\|\|e\.hatchStyle==='solid'\|\|cadIsGradient\(e\)\)\)continue;/);
 const sp=html.slice(html.indexOf('function cadVpStyle('));const d={CAD_VP_LOOKS:['color','mono','mono-hatch','gray','line','ctb']};vm.createContext(d);vm.runInContext(sp.slice(0,sp.indexOf('\n'))+';this.f=cadVpStyle',d);
 assert.equal(d.f({look:'gray'},'mono'),'gray');assert.equal(d.f({},'mono'),'mono');assert.equal(d.f({look:'x'},'color'),'color');
 assert.match(view,/data-f="look"/);assert.match(view,/Como la hoja/);assert.match(html,/cad-layout-view\.js\?v=\d+/);
});
