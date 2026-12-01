const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync('cad-comandos-plus.js','utf8');
const code=s.slice(s.indexOf('function autoDimMode'),s.indexOf('function runAutoDimensions'));
const {autoDimMode,autoDimGeometry}=new Function('const P=(x,y)=>({x,y});'+code+';return {autoDimMode,autoDimGeometry}')();
const rect=(x,y,X,Y,layerName='WALLS')=>({entity:{type:'rect'},bounds:{minX:x,minY:y,maxX:X,maxY:Y},layerName});
const line=(x,y,X,Y,layerName='WALLS')=>({entity:{type:'line',a:{x,y},b:{x:X,y:Y}},layerName});
const plan=[rect(0,0,10,5),rect(.15,.15,9.85,4.85),line(5,.15,5,4.85),line(5.15,.15,5.15,4.85),rect(1,1,3,2,'FURNITURE')];
test('Spanish and English modes and misspelling',()=>{
 for(const q of ['dimension','dimencion','cotas ambas','auto dimension','DIMAUTO'])assert.equal(autoDimMode(q),'both');
 assert.equal(autoDimMode('cotas exteriores'),'exterior');assert.equal(autoDimMode('cotas interiores'),'interior');assert.equal(autoDimMode('casas'),null);
});
test('native editable dimensions separate clear room spans from outer wall extent',()=>{
 for(const mode of ['exterior','interior','both']){
  const p=autoDimGeometry(plan,1,mode);
  assert.equal(p.dimensions.length,{exterior:2,interior:4,both:6}[mode]);
  assert(p.dimensions.every(d=>d.type==='dimension'&&d.a&&d.b&&d.p));
  assert.equal(p.roomCount,mode==='exterior'?0:2);
  const lengths=p.dimensions.map(d=>Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y));
  if(mode!=='interior')assert.deepEqual(lengths.slice(0,2),[10,5]);
  if(mode!=='exterior')assert(lengths.slice(-4).every(v=>v>4.69&&v<4.86));
 }
});
test('untagged imported geometry is not called an identified room',()=>{
 const p=autoDimGeometry([rect(0,0,10,5,'0')],1,'both');assert.equal(p.dimensions.length,2);assert.equal(p.roomCount,0);assert.match(p.warning,/No se identificaron/);
 assert.equal(p.exteriorBasis,'selected-geometry');
});
test('metres and millimetres produce equivalent lengths',()=>{
 const a=autoDimGeometry([rect(0,0,10,5,'ROOMS')],1,'both');
 const b=autoDimGeometry([rect(0,0,10000,5000,'ROOMS')],1000,'both');
 assert.deepEqual(b.dimensions.map(d=>Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y)/1000),a.dimensions.map(d=>Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y)));
});
test('command insertion uses history, a dedicated layer and suppresses exact duplicate dimensions',()=>{
 const start=s.indexOf('function runAutoDimensions'),end=s.indexOf('for(const names of',start);
 const state={tool:'select',unit:'m',stage:[],layers:[],entities:[],selected:[1],dimStyles:{},activeDimStyle:'default'};
 let history=0,id=1;
 const core={boundsEntity:()=>({minX:0,minY:0,maxX:10,maxY:5}),layerFor:()=>({name:'ROOMS'}),nextId:()=>++id,saveHistory:()=>history++,updateAll:()=>{},toast:()=>{}};
 const e={id:1,type:'rect'};state.entities.push(e);
 const run=new Function('st','CORE','autoDimGeometry','const S=()=>st,f=()=>1,sel=()=>[st.entities[0]],layerByName=n=>st.layers.find(l=>l.name===n),add=e=>st.entities.push({...e,id:CORE.nextId()});'+s.slice(start,end)+';return runAutoDimensions')(state,core,autoDimGeometry);
 run('both');assert.equal(state.entities.length,5);assert.equal(history,1);assert.equal(state.layers[0].name,'DIMENSIONS');
 run('both');assert.equal(state.entities.length,5);assert.equal(history,1);
 state.layers[0].locked=true;state.entities.splice(1);run('both');assert.equal(state.entities.length,1);assert.equal(history,1);
});
test('ARQASSIST text routing invokes dimension command before catalogue routing',()=>{
 const a=fs.readFileSync('cad-arq-pro.js','utf8');assert.match(a,/CAD2D_AUTO_DIM\?\.mode\(raw\)/);assert.match(a,/CAD2D_AUTO_DIM\.run\(autoDim\)/);
});

test('bathroom 01A imported wall polygon with a door gap yields true inner clear dimensions',()=>{
 const xs=[0,1.95,1.95,.843013,.843013,1.864847,1.864847,.083024,.083024,.142631,.142631,0],ys=[1.2,1.2,0,0,.063338,.063338,1.124679,1.124679,.063338,.063338,0,0];
 const wall={entity:{type:'polyline',closed:true,pts:xs.map((x,i)=>({x,y:ys[i]}))},layerName:'A-WALLS'};
 const door={entity:{type:'blockRef'},bounds:{minX:.118,minY:.031,maxX:.843,maxY:.763},layerName:'A-DOORS'};
 const p=autoDimGeometry([wall,door],1,'both');
 assert.equal(p.roomCount,1);assert.equal(p.dimensions.length,4);
 assert.deepEqual(p.dimensions.map(d=>+Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y).toFixed(6)),[1.95,1.2,1.781823,1.061341]);
 assert.equal(autoDimGeometry([wall],1,'interior').roomCount,0);
 assert.equal(autoDimGeometry([wall,{...door,layerName:'FURNITURE'}],1,'interior').roomCount,0);
 assert.equal(autoDimMode('cota interior'),'interior');
});
test('searchable manual documents all three automatic dimension commands',()=>{
 const html=fs.readFileSync('manual-comandos.html','utf8');
 for(const cmd of ['DIMEXT','DIMINT','DIMAUTO'])assert.ok(html.includes('"cmd":"'+cmd+'"'));
});

const polygon=(coords,layerName='WALLS',closed=true)=>({entity:{type:'polyline',closed,pts:coords.map(([x,y])=>({x,y}))},layerName});
const lengths=p=>p.dimensions.map(d=>+Math.hypot(d.b.x-d.a.x,d.b.y-d.a.y).toFixed(6)).sort((a,b)=>a-b);
test('DIMINT detects a concave L without measuring across missing space',()=>{
 const p=autoDimGeometry([polygon([[0,0],[6,0],[6,2],[2,2],[2,5],[0,5]])],1,'interior');
 assert.equal(p.roomCount,1);assert.deepEqual(lengths(p),[2,2,5,6]);
});
test('DIMINT detects U and C orthogonal rooms with clear spans',()=>{
 for(const coords of [[[0,0],[6,0],[6,5],[4,5],[4,2],[2,2],[2,5],[0,5]],[[0,0],[6,0],[6,2],[2,2],[2,4],[6,4],[6,6],[0,6]]]){
  const p=autoDimGeometry([polygon(coords)],1,'interior');assert.equal(p.roomCount,1);assert(p.dimensions.length>=4);
 }
});
test('DIMINT handles open wall polylines meeting at endpoints and rejects an actual open perimeter',()=>{
 const a=polygon([[0,0],[6,0],[6,2],[2,2]],'WALLS',false),b=polygon([[2,2],[2,5],[0,5],[0,0]],'WALLS',false);
 assert.equal(autoDimGeometry([a,b],1,'interior').roomCount,1);assert.equal(autoDimGeometry([a],1,'interior').roomCount,0);
});
test('DIMINT closes two tagged door gaps in a room, but not an unknown opening',()=>{
 const wall=[line(0,0,2,0),line(2.8,0,6,0),line(6,0,6,5),line(6,5,4,5),line(3.2,5,0,5),line(0,5,0,0)];
 const door=(x,y,X,Y)=>({entity:{type:'blockRef'},bounds:{minX:x,minY:y,maxX:X,maxY:Y},layerName:'A-DOORS'});
 const doors=[door(2,-.05,2.8,.7),door(3.2,4.3,4,5.05)];
 const p=autoDimGeometry([...wall,...doors],1,'interior');assert.equal(p.roomCount,1);assert.deepEqual(lengths(p),[5,6]);
 assert.equal(autoDimGeometry([...wall,doors[0]],1,'interior').roomCount,0);
});
test('DIMINT supports concave explicit room contours and ignores furniture',()=>{
 const p=autoDimGeometry([polygon([[0,0],[6,0],[6,2],[2,2],[2,5],[0,5]],'ROOMS'),rect(.2,.2,1.4,1.5,'FURNITURE')],1,'interior');
 assert.equal(p.roomCount,1);assert.deepEqual(lengths(p),[2,2,5,6]);
});
