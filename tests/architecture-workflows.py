"""Run from project root with Python >=3.9, playwright, Chromium and ezdxf.
Local assets only. Exercise the UI, native drawing engines and full worker pipeline.
"""
import io,math,ezdxf
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import os,json
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl'] if os.getenv('NO_WEBGL') else ['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
t=b.new_page(viewport={'width':1250,'height':790})
errors=[]
t.on('pageerror',lambda e:(errors.append(e),print("error",e.message[:130],e.stack[:260])))
t.on('console',lambda e:print('browser',e.text[:170]) if e.type in ['warning','error'] and not e.text.startswith('Failed to load') else None)
def serve(r):
 url=urlparse(r.request.url)
 f=Path(url.path[1:] or "index.html")
 if url.hostname=='127.0.0.1' and f.resolve().is_relative_to(Path.cwd()) and f.is_file():r.fulfill(path=f)
 else:r.abort()
t.route("**/*",serve)
t.goto('http://127.0.0.1:8173/')
t.set_default_timeout(30000)
t.wait_for_function('!!window.BlacklineCAD3D')
def project(records,lights=[]):
 data=dict(format='BLACKLINE-CAD3D-1',records=records,lights=lights)
 return t.evaluate("data=>BlacklineCAD3D.openProjectFile(new File([JSON.stringify(data)],'test.3djson'))",data)
def command3(s):
 field=t.locator('#cad3dCommand')
 field.fill(s)
 field.press("Enter")
def command2(*cmds):
 for c in cmds:t.evaluate("s=>CAD2D_CORE.command(s)",c)
def convert(dxf):
 return t.evaluate("""async text=>{
 const convert=CAD2D_DWG_BATCH.convertLocal;
 const bytes=await convert(new File([text],'drawing.dxf'),'dxf-dwg')
 const out=await convert(new File([bytes],'drawing.dwg'),'dwg-dxf')
 return [new TextDecoder().decode(bytes.slice(0,6)),new TextDecoder().decode(out)]
 }""",dxf)
def draw(e):
 t.evaluate("""entities=>{let s=CAD2D_CORE.state;
 s.entities=entities;s.selected=entities.map(i=>i.id);s.nextId=entities.length+1;
 CAD2D_CORE.updateAll()}""",e)


def audit(txt):
 doc=ezdxf.read(io.StringIO(txt,newline=None))
 report=doc.audit()
 assert not report.errors and not report.fixes, (report.errors,report.fixes)
 assert doc.units==6
 ms=doc.modelspace()
 assert len(ms.query('DIMENSION'))==2
 assert len(ms.query('ARC'))==2
 inserts=sorted(ms.query('INSERT'),key=lambda i:i.dxf.xscale)
 assert [i.dxf.xscale for i in inserts]==[-1,1]
 for i,angle in zip(inserts,[330,30]):
  assert i.dxf.name=='V01' and math.isclose(i.dxf.rotation,angle)
  assert i.get_attrib_text('TAG')=='V-02'
  assert [(e.dxf.layer,e.dxf.lineweight) for e in i.block() if e.dxftype()=='LINE']==[('Frame',9),('Glass',0)]
 data=t.evaluate('s=>CAD2D_CORE.dxf.parse(s)',txt)
 assert [e['text'] for e in data['entities'] if e['type']=='text']==['Año 25 m²']*2
 assert sum(bool(e.get('flipBlockX')) for e in data['entities'])==1
 assert [e['attrs']['TAG'] for e in data['entities'] if e['type']=='blockRef']==['V-02']*2
 assert [(e['layer'],e['width']) for e in data['blocks']['V01']['entities']][:2]==[('Frame',.09),('Glass',0)]

t.evaluate("""()=>{const s=CAD2D_CORE.state;s.unit='m';s.layers.push({id:'Frame',name:'Frame',color:'#bb3333',visible:true,width:.09},{id:'Glass',name:'Glass',color:'#00bbcc',visible:true,width:0});s.blocks.V01={name:'V01',preserveLayers:true,entities:[
{type:'line',a:{x:0,y:0},b:{x:1.5,y:0},layer:'Frame',width:.09},
{type:'line',a:{x:0,y:.04},b:{x:1.5,y:.04},layer:'Glass',width:0},
{type:'text',p:{x:.5,y:.15},text:'V',attdef:{tag:'TAG'},layer:'Frame',h:.13,width:.09}]}}""")
draw([dict(type='blockRef',p=dict(x=2,y=1),blockName='V01',rotation=30,scale=1,layer='0',id=1,attrs={'TAG':'V-02'}),
dict(type='text',p=dict(x=1,y=1),h=.18,rotation=0,layer='Frame',id=2,text='Año 25 m²'),
dict(type='dimension',width=0,a=dict(x=2,y=1),b=dict(x=4,y=1),p=dict(x=3,y=.5),mode='horizontal',style=dict(textHeight=.18,arrow=.1,precision=2),layer='0',id=3),
dict(type='arc',c=dict(x=2,y=3),a0=0,a1=1.57,r=1,layer='0',id=4)])
command2('MI','0,0','0,1','')

assert t.evaluate('CAD2D_CORE.state.entities.length')==8
parts=t.evaluate('CAD2D_CORE.blockChildren(CAD2D_CORE.state.entities[4])')
assert math.isclose(parts[0]['b']['x'],-2-1.5*math.cos(math.pi/6))
assert math.isclose(parts[0]['b']['y'],1.75)
dxf=t.evaluate('CAD2D_CORE.dxf.build()')
audit(dxf)
kind,roundtrip=convert(dxf.replace('AC1015','AC1027'))
assert kind=='AC1027'
audit(roundtrip)
t.evaluate('CAD2D_CORE.undo()')
assert t.evaluate('CAD2D_CORE.state.entities.length')==4
t.evaluate('''()=>{const s=CAD2D_CORE.state;s.selected=[1,2];s.layers.find(l=>l.id==='Frame').locked=true}''')
command2('MIRROR','0,0','0,1','S')
assert t.evaluate('CAD2D_CORE.state.entities.map(e=>e.p?.x)')[:2]==[-2,1]
t.evaluate('CAD2D_CORE.undo()')
assert t.evaluate('CAD2D_CORE.state.entities[0].p.x')==2
draw([])
print('PASS · mirror, locked layer, DXF, binary DWG and independent audit')
t.on('dialog',lambda d:d.accept())
t.evaluate("""window.showSaveFilePicker=async()=>({name:'saved.3djson',createWritable:async()=>({write:async s=>{window.saved=JSON.parse(s)},close:async()=>{}})})""")
def save():
 t.evaluate("window.saved=null")
 command3('SAVE')
 t.wait_for_function("!!window.saved")
 return t.evaluate("window.saved")
def rows():return t.evaluate('BlacklineCAD3D.inventoryRows(true)')
def close(): t.evaluate('BlacklineCAD3D.close()')
def table():return t.evaluate("CAD2D_CORE.state.entities.filter(e=>e.bimTable)")
src=Path('tests/tablein.ifc').read_text().replace('ENDSEC;\nEND-ISO',"""#15=IFCBUILDINGSTOREY('0d12345678901234567890',$,'PB',$,$,#7,$,$,.ELEMENT.,0.);
#16=IFCRELCONTAINEDINSPATIALSTRUCTURE('0e12345678901234567890',$,$,$,(#13,#14),#15);
#17=IFCMATERIAL('Roble',$,$);
#18=IFCRELASSOCIATESMATERIAL('0f12345678901234567890',$,$,$,(#13,#14),#17);
ENDSEC;
END-ISO""")

t.evaluate("src=>BlacklineCAD3D.insertModel(new File([src],'case.ifc'))",src)
before=rows()
assert sorted((r[1],r[2],r[3],r[7]) for r in before)==[('P01','door','PB','Roble'),('V01','window','PB','Roble')]
doc=save()
assert project(doc['records']) and rows()==before
command3('BIMSELECTLEVEL PB')
command3('MIRROR3D Y 2 COPY')
objects=save()['records']
assert len(objects)==4 and len({r['ifcGuid'] for r in objects[:2]})==2
assert all('ifcGuid' not in r and r['ifcStorey']=='PB' and r['y']==4 for r in objects[2:])
assert objects[0]['meshVertices']==doc['records'][0]['meshVertices']
t.keyboard.press('Control+z')
assert rows()==before
close()
command2('TABLEIN')
t.locator('#inventory').click()
t.locator('#apply').click()
original=table()
assert original and any(e.get('text')=='Roble' for e in original)
wall=json.loads(Path('assets/pabellon.3djson').read_text())['records'][5]
wall['x']=3
wall['rot']=25
assert project([wall])
command3('BIMSELECTCLASS Wall')
command3('MIRROR3D X 0 COPY')
a,bm=save()['records']
assert (bm['x'],bm['rot'])==(-3,335)
assert all(x['id']!=y['id'] and x['offset']==-y['offset'] and x['hinge']!=y['hinge'] for x,y in zip(a['openings'],bm['openings']))
assert len(rows())==8
t.keyboard.press('Control+z')
assert len(rows())==4
close()
command2('BIMUPDATE')
new=table()
assert new[0]['a']==original[0]['a']
assert {'Fachada','6.834','1.23012'}.issubset({e.get('text') for e in new})
t.evaluate('CAD2D_CORE.undo()')
assert table()==original
print('PASS · IFC labels, save/reopen, mesh and wall mirrors, schedule, undo')

t.goto('http://127.0.0.1:8173/?mode=3d&example=pabellon')
panel=t.locator('#cad3dRenderPreview')
panel.wait_for()
if os.getenv('NO_WEBGL'):assert t.locator('.cad3dFallback').is_visible()
def brightness():
 t.wait_for_function("document.querySelector('#cad3dRenderPreview figcaption').textContent.startsWith('Listo')",timeout=90000)
 return panel.locator('canvas').evaluate('''c=>{
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let sum=0;
  for(let i=0;i<data.length;i+=4)sum+=data[i]+data[i+1]+data[i+2];
  return sum/(3*c.width*c.height)
 }''')
day=brightness()
panel.locator('[data-night]').click()
lamps=brightness()
panel.locator('[data-lights]').click()
dark=brightness()
assert day>lamps>dark+10,(day,lamps,dark)
with t.expect_download() as download:
 panel.locator('[download]').click()
assert download.value.path().read_bytes()[:8]==bytes.fromhex('89504e470d0a1a0a')
panel.locator('[data-rp-q="3"]').click()
panel.locator('[data-stop]').click()
panel.locator('[data-x]').click()
assert len(rows())==32
assert not errors,errors
print('PASS · progressive tracing, day/night, model lights, PNG and cancel')
b.close()
p.stop()
