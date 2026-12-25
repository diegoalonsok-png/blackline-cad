# De pies y pulgadas a metros y m². Lo ejecuta film.py.
OUT=f'metric-{L}'
import base64
c.add_init_script("if(!sessionStorage.getItem('u0')){sessionStorage.setItem('u0','1');localStorage.setItem('blackline-dim-units','in')}")
g.goto(B+f'/?mode=3d&stay=1&lang={L}',wait_until='domcontentloaded');g.wait_for_function("window.BlacklineCAD3DCore&&window.BlacklineCAD3DSheet&&window.BlacklinePlan3D",timeout=90000);time.sleep(5)
g.add_style_tag(content='.toast,#toast{opacity:0!important}#cadViewportPanel,.cad-viewport-panel{visibility:hidden!important}')
g.evaluate("cadDimUnits('in',{sheet:false})")
g.evaluate("d=>{BlacklinePlan3D.read(new File([Uint8Array.from(atob(d),c=>c.charCodeAt(0))],'casa.dxf'))}",base64.b64encode((ROOT/'styles'/'example.dxf').read_bytes()).decode());time.sleep(9)
q=g.locator('.p3ask button',has_text=T('Vano libre','Opening'))
if q.count(): q.first.click();time.sleep(4)
g.evaluate("void BlacklineCAD3DSheet.sheet()");g.wait_for_selector('dialog.foreman',timeout=60000);g.locator('dialog.foreman [data-do=fix]').click();time.sleep(9);g.evaluate("BlacklineCAD3D.close()");time.sleep(3)
def big():
    svg=g.evaluate("CAD2D_CORE.layout.svg({...CAD2D_CORE.layout.options(),style:'mono'})");h=c.new_page();h.set_viewport_size({'width':W*2,'height':round(W*2/1.4142)});h.set_content('<style>body{margin:0;background:#fff}svg{width:%dpx!important;height:%dpx!important;display:block}</style>'%(W*2,round(W*2/1.4142))+svg[svg.index('<svg'):]);time.sleep(1.5);m=cv2.imdecode(np.frombuffer(h.screenshot(type='png'),np.uint8),1);h.close();return m
def sheet(BIG,u,v,w):
    k=BIG.shape[1];ww=k*w;M=np.float32([[W*DPR/ww,0,W*DPR/2-u*k*W*DPR/ww],[0,W*DPR/ww,H*DPR/2-v*BIG.shape[0]*W*DPR/ww]]);return cv2.warpAffine(BIG,M,(int(W*DPR),int(H*DPR)),flags=cv2.INTER_AREA if ww>W*DPR else cv2.INTER_CUBIC,borderValue=(255,255,255))
A=big();R.cur=(W*.45,H*.62);R.shot(g);cap(T('Una lámina en pulgadas y pies²','A sheet in inches and square feet'),T('Así llega un plano de Estados Unidos','The way a U.S. drawing arrives'));R.hold(1.8);desk=R.img
R.show=False;old=R.img;R.img=sheet(A,.185,.44,.36);cap(T('La casa mide 338 5/8"','The house measures 338 5/8"'),T('Y 809 pies²','And 809 sq ft'));fade(old,.4);R.hold(2.4);old=R.img;R.img=desk;R.show=True;fade(old,.4)
R.mark();s=g.locator('#layoutUnits');cap(T('1. Buscá «Unidades»','1. Find “Units”'),T('En la barra de la lámina','In the sheet bar'));x,y=center(s);camto(.8,(x+180,y+190,900));move(g,x,y,.9);R.hold(1.1)
R.mark();cap(T('2. Elegí «Metros»','2. Choose “Meters”'),T('Un cambio para todo el plano','One change for the whole drawing'));R.click=9;s.select_option('m');time.sleep(8)
if g.evaluate("!document.getElementById('cad3dLab').hidden"): g.evaluate("BlacklineCAD3D.close()");time.sleep(2)
old=R.img;R.shot(g);fade(old,.5);R.hold(1.6);camto(.6,(W/2,H/2,W));R.hold(.5);Z=big();cv2.imwrite(f'/tmp/big-{OUT}.png',Z)
R.mark();R.show=False;old=R.img;R.img=sheet(Z,.17,.44,.36);cap(T('Las cotas, en metros','Dimensions in meters'),T('338 5/8" pasa a 8.60 m, a escala 1:50','338 5/8" becomes 8.60 m, at scale 1:50'));fade(old,.4);R.hold(3)
R.mark();old=R.img;R.img=sheet(A,.41,.13,.32);cap(T('Las superficies, antes','Areas, before'),T('En pies²','In square feet'));fade(old,.4);R.hold(2);old=R.img;R.img=sheet(Z,.475,.12,.3);cap(T('Y ahora, en m²','And now, in m²'),T('Cada ambiente, las aberturas y el total: 75,18 m²','Every room, the openings and the total: 75.18 m²'));fade(old,.5);R.hold(3)
old=R.img;R.img=sheet(Z,.5,.5,1.04);cap(T('La hoja vuelve a formato A','The sheet goes back to an A size'),T('El modelo no cambia de medida: cambia cómo se lee','The model keeps its size: only the reading changes'));fade(old,.4);R.hold(3)
