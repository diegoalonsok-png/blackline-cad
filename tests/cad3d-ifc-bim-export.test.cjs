const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {spawnSync}=require('node:child_process');
const source=fs.readFileSync('cad3d-lab.js','utf8');
function encoder(){
 const a='function cad3dEncodeIFCBim(model,randomBytes,meta){',start=source.indexOf(a),end=source.indexOf('function exportIFC(){',start);
 assert(start>=0&&end>start);const ctx={BigInt};vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);return ctx.cad3dEncodeIFCBim;
}
let seed=1;const random=()=>{const b=new Uint8Array(16);for(let i=0;i<16;i++){seed=(seed*1103515245+12345)>>>0;b[i]=seed>>>24;}return b;};
const box=(x0,y0,z0,x1,y1,z1)=>{const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
 return [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(f=>f.map(i=>p[i]));};
const part=(tris,color)=>({triangles:tris,color,opacity:1});
function sampleModel(){
 return {
  walls:[
   {id:1,name:'Muro exterior',style:'Ladrillo 30',x:3,y:0,z:0,w:6,d:.3,h:2.8,rot:0,level:{name:'PB',elevation:0},layers:[{material:'Revoque',thickness:.02},{material:'Ladrillo hueco',thickness:.26},{material:'Yeso',thickness:.02}],
    openings:[{id:11,kind:'door',styleId:'double-swing',offset:-1.5,w:1.4,h:2.1,sill:0,operation:'hinged',leaves:2,parts:[part(box(.8,-.02,0,2.2,.02,2.1),[136,116,94])]},
     {id:12,kind:'door',styleId:'sliding-door',offset:1.6,w:1.2,h:2.1,sill:0,operation:'sliding',leaves:1,hinge:'right',parts:[part(box(4,-.02,0,5.2,.02,2.1),[136,116,94])]},
     {id:13,kind:'window',styleId:'double-hung',offset:0,w:1.2,h:1.2,sill:.9,operation:'hinged',leaves:2,parts:[part(box(2.4,-.01,.9,3.6,.01,2.1),[77,130,151])]},
     {id:14,kind:'opening',offset:-2.6,w:.4,h:.4,sill:2}]},
   {id:2,name:'Muro lateral',x:6,y:2,z:0,w:4,d:.2,h:2.8,rot:90,level:{name:'PB',elevation:0},
    openings:[{id:21,kind:'window',styleId:'triple',offset:0,w:2,h:1,sill:1,leaves:3,parts:[part(box(5.99,1,1,6.01,3,2),[77,130,151])]}]},
   {id:3,name:'Muro PA',x:3,y:0,z:3,w:6,d:.2,h:2.6,rot:0,level:{name:'PA',elevation:3}}],
  slabs:[
   {id:4,name:'Losa PB',kind:'floor',x:3,y:2,z:-.2,w:6,d:4,h:.2,rot:0,level:{name:'PB',elevation:0},outer:[[-3,-2],[3,-2],[3,2],[-3,2]],holes:[[[-1,-.5],[0,-.5],[0,.5],[-1,.5]]],material:'Hormigón armado'},
   {id:5,name:'Losa PA',kind:'floor',x:3,y:2,z:2.8,w:6,d:4,h:.2,rot:0,level:{name:'PA',elevation:3}},
   {id:6,name:'Techo',kind:'roof',x:3,y:2,z:5.6,w:6.4,d:4.4,h:.15,rot:0,pitch:15,level:{name:'PA',elevation:3},parts:[part([[[0,0,5.6],[6.4,0,7.3],[6.4,4.4,7.3]],[[0,0,5.6],[6.4,4.4,7.3],[0,4.4,5.6]]],[137,147,154])]}],
  others:[
   {id:7,cls:'stair',name:'Escalera recta',level:{name:'PB',elevation:0},parts:[part(box(1,1,0,2,3,.18).concat(box(1,1.3,.18,2,3,.36)),[180,170,160])]},
   {id:8,cls:'railing',name:'Baranda',level:{name:'PB',elevation:0},parts:[part(box(2,1,.9,2.04,3,.95),[90,90,90])]},
   {id:9,cls:'column',name:'Columna',level:{name:'PB',elevation:0},parts:[part(box(5,3,0,5.3,3.3,2.8),[170,170,170])]},
   {id:10,cls:'furniture',name:'Silla 1',level:{name:'PB',elevation:0},parts:[part(box(3,2,0,3.5,2.5,.9),[160,128,94])]},
   {id:15,cls:'plant',name:'Árbol',level:{name:'PB',elevation:0},parts:[part(box(8,8,0,9,9,4),[80,130,70])]}]
 };
}
test('IFC BIM: semantic classes, openings, hosted doors/windows, layers, quantities, levels',()=>{
 const {content,report}=encoder()(sampleModel(),random,{date:'2026-12-03T00:00:00'});
 assert.match(content,/^ISO-10303-21;/);assert.match(content,/FILE_SCHEMA\(\('IFC4'\)\);/);
 for(const cls of ['IFCSITE','IFCBUILDING','IFCWALL','IFCOPENINGELEMENT','IFCRELVOIDSELEMENT','IFCRELFILLSELEMENT','IFCDOOR','IFCWINDOW','IFCSLAB','IFCSTAIR','IFCRAILING','IFCCOLUMN','IFCFURNITURE','IFCGEOGRAPHICELEMENT','IFCMATERIALLAYERSETUSAGE','IFCARBITRARYPROFILEDEFWITHVOIDS','IFCEXTRUDEDAREASOLID','IFCELEMENTQUANTITY','IFCSURFACESTYLE'])
  assert(content.includes(cls+'('),cls);
 assert.equal(report.walls,3);assert.equal(report.openings,5);assert.equal(report.doors,2);assert.equal(report.windows,2);assert.equal(report.slabs,3);
 assert.match(content,/DOUBLE_DOOR_SINGLE_SWING/);assert.match(content,/SLIDING_TO_RIGHT/);assert.match(content,/DOUBLE_PANEL_VERTICAL/);assert.match(content,/TRIPLE_PANEL_VERTICAL/);
 assert.match(content,/\.ROOF\./);assert.equal((content.match(/IFCBUILDINGSTOREY\(/g)||[]).length,2);
 assert.match(content,/'Ladrillo hueco'/);assert.match(content,/Qto_WallBaseQuantities/);
 const again=encoder()(sampleModel(),(()=>{seed=1;return random;})(),{date:'2026-12-03T00:00:00'});assert.equal(typeof again.content,'string');
});
test('IFC BIM: valid for an independent IFC engine (IfcOpenShell) when available',t=>{
 const py=spawnSync('python3',['-c','import ifcopenshell'],{encoding:'utf8'});
 if(py.status!==0){t.skip('ifcopenshell not installed');return;}
 const file=require('node:path').join(require('node:os').tmpdir(),'cad2d3d-bim-test.ifc');
 fs.writeFileSync(file,encoder()(sampleModel(),random).content);
 const script=`
import sys,ifcopenshell,ifcopenshell.validate,ifcopenshell.geom,logging,io,json
f=ifcopenshell.open(sys.argv[1]);log=logging.getLogger('v');buf=io.StringIO();log.addHandler(logging.StreamHandler(buf));log.setLevel(logging.ERROR)
ifcopenshell.validate.validate(f,log);s=ifcopenshell.geom.settings();bad=[]
for p in f.by_type('IfcElement'):
    if p.is_a('IfcOpeningElement'):continue
    try: ifcopenshell.geom.create_shape(s,p)
    except Exception as e: bad.append(p.is_a())
w=[x for x in f.by_type('IfcWall') if x.Name=='Muro exterior'][0]
print(json.dumps({'errors':buf.getvalue().strip(),'bad':bad,'openings':len(w.HasOpenings),'filled':sum(1 for o in w.HasOpenings if o.RelatedOpeningElement.HasFillings),'storeys':[s.Name for s in f.by_type('IfcBuildingStorey')]}))`;
 const r=spawnSync('python3',['-c',script,file],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout.trim().split('\n').pop());
 assert.equal(out.errors,'','schema validation errors: '+out.errors);
 assert.deepEqual(out.bad,[],'every element must produce geometry');
 assert.equal(out.openings,4);assert.equal(out.filled,3);
 assert.deepEqual(out.storeys.sort(),['PA','PB']);
});
function fn(name,end){const a='function '+name+'(',start=source.indexOf(a),stop=source.indexOf(end,start);assert(start>=0&&stop>start,name);return source.slice(start,stop);}
test('IFC BIM: rooms become IfcSpace aggregated to their storey with floor area',()=>{
 const m=sampleModel();m.spaces=[{name:'Living',kind:'living',outer:[[0,0],[5,0],[5,4],[0,4]],z:0,h:2.8,level:{name:'PB',elevation:0}}];
 const {content,report}=encoder()(m,random);
 assert.equal(report.spaces,1);assert.match(content,/IFCSPACE\(/);assert.match(content,/'NetFloorArea',\$,\$,20\.,\$/);
});
test('DXF 3D: one polyface mesh per object on BIM layers with true colour',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext('const CAD3D_DXF_LAYERS='+source.slice(source.indexOf('const CAD3D_DXF_LAYERS=')+'const CAD3D_DXF_LAYERS='.length,source.indexOf(';\nfunction cad3dEncodeDXF3D'))+';\n'+fn('cad3dEncodeDXF3D','function exportIFC(')+';this.enc=cad3dEncodeDXF3D;',ctx);
 const out=ctx.enc([{layer:'Muros',color:[200,200,200],triangles:box(0,0,0,1,.2,2.8)},{layer:'Puertas',color:[136,116,94],triangles:box(.2,0,0,1,.05,2)}]);
 assert.deepEqual([...out.layers],['Muros','Puertas']);assert.equal(out.faces,24);
 assert.equal((out.content.match(/\nPOLYLINE\n/g)||[]).length,2);assert.match(out.content,/\n420\n13158600\n/);
 assert.match(out.content,/\n70\n64\n71\n8\n72\n12\n/);
});
test('OBJ: named objects, shared vertices and an MTL material per colour',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(fn('cad3dEncodeOBJ','function exportOBJ(')+';this.enc=cad3dEncodeOBJ;',ctx);
 const out=ctx.enc([{name:'Muro_1',color:[200,200,200],opacity:1,triangles:box(0,0,0,1,.2,2.8)},{name:'Ventana_1_3',color:[77,130,151],opacity:.4,triangles:box(.2,0,1,.8,.02,2)}],'CAD2D3D.mtl');
 assert.match(out.obj,/^# CAD2D3D OBJ/);assert.match(out.obj,/\no Muro_1\n/);assert.match(out.obj,/\no Ventana_1_3\n/);
 assert.equal((out.obj.match(/\nv /g)||[]).length,16,'8 shared vertices per box');
 assert.match(out.mtl,/newmtl mat_77_130_151_t40\nKd 0\.3020 0\.5098 0\.5922/);assert.match(out.mtl,/\nd 0\.400\n/);
});
