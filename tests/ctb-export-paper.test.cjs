/* CTB: guardar .ctb, tablas prediseñadas y color de papel. Run: node --test tests/ctb-export-paper.test.cjs */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const fn=name=>{const a=html.indexOf('function '+name+'(');assert.ok(a>=0,name);let d=0,i=html.indexOf('{',a);for(;i<html.length;i++){if(html[i]==='{')d++;else if(html[i]==='}'&&--d===0)break}return html.slice(a,i+1)};
const aci=n=>({1:'#ff0000',2:'#ffff00',3:'#00ff00'})[n]||'#'+n.toString(16).padStart(6,'0');
const LW=html.match(/const CAD_CTB_LW=\[[^\]]+\];/)[0];
const ctbText=new Function('cadAci',LW+fn('cadCtbText')+';return cadCtbText')(aci);
test('.ctb text: 255 plot styles, object color/lineweight codes and real colors',()=>{
 const t=ctbText({name:'X',map:{'#ff0000':{color:'#000000',lw:.5},'#ffff00':{color:'#808080',lw:.25},'#00ff00':{color:'object',lw:0}}});
 assert.equal((t.match(/^ \d+\{$/gm)||[]).length,255);
 const st=i=>t.split('plot_style{')[1].split('\n '+i+'{')[1].split('\n }')[0];
 assert.match(st(0),/color=-1040187392\n/);assert.match(st(0),/lineweight=13\n/,'0.50 mm is index 13');
 assert.match(st(1),/color=-1031765888\n/);assert.match(st(1),/lineweight=8\n/,'0.25 mm is index 8');
 assert.match(st(2),/color=-1006632961\n/,'object color');assert.match(st(2),/lineweight=0\n/,'object lineweight is index 0');
 assert.match(t,/custom_lineweight_table\{\n 0=0\.00\n 1=0\.05/);
});
test('binary header, export command and button; presets; paper color in print dialog and raster export',()=>{
 assert.match(html,/'PIAFILEVERSION_2\.0,CTBVER1,compress\\r\\npmzlibcodec'/);assert.match(html,/CompressionStream\('deflate'\)/);
 assert.match(html,/\['CTBOUT','GUARDARCTB','EXPORTARCTB'\]/);assert.match(html,/mk\('Guardar como \.ctb…'\)/);
 for(const k of ['grayscale','screen25','screen50','screen75','monoobj','arq'])assert.ok(html.includes("'"+k+"'"),k);
 assert.match(html,/id="plotPaperColor" type="color"/);
 assert.equal((html.match(/cx\.fillStyle=o\.paperColor\|\|'#ffffff'/g)||[]).length,2,'PNG and JPG use the paper color');
});
test('active layout exports to DXF in paper millimetres, clipped like the printout',()=>{
 assert.match(html,/function cadSvgToPaperEntities\(svgText,o\)/);assert.match(html,/const clipPathRect=p=>/);assert.match(html,/const clipSeg=\(a,b,r\)=>/);
 assert.match(html,/state\.unit='mm';\n try\{return \{name,count:ents\.length/);
 assert.match(html,/option\('Lámina activa → \.DXF','Hoja tal como se imprime, en mm de papel'/);assert.match(html,/\['EXPORTLAYOUT','EXPORTARLAMINA','LAMINADXF'\]/);
});
test('drawing units include km, yards and miles; imperial and map scales; ANSI/ARCH sheets',()=>{
 assert.match(html,/U=\{mm:1,cm:10,m:1000,km:1e6,in:25\.4,ft:304\.8,yd:914\.4,mi:1609344\}/);
 assert.match(html,/\{mm:4,cm:5,m:6,km:7,in:1,ft:2,yd:10,mi:3\}/);assert.ok(!/\{1:'in',2:'ft',4:'mm',5:'cm',6:'m'\}/.test(html),'every DXF unit map knows mi/km/yd');
 for(const v of ['48','96','120','240','63360','24000'])assert.ok(html.includes('<option value="'+v+'">'),v);
 for(const k of ['ANSIB','ANSIC','ANSID','ANSIE','ARCHA','ARCHB','ARCHC'])assert.ok(html.includes('<option value="'+k+'">'),k);
});
test('standard sheet frame (DIN/ISO 5457 or IRAM 4504) on layouts, drawn in screen, SVG, PDF and layout DXF',()=>{
 assert.match(html,/function cadFrameMargins\(frame\)\{return frame==='iram'\?\{l:25,r:10,t:10,b:10\}:frame==='iso'\?\{l:20,r:10,t:10,b:10\}:/);
 assert.match(html,/rects=\[\{x:fx,y:fy,w:fw,h:fh,width:\.7\}\]/,'0.7 mm frame');
 assert.match(html,/<select id="layoutFrame"><option value="iso" selected>DIN \/ ISO 5457/);
 assert.match(html,/\$\{o\.__vp&&!o\.__noEntities\?'':cadSvgFrame\(o\)\}/);assert.match(html,/const F=cadSheetFrameParts\(o\);if\(F\)\{contents\.push/);
 assert.match(html,/cadApplySheetFrame\(o,\$\('layoutFrame'\)\?\.value\|\|'iso'/);assert.match(html,/title:'none',frame:null,__fx:0\}\)/);
});

test('CTB list: built-in tables, screening, grey and the closest index colour',()=>{
 const js=fs.readFileSync(path.join(__dirname,'../cad-ctb.js'),'utf8');for(const n of ['monochrome','architecture','grayscale','screening-50'])assert.ok(js.includes("'"+n+"'"),n);assert.match(html,/cad-ctb\.js\?v=/);
 const ink=new Function(fn('cadCtbInk')+';return cadCtbInk')();assert.equal(ink('#000000',{screen:50}),'#808080');assert.equal(ink('#ff0000',{gray:1}),'#363636');assert.equal(ink('#123456',{}),'#123456');
 const t=ctbText({name:'X',map:{'#ff0000':{color:'object',lw:0,screen:40,gray:1,raw:[2,3,.5,5,0,64,1,2]}}});assert.match(t,/color_policy=3\n  physical_pen_number=2\n  virtual_pen_number=3\n  screen=40\n  linepattern_size=0\.5\n  linetype=5\n  adaptive_linetype=FALSE/);
 const find=new Function('cadAci','const cadCtbNear=new Map();'+fn('cadCtbFind')+';return cadCtbFind')(aci);assert.equal(find({'#ff0000':1},'#fe0101'),1);
});
