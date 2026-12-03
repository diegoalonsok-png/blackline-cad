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
function bimExtrasModel(){
 const m=sampleModel();
 m.others=m.others.filter(o=>o.cls!=='stair'&&o.cls!=='column');
 m.stairs=[{id:30,name:'Escalera en L',style:'stair-l',level:{name:'PB',elevation:0},layout:'l',risers:16,rise:.175,going:.26,width:1.1,height:2.8,railHeight:.95,props:{FireRating:'F30'},
  flights:[{risers:8,parts:[part(box(0,5,0,2.08,6.1,1.4),[170,176,181])]},{risers:8,parts:[part(box(2.08,6.1,1.4,3.18,8.18,2.8),[170,176,181])]}],
  landings:[part(box(2.08,5,1.2,3.18,6.1,1.4),[170,176,181])],rails:[part(box(0,4.97,1.4,2.08,5.01,2.35),[157,169,178])]}];
 m.others.push({id:40,cls:'column',name:'Columna',level:{name:'PB',elevation:0},props:{FireRating:'F120'},parts:[part(box(0,0,0,.3,.3,3),[170,170,170])],solid:{kind:'rect',x:-1,y:-1,z:0,rot:0,w:.3,d:.3,h:3}},
  {id:41,cls:'beam',name:'Viga',level:{name:'PB',elevation:0},parts:[part(box(0,0,0,1,1,1),[170,170,170])],solid:{kind:'rect',x:2,y:-1,z:2.55,rot:30,w:6,d:.2,h:.45}},
  {id:42,cls:'column',name:'Columna circular',level:{name:'PB',elevation:0},parts:[part(box(0,0,0,1,1,1),[170,170,170])],solid:{kind:'circle',x:6,y:-1,z:0,rot:0,r:.15,h:3}},
  {id:43,cls:'proxy',name:'Mesada',level:{name:'PB',elevation:0},parts:[part(box(0,0,0,1,1,1),[200,200,200])],solid:{kind:'poly',x:12,y:0,z:0,rot:0,pts:[[0,0],[1.2,0],[1.2,.6],[0,.6]],h:.9}});
 m.walls[0].props={FireRating:'F60',AcousticRating:'Rw 48 dB',ThermalTransmittance:1.35};
 return m;
}
test('IFC BIM: stairs decompose into flights, landing and handrail; structure is parametric SweptSolid',t=>{
 const {content,report}=encoder()(bimExtrasModel(),random,{date:'2026-12-03T00:00:00'});
 assert.match(content,/IFCSTAIR\('[^']+',\$,'Escalera en L'.*\.QUARTER_TURN_STAIR\.\)/);
 assert.equal((content.match(/IFCSTAIRFLIGHT\(/g)||[]).length,2);assert.match(content,/IFCSTAIRFLIGHT\(.*,8,8,0\.175,0\.26,\.STRAIGHT\.\)/);
 assert.match(content,/\.LANDING\.\)/);assert.match(content,/Pset_RailingCommon/);assert.match(content,/'FireRating',\$,IFCLABEL\('F30'\)/);
 assert.equal(report.stairFlights,2);assert.equal(report.parametric,4);
 assert.match(content,/IFCCIRCLEPROFILEDEF/);assert.match(content,/Qto_BeamBaseQuantities/);assert.match(content,/'LoadBearing',\$,IFCBOOLEAN\(\.T\.\)/);
 assert.match(content,/'ThermalTransmittance',\$,IFCREAL\(1\.35\)/);
 const py=spawnSync('python3',['-c','import ifcopenshell'],{encoding:'utf8'});
 if(py.status!==0){t.skip('ifcopenshell not installed');return;}
 const file=require('node:path').join(require('node:os').tmpdir(),'cad2d3d-bim-extras-test.ifc');fs.writeFileSync(file,content);
 const script=`
import sys,json,ifcopenshell,ifcopenshell.validate,ifcopenshell.geom,logging,io
import ifcopenshell.util.element as ue
f=ifcopenshell.open(sys.argv[1]);log=logging.getLogger('x');buf=io.StringIO();log.addHandler(logging.StreamHandler(buf));log.setLevel(logging.ERROR)
ifcopenshell.validate.validate(f,log);s=ifcopenshell.geom.settings();bad=0
for p in f.by_type('IfcProduct'):
  if p.Representation:
    try: ifcopenshell.geom.create_shape(s,p)
    except Exception: bad+=1
st=f.by_type('IfcStair')[0];kids=[k.is_a() for r in st.IsDecomposedBy for k in r.RelatedObjects]
beam=f.by_type('IfcBeam')[0];w=ifcopenshell.geom.settings();w.set('use-world-coords',True);sh=ifcopenshell.geom.create_shape(w,beam);v=sh.geometry.verts;xs=v[0::3];ys=v[1::3];zs=v[2::3]
print(json.dumps({'errors':len([l for l in buf.getvalue().splitlines() if l.strip()]),'bad':bad,'kids':sorted(kids),'stairContained':bool(st.ContainedInStructure),
 'kidsContained':any(k.ContainedInStructure for r in st.IsDecomposedBy for k in r.RelatedObjects),'beamLen':round(((max(xs)-min(xs))**2+(max(ys)-min(ys))**2)**.5,2),'beamH':round(max(zs)-min(zs),3),
 'col':ue.get_psets(f.by_type('IfcColumn')[0]).get('Pset_ColumnCommon',{}).get('FireRating')}))`;
 const r=spawnSync('python3',['-c',script,file],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
 const out=JSON.parse(r.stdout.trim().split('\n').pop());
 assert.equal(out.errors,0);assert.equal(out.bad,0);assert.deepEqual(out.kids,['IfcRailing','IfcSlab','IfcStairFlight','IfcStairFlight']);
 assert.equal(out.stairContained,true);assert.equal(out.kidsContained,false);assert.equal(out.col,'F120');
 assert.equal(out.beamH,.45);assert.ok(Math.abs(out.beamLen-Math.hypot(6*Math.cos(Math.PI/6)+.2*Math.sin(Math.PI/6),6*Math.sin(Math.PI/6)+.2*Math.cos(Math.PI/6)))<.01,'beam length along its axis: '+out.beamLen);
});
test('Cómputo CSV: semicolon separated, decimal comma, totals, BOM for spreadsheets',()=>{
 const a='function cad3dScheduleCSV(data){',st=source.indexOf(a),en=source.indexOf('function cad3dExportSchedule(){',st);
 const ctx={};vm.createContext(ctx);vm.runInContext(source.slice(st,en),ctx);
 const csv=ctx.cad3dScheduleCSV({rows:[{cap:'Muros',item:'Muro "A"; norte',level:'PB',detail:'L 3.65',qty:10.2251,unit:'m² neto'}],totals:[{cap:'Muros',unit:'m² neto',qty:10.2251}]});
 assert.ok(csv.startsWith('﻿Capítulo;Elemento;Nivel;Detalle;Cantidad;Unidad\r\n'));
 assert.match(csv,/Muros;"Muro ""A""; norte";PB;L 3\.65;10,225;m² neto/);assert.match(csv,/Muros;Total;;;10,225;m² neto/);
});
