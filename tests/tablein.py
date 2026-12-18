"""Run from repo root with Python, playwright, openpyxl and Chromium."""
import os,tempfile
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
t=b.new_page()
t.on('pageerror',lambda e:print('error',str(e)[:160]))
from pathlib import Path
from urllib.parse import urlparse
def serve(r):
 f=Path(urlparse(r.request.url).path[1:] or "index.html")
 if urlparse(r.request.url).hostname=='127.0.0.1' and f.resolve().is_relative_to(Path.cwd()) and f.is_file():r.fulfill(path=f)
 else:r.abort()
t.route("**/*",serve)
t.goto('http://127.0.0.1:8173/')
t.wait_for_timeout(800)
t.set_default_timeout(10000)
assert t.locator('[data-bl-mac-command="cmd:TABLEIN"]').count()
t.evaluate('CAD2D_CORE.command("TABLEIN")')
import openpyxl
w=openpyxl.Workbook()
s=w.create_sheet('Puertas')
s.append(['Puerta','Ancho'])
s.append(['P01',0.912345])
tmp=tempfile.TemporaryDirectory()
book=Path(tmp.name)/'test.xlsx'
w.save(book)
f=t.locator('#cadInsertData input[type=file]')
f.set_input_files(book)
t.locator('#sheet').select_option(index=1)
t.wait_for_function('document.querySelector("#cadInsertData table").textContent.includes("0.912345")')
print(t.locator('#cadInsertData table').inner_text())
t.locator('#apply').click()
assert t.evaluate('CAD2D_CORE.state.entities.length')==10
t.evaluate('CAD2D_CORE.undo()')
assert t.evaluate('CAD2D_CORE.state.entities.length')==0
for name,src,expect in [('test.csv','A;B\n"P;01";0,80','P;01'),('test.txt','Habitación, 1\nDormitorio','Habitación, 1'),('test.tsv','A\tB\nV01\t100','V01')]:
 t.evaluate('CAD2D_CORE.command("TABLEIN")')
 f.set_input_files(dict(name=name,mimeType='text/plain',buffer=src.encode()))
 t.wait_for_function('!document.querySelector("#apply").disabled')
 print(t.locator('#cadInsertData table').inner_text())
 assert expect in t.locator('#cadInsertData table').inner_text()
 t.locator('#cadInsertData button').first.click()
t.on('dialog',lambda d:(print('ALERT',d.message),d.dismiss()))
t.evaluate('CAD2D_CORE.command("BIMIN")')
f.set_input_files('tests/tablein.ifc')
t.locator('#category').select_option('door')
t.locator('#apply').click()
t.wait_for_function('BlacklineCAD3D.inventoryRows().length===1')
print(t.evaluate('BlacklineCAD3D.inventoryRows()'))
assert [r[1] for r in t.evaluate('BlacklineCAD3D.inventoryRows()')]==['P01']
t.evaluate('BlacklineCAD3D.close()')
t.evaluate('CAD2D_CORE.command("TABLEIN")')
t.locator('#inventory').click()
print(t.locator('#cadInsertData table').inner_text())
t.locator('#apply').click()
assert t.evaluate('CAD2D_CORE.state.entities.some(e=>e.text==="0.9")')
t.evaluate('CAD2D_CORE.command("TABLEIN")')
f.set_input_files('tests/tablein.ifc')
t.locator('#apply').click()
t.wait_for_function('BlacklineCAD3D.inventoryRows().length===3')
print(t.evaluate('BlacklineCAD3D.inventoryRows()'))
assert len(t.evaluate('BlacklineCAD3D.inventoryRows()'))==3
import base64,zipfile
def drop(target,paths):
 files=[[p.name,base64.b64encode(p.read_bytes()).decode()] for p in paths]
 t.evaluate("""([target,files])=>{
 const dt=new DataTransfer();
 for(const [name,data] of files)dt.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],name));
 const el=target?document.querySelector(target):CAD2D_CORE.canvas;
 const r=el.getBoundingClientRect();
 for(const type of ['dragenter','dragover','drop'])el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,clientX:r.left+100,clientY:r.top+80,dataTransfer:dt}));
 }""",[target,files])
t.evaluate('BlacklineCAD3D.close()')
t.evaluate('CAD2D_CORE.command("TABLEIN")')
panel=t.locator('#cadInsertData')
assert panel.bounding_box()['width']<=356
count=t.evaluate('CAD2D_CORE.state.entities.length')
drop('#pick',[book])
t.wait_for_function('!document.querySelector("#cadInsertData")')
assert t.evaluate('CAD2D_CORE.state.entities.length')==count+10
drop(None,[book])
t.wait_for_function('!document.querySelector("#cadInsertData")')
assert t.evaluate('CAD2D_CORE.state.entities.length')==count+20
ifc=Path('tests/tablein.ifc')
compressed=Path(tmp.name)/'sample.ifczip'
with zipfile.ZipFile(compressed,'w',compression=zipfile.ZIP_DEFLATED) as z:z.write(ifc,'sample.ifc')
drop(None,[compressed])
t.wait_for_function('BlacklineCAD3D.inventoryRows().length===5')
drop('#cad3dLab .view',[ifc,compressed])
t.wait_for_function('BlacklineCAD3D.inventoryRows().length===9')
t.evaluate('BlacklineCAD3D.close()')
t.evaluate('CAD2D_CORE.command("TABLEIN")')
drop('#pick',[ifc])
t.wait_for_function('BlacklineCAD3D.inventoryRows().length===11')
assert not panel.count()
print('PASS file drops · 2D, 3D, dialog, multiple IFC and IFCZIP')
b.close()
