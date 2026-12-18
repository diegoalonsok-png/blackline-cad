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
b.close()
