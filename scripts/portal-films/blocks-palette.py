"""Real 2D block placement from the editor's native right-side architectural palette.
Executed by film.py with its genuine browser capture, cursor and bilingual captions.
The public house remains unchanged except for the single editable block inserted by click.
"""
# Keep the shared renderer usable on a clean CI machine without the optional Roboto VF.
if not pathlib.Path(RF).exists():
    def font(size, weight):
        return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if weight >= 600 else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',size)

g.set_input_files('#fileInput',str(ROOT/'examples/plantas/casa-dos-plantas.dxf'))
g.wait_for_function("window.CAD2D_CORE?.state?.entities?.length >= 100",timeout=60000)
g.locator('#arqPanelSearch').wait_for(state='visible',timeout=40000)
time.sleep(.8)
before=g.evaluate("""()=>CAD2D_CORE.state.entities.map(e=>e.id)""")
base_refs=g.evaluate("""()=>CAD2D_CORE.state.entities.filter(e=>e.type==='blockRef').length""")
assert len(before)>=100
def xy(x,y):
    return tuple(g.evaluate("""([x,y])=>{const p=CAD2D_CORE.screen({x,y}),c=CAD2D_CORE.canvas.getBoundingClientRect();return [p.x+c.left,p.y+c.top]}""",[x,y]))
def cvrect():
    return g.evaluate("""()=>{const r=CAD2D_CORE.canvas.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}""")
def scale():
    return g.evaluate("CAD2D_CORE.state.view.scale")

g.locator('#zoomExtents').click();time.sleep(.5)
R.cur=(W*.50,H*.42);R.cam=(W/2,H/2,W);R.shot(g)
cap(T('Bloques 2D dentro de tu plano','2D blocks inside your drawing'),T('Vivienda de ejemplo · dibujo editable','Example house · editable drawing'))
R.hold(1.6);R.mark()
# Search from the actual sidebar - do not produce a substitute drawing.
s=g.locator('#arqPanelSearch')
s.scroll_into_view_if_needed();time.sleep(.25);R.shot(g)
x,y=center(s)
cap(T('1 · Buscá el bloque 2D','1 · Find a 2D block'),T('Galería de bloques a la derecha','Block gallery on the right'))
move(g,x,y,.85,(W*.62,H*.52,1210));click(g);s.fill('');typ(g,s,'sof')
g.locator('#arqPanelGrid .arq-card').first.wait_for(state='visible',timeout=30000)
candidate=g.evaluate("""()=>[...document.querySelectorAll('#arqPanelGrid .arq-card')].map(b=>CAD2D_ARQ_LIBRARY.library.find(x=>x.id===b.dataset.arq)).find(x=>x&&!x.pro&&!x.paidOnly&&!x.dxfPlan&&/sof/i.test(x.name))?.id""")
assert candidate,'the visible results must include a free native sofa block'
card=g.locator('#arqPanelGrid .arq-card[data-arq="'+candidate+'"]')
card.scroll_into_view_if_needed();time.sleep(.3);R.shot(g);R.hold(1.0)
x,y=center(card)
cap(T('2 · Elegí la miniatura','2 · Choose the thumbnail'),T('Sofá · bloque editable','Sofa · editable block'))
R.mark();move(g,x,y,.85,(W*.66,H*.55,1110));click(g)
g.wait_for_function("CAD2D_CORE.state.tool==='insertBlock'",timeout=40000)
time.sleep(.3);R.shot(g);R.hold(.8)
# Target is the public example's gallery/living area, the same position used by
# the earlier actual Blocks tutorial. Real mouse placement, no entity injection.
X,Y=16.6,10.65
x,y=xy(X,Y);a=cvrect()
assert a['x']+20<x<a['x']+a['w']-20 and a['y']+20<y<a['y']+a['h']-20,(x,y,a)
# Zoom in via the actual mouse wheel around the chosen gallery location.
cap(T('3 · Ubicalo en la planta','3 · Place it on the plan'),T('Clic en el espacio de trabajo, a escala real','Click in model space, at real scale'))
R.mark();move(g,x,y,.9,(a['x']+a['w']/2,a['y']+a['h']/2,min(W,1350)),live=True,every=2)
for _ in range(12):
    if abs(xy(X+1,Y)[0]-xy(X,Y)[0])>=48:break
    wheel(g,x,y,1,film=True);time.sleep(.08);x,y=xy(X,Y)
x,y=xy(X,Y);a=cvrect()
assert a['x']+20<x<a['x']+a['w']-20 and a['y']+20<y<a['y']+a['h']-20,(x,y,a)
g.mouse.move(x,y);R.cur=(x,y);R.shot(g);R.hold(.5);click(g)
g.wait_for_function("""n=>CAD2D_CORE.state.entities.filter(e=>e.type==='blockRef').length===n+1""",arg=base_refs,timeout=30000)
after=g.evaluate("""prior=>{const S=CAD2D_CORE.state,A=S.entities.filter(e=>!prior.includes(e.id)),r=A[0];return {count:S.entities.length,added:A.length,type:r?.type,block:r?.blockName,p:r?.p,scale:r?.scale,definition:S.blocks[r?.blockName]?.entities?.length,previousRetained:prior.every(id=>S.entities.some(e=>e.id===id)),units:S.unit}}""",before)
assert after['added']==1 and after['type']=='blockRef' and after['definition']>=4 and after['previousRetained'] and after['scale']==1,after
assert abs(after['p']['x']-X)<.4 and abs(after['p']['y']-Y)<.4,after
print('ACTUAL NATIVE BLOCK INSERTION',L,json.dumps(after,ensure_ascii=False),candidate)
time.sleep(.3);R.shot(g);R.hold(.7)
g.keyboard.press('Escape');g.mouse.move(x+80,y+75);R.cur=(x+80,y+75);time.sleep(.3);R.shot(g)
cap(T('Listo · el bloque quedó en el dibujo','Done · the block is in the drawing'),T('Geometría CAD editable, no una imagen','Editable CAD geometry, not an image'))
R.mark();camto(.8,(x,y,920));R.hold(2.0);camto(.8,(a['x']+a['w']/2,a['y']+a['h']/2,1250));R.hold(1.0)
