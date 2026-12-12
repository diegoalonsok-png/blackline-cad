const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const parser=fs.readFileSync(require('node:path').join(__dirname,'../cad-dxf-parser.js'),'utf8');
test('status controls affect normal and cached strokes and hatch only',()=>{
 for(const id of ['cadLineweightToggle','cadHatchToggle','cadHatchTransparency'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/w=cadDisplayStrokeWidth\(e,lay\)/);
 assert.match(html,/w=cadDisplayStrokeWidth\(k,lay\)/);
 assert.match(html,/ctx\.globalAlpha\*=1-cadHatchTransparency\/100/);
 assert.match(html,/!e\.wipeout&&!e\.__cadDimSymbol/);
});
test('DXF layer and entity preserve zero lineweight',()=>{
 global.self=globalThis;new Function(parser).call(globalThis);
 const dxf=['0','SECTION','2','TABLES','0','TABLE','2','LAYER','0','LAYER','2','COTAS','62','7','370','0','0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES','0','LINE','8','COTAS','10','0','20','0','11','1','21','0','370','0','0','ENDSEC','0','EOF'].join('\n');
 const d=globalThis.CAD2DDxfParser.parse(dxf,{},{});assert.equal(d.layers.find(l=>l.name==='COTAS').width,0);assert.equal(d.entities[0].width,0);
});

test('screen-only controls retain hatch opacity across off/on; distinct pen widths and exemptions',()=>{
 const start=html.indexOf('function cadDisplayStrokeWidth('),end=html.indexOf('function cadScreenColor(',start);
 const source=html.slice(start,end);
 const buttons=Object.fromEntries(['cadLineweightToggle','cadHatchToggle','cadHatchTransparency'].map(id=>[id,{classList:{toggle(){}},setAttribute(){},textContent:''}]));
 const saved={};const f=new Function('$','localStorage','schedule','let cadShowLineweights=true,cadShowHatches=true,cadHatchTransparency=65,cadDrawEpoch=0,cadLastFull=null;'+source+';return {stroke:cadDisplayStrokeWidth,hidden:cadHatchDisplayHidden,show(v){cadShowHatches=v;cadSetDisplayOptions()},lw(v){cadShowLineweights=v;cadSetDisplayOptions()},alpha(v){cadHatchTransparency=v;cadSetDisplayOptions()}}')(id=>buttons[id],{setItem(k,v){saved[k]=v}},()=>{});
 const widths=[0,.05,.09,.15,.4].map(width=>f.stroke({width},{}));assert(widths.every((v,i)=>i===0||v>widths[i-1]));
 f.lw(false);assert.equal(f.stroke({width:.4},{}),f.stroke({width:0},{}));
 f.show(false);assert(f.hidden({type:'hatch'}));assert(!f.hidden({type:'line'}));assert(!f.hidden({type:'hatch',wipeout:true}));assert(!f.hidden({type:'hatch',__cadDimSymbol:true}));
 assert.equal(saved['blackline.cad.hatch.transparency'],'65');assert.equal(buttons.cadHatchToggle.textContent,'HATCH OFF');
 f.show(true);assert(!f.hidden({type:'hatch'}));assert.equal(saved['blackline.cad.hatch.transparency'],'65');assert.equal(buttons.cadHatchTransparency.textContent,'65% ▾');
 f.alpha(100);assert(f.hidden({type:'hatch'}));
});
