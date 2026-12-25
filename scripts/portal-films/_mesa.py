# Piezas comunes de los videos del capataz: abrir una planta en el CAD, tocar el casco, aplicar.
import gzip,tempfile,os
def dxf(code,name,edit=None):
    t=gzip.open(ROOT/'assets'/'arq-tipologias'/'v1'/f'{code}.dxf.gz').read().decode();t=edit(t) if edit else t;f=os.path.join(tempfile.mkdtemp(),name);open(f,'w').write(t);return f
def abrir(code,name,edit=None):
    g.set_input_files('#fileInput',dxf(code,name,edit));time.sleep(6);print('objetos',g.evaluate("CAD2D_CORE.state.entities.length"));g.evaluate("document.getElementById('zoomExtents')?.click()");time.sleep(1.5)
    g.add_style_tag(content='#cadViewportPanel,.cad-viewport-panel{visibility:hidden!important}')
def casco():
    b=g.locator('[data-quick=foreman],[data-id=foreman],[data-key=foreman]').first
    if not b.count(): b=g.locator('button[title*="Capataz"]:visible').last
    move(g,*center(b),.8);R.hold(.3);click(g);g.wait_for_selector('dialog.fmn[open]',timeout=60000);time.sleep(2.2);old=R.img;R.shot(g);fade(old)
def todas(): return g.locator('dialog.fmn button',has_text=T('Corregir las','Fix all')).first
def aplicar():
    b=g.locator('dialog.fmn .fmnF button.main');move(g,*center(b),.7);old=R.img;click(g);time.sleep(1.6);R.shot(g);fade(old)
