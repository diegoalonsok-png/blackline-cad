# Imprimir una lámina: PDF en A0 a escala real y el mismo dibujo en A3. Lo ejecuta film.py.
OUT=f'print-{L}'
c.add_init_script('delete window.showSaveFilePicker;window.showSaveFilePicker=undefined')
g.goto(B+f'/?mode=3d&stay=1&example=casa-patio&lang={L}',wait_until='domcontentloaded');g.wait_for_function("window.BlacklineCAD3DCore?.records.length>5&&window.BlacklineCAD3DSheet",timeout=90000);time.sleep(6)
g.evaluate("BlacklineCAD3DSheet.sheet('A0').then(()=>BlacklineCAD3D.close())");time.sleep(8)
g.add_style_tag(content='#cadViewportPanel,.cad-viewport-panel{visibility:hidden!important}')
import os
pt=lambda s:center(g.locator(s));R.cur=(W*.45,H*.62);R.shot(g);cap(T('Una lámina A0 con plantas, cortes y fachada','An A0 sheet with plans, sections and elevation'),T('En la barra de la lámina elegís todo','Everything is set in the sheet bar'));R.hold(2.4)
R.mark();cap(T('1. «Exportar PDF»','1. “Export PDF”'),T('Sale vectorial, en A0 y a escala exacta','Vector, in A0 and exactly to scale'));camto(.8,(520,350,1040));move(g,*pt('#layoutDownloadPdf'),.9)
with g.expect_download(timeout=90000) as d: click(g)
d.value.save_as(f'/tmp/film-A0-{L}.pdf');R.shot(g);R.hold(2)
R.mark();cap(T('2. Para la mesa: «Tamaño del PDF», A3','2. For the desk: “PDF size”, A3'),T('La hoja entera se reduce y te dice la escala que queda','The whole sheet is reduced and tells you the resulting scale'));move(g,*pt('#layoutPdfSize'),.8);R.click=9;g.select_option('#layoutPdfSize','A3');time.sleep(.4);R.shot(g);R.hold(1.4);move(g,*pt('#layoutDownloadPdf'),.6)
with g.expect_download(timeout=90000) as d: click(g)
d.value.save_as(f'/tmp/film-A3-{L}.pdf');time.sleep(.3);camto(.6,(W/2,H/2,W));R.shot(g);R.hold(2.6)
def pg(n,w):
    subprocess.run(['pdftoppm','-r','100' if n=='A0' else '220','-png','-singlefile',f'/tmp/film-{n}-{L}.pdf',f'/tmp/film-{n}-{L}']);m=cv2.imread(f'/tmp/film-{n}-{L}.png');return cv2.resize(m,(w,round(w*m.shape[0]/m.shape[1])),interpolation=cv2.INTER_AREA)
desk=np.full((int(H*DPR),int(W*DPR),3),(214,210,207),np.uint8);a=pg('A0',1340);b_=pg('A3',474)
def lay(m,x,y): cv2.rectangle(desk,(x+10,y+12),(x+m.shape[1]+10,y+m.shape[0]+12),(178,174,170),-1);desk[y:y+m.shape[0],x:x+m.shape[1]]=m
lay(a,150,200);lay(b_,1650,812)
I=Image.fromarray(desk[...,::-1]);q=ImageDraw.Draw(I);f=font(46,600);f_=font(30,400);q.text((150,110),'A0',font=f,fill=(20,22,26));q.text((225,124),'841 × 1189 mm, 1:50',font=f_,fill=(70,74,80));q.text((1650,722),'A3',font=f,fill=(20,22,26));q.text((1725,736),'297 × 420 mm, 35 %',font=f_,fill=(70,74,80));desk=np.array(I)[...,::-1].copy()
R.mark();R.show=False;old=R.img;R.img=desk;cap(T('El mismo dibujo, dos papeles','The same drawing, two papers'),T('A0 para obra y plotter; A3 para revisar','A0 for the site and the plotter; A3 to review'));fade(old,.5);R.hold(3)
cap(T('Al imprimir, elegí «Tamaño real» o 100 %','When you print, choose “Actual size” or 100 %'),T('Así la escala gráfica mide lo que dice','So the scale bar measures what it says'));R.hold(2.8)
