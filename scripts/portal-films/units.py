# Cambiar las cotas de metros a pies y pulgadas. Lo ejecuta film.py.
OUT=f'units-{L}'
import base64
g.goto(B+f'/?mode=3d&stay=1&lang={L}',wait_until='domcontentloaded');g.wait_for_function("window.BlacklineCAD3DCore&&window.BlacklineCAD3DSheet&&window.BlacklinePlan3D",timeout=90000);time.sleep(5)
g.add_style_tag(content='.toast,#toast{opacity:0!important}#cadViewportPanel,.cad-viewport-panel{visibility:hidden!important}')
g.evaluate("d=>{BlacklinePlan3D.read(new File([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],'casa.dxf'))}",base64.b64encode((ROOT/'styles'/'example.dxf').read_bytes()).decode());time.sleep(9)
q=g.locator('.p3ask button',has_text=T('Vano libre','Opening'))
if q.count(): q.first.click();time.sleep(4)
g.evaluate("void BlacklineCAD3DSheet.sheet()");g.wait_for_selector('dialog.foreman',timeout=60000);g.locator('dialog.foreman [data-do=fix]').click();time.sleep(9);g.evaluate("BlacklineCAD3D.close()");time.sleep(3)
def big():
    svg=g.evaluate("CAD2D_CORE.layout.svg({...CAD2D_CORE.layout.options(),style:'mono'})");h=c.new_page();h.set_viewport_size({'width':W*2,'height':round(W*2/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:%dpx!important;height:%dpx!important;display:block}</style>'%(W*2,round(W*2/1.4142))+svg[svg.index('<svg'):]);time.sleep(1.5);m=cv2.imdecode(np.frombuffer(h.screenshot(type='png'),np.uint8),1);h.close();return m
def sheet(BIG,u,v,w):
    k=BIG.shape[1];ww=k*w;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
IM={'m':big()};R.cur=(W*.45,H*.62);R.shot(g);cap(T('Una lámina en metros','A sheet in meters'),T('Cotas, m² y escala 1:50','Dimensions, m² and scale 1:50'));R.hold(2)
R.mark();s=g.locator('#layoutUnits');cap(T('1. Buscá «Unidades»','1. Find “Units”'),T('En la barra de la lámina, y también abajo de todo','In the sheet bar, and also at the bottom of the screen'));x,y=center(s);camto(.8,(x+180,y+190,900));move(g,x,y,.9);R.hold(1.4)
R.mark();cap(T('2. Elegí «Pies y pulgadas»','2. Choose “Feet and inches”'),T('Un solo cambio para todas las cotas del plano','One change for every dimension in the drawing'));R.click=9;s.select_option('ftin');time.sleep(7)
if g.evaluate("!document.getElementById('cad3dLab').hidden"): g.evaluate("BlacklineCAD3D.close()");time.sleep(2)
old=R.img;R.shot(g);fade(old,.5);R.hold(1.6);camto(.6,(W/2,H/2,W));R.hold(.6);IM['ftin']=big();cv2.imwrite(f'/tmp/big-{OUT}.png',IM['ftin'])
for m in ('ft','in'): s.select_option(m);time.sleep(6);IM[m]=big()
R.show=False;A={'m':(.17,.44,.36),'ftin':(.185,.44,.36),'ft':(.185,.44,.36),'in':(.185,.44,.36)}
for m,a,b_ in (('m',T('Metros','Meters'),T('8.60 m, escala 1:50, m²','8.60 m, scale 1:50, m²')),('ftin',T('Pies y pulgadas','Feet and inches'),T('28\'-2 5/8", escala 1/4" = 1\'-0", pies²','28\'-2 5/8", scale 1/4" = 1\'-0", sq ft')),('ft',T('Pies','Feet'),'28.22 ft'),('in',T('Pulgadas','Inches'),'338 5/8"')):
    R.mark();old=R.img;R.img=sheet(IM[m],*A[m]);cap(a,b_);fade(old,.4);R.hold(2.6)
R.mark();old=R.img;R.img=sheet(IM['ftin'],.4,.13,.5);cap(T('También cambian las planillas','The schedules change too'),T('Puertas, ventanas, ambientes y superficies','Doors, windows, rooms and areas'));fade(old,.4);R.hold(2.6)
old=R.img;R.img=sheet(IM['ftin'],.5,.5,1.06);cap(T('Y la hoja pasa a formato ARCH','And the sheet becomes an ARCH size'),T('Para volver, elegí «Metros». Comando: UNIDADESCOTA','To go back, choose “Meters”. Command: DIMUNITS'));fade(old,.4);R.hold(3)
