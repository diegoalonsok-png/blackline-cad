"""Plot the saved DXFs as monochrome A4 sheets at 1:100 and fit-to-view previews."""
from pathlib import Path
from math import pi, sin, cos, ceil, floor
from io import BytesIO
import sys,json
import ezdxf
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4,landscape
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
import fitz
from PIL import Image
from collection import OUT
from plans import PENS

def plot(row,mode,proofs):
    key=row['id']
    doc=ezdxf.readfile(OUT/(key+'.dxf'))
    m=doc.modelspace()
    paper=mode=='paper'
    dark=mode=='dark'
    size=landscape(A4)
    buf=BytesIO()
    c=Canvas(buf,pagesize=size,invariant=1)
    c.setTitle('Blackline · '+row['name']+' · 1:100')
    c.setAuthor('Blackline CAD')
    c.setLineCap(1);c.setLineJoin(1)
    ink='#181d21' if not dark else '#FFFFFF'
    if dark:
        c.setFillColor(HexColor('#2d3338'));c.rect(0,0,*size,fill=1,stroke=0)
    if paper:
        c.setFillColor(HexColor('#121e28'))
        c.setFont('Helvetica-Bold',11)
        c.drawString(16*mm,193*mm,'BLACKLINE   /   PATIO')
        c.setFont('Helvetica',8)
        c.drawRightString(281*mm,193*mm,'ARQUITECTURA     /     PLANTA BAJA     /     A.0'+str(row['dorms']+1))
        c.setStrokeColor(HexColor('#62717b'));c.setLineWidth(.17*mm)
        for y in [188,30]:c.line(16*mm,y*mm,281*mm,y*mm)
        c.setFont('Helvetica-Bold',14);c.drawString(16*mm,21*mm,row['name'])
        c.setFont('Helvetica',8)
        area=f"{row['area']:g}".replace('.',',')
        c.drawString(16*mm,15*mm,area+' m² cubiertos     /     Anteproyecto     /     Verificar medidas antes de ejecutar')
        c.setFont('Helvetica-Bold',10);c.drawString(152*mm,21*mm,'1:100   ·   A4')
        c.setFont('Helvetica',8);c.drawString(152*mm,15*mm,'Imprimir al 100 %')
        for i in range(5):
            c.rect((231+10*i)*mm,17*mm,10*mm,1.65*mm,stroke=1,fill=int(i%2==0))
        for i in [0,1,2,5]:c.drawCentredString((231+10*i)*mm,21*mm,str(i)+(' m' if i==5 else ''))
    left,bottom=-1.35,(-4.19 if key=='patio-jacaranda' else -1.32)
    right=max(row['w']+.99,13 if key=='patio-sauce' else 0)
    top=row['d']+1.05
    scale=10*mm
    ox,oy=size[0]/2-(left+right)*scale/2,109*mm-(bottom+top)*scale/2
    c.translate(ox,oy);c.scale(scale,scale)
    def pen(layer):
        color,lw=PENS[layer]
        if paper:
            color=('#969696' if layer in ('HATCH_PISOS','HATCH_TERRAZAS') else '#000000')
        elif not dark:
            color={'PUERTAS':'#925122','PUERTAS_HOJA':'#925122','VENTANAS':'#246687','VENTANAS_VIDRIO':'#246687',
                   'MOBILIARIO':'#344959','COCINA':'#785734','SANITARIOS':'#0d6670','PLACARES':'#566444',
                   'EXTERIOR':'#557354','COTAS':'#43596b','HATCH_MUROS':'#192630','HATCH_PISOS':'#c2cacf',
                   'HATCH_TERRAZAS':'#b4c0b2'}.get(layer,ink)
        else:color='#'+color
        c.setStrokeColor(HexColor(color));c.setFillColor(HexColor(color))
        c.setLineWidth(lw/1000 if paper else max(lw/820,.007 if layer.startswith('HATCH') else .012))
    def path(pts,closed=False,fill=False):
        p=c.beginPath()
        p.moveTo(pts[0][0],pts[0][1])
        for v in pts[1:]:p.lineTo(v[0],v[1])
        if closed:p.close()
        c.drawPath(p,stroke=int(not fill),fill=int(fill))
    def draw(e,base=None):
        layer=e.dxf.layer if e.dxf.layer!='0' else base
        t=e.dxftype()
        if t=='INSERT':
            for v in e.virtual_entities():draw(v,layer)
            return
        pen(layer)
        if t=='LWPOLYLINE':path(e.get_points('xy'),e.closed)
        elif t=='CIRCLE':c.circle(*tuple(e.dxf.center)[:2],e.dxf.radius)
        elif t=='ARC':path(list(e.flattening(.00025)))
        elif t=='LINE':path([e.dxf.start,e.dxf.end])
        elif t=='HATCH':
            if mode=='bare':return
            pts=e.paths[0].vertices
            if layer=='HATCH_MUROS':
                path(pts,True,True)
                return
            x0,y0=pts[0][:2];x1,y1=pts[2][:2]
            step=.15 if layer=='HATCH_TERRAZAS' else .6
            for i in range(ceil(y0/step),floor(y1/step)+1):c.line(x0,i*step,x1,i*step)
            if layer=='HATCH_PISOS':
                for i in range(ceil(x0/step),floor(x1/step)+1):c.line(i*step,y0,i*step,y1)
        elif t=='TEXT':
            x,y,_=e.dxf.align_point
            c.setFont('Helvetica-Bold',.20)
            c.drawCentredString(x,y-.064,e.dxf.text)
        elif t=='DIMENSION':
            p1,p2=e.dxf.defpoint2,e.dxf.defpoint3
            vert=abs(p2.x-p1.x)<.01
            base=e.dxf.defpoint
            u,v,axis=(p1.y,p2.y,base.x) if vert else (p1.x,p2.x,base.y)
            initial=p1.x if vert else p1.y
            def xy(a,b):return (b,a) if vert else (a,b)
            sign=1 if axis>initial else -1
            path([xy(u-.10,axis),xy(v+.10,axis)])
            for pt in (u,v):
                path([xy(pt,initial+sign*.055),xy(pt,axis+sign*.115)])
                path([xy(pt-.067,axis-.067),xy(pt+.067,axis+.067)])
            c.saveState()
            c.translate(*xy((u+v)/2,axis))
            if vert:c.rotate(90)
            c.setFont('Helvetica',.204)
            c.drawCentredString(0,.071,('%0.2f'%(v-u)).replace('.',','))
            c.restoreState()
        else:raise ValueError(t)
    for e in sorted(m,key=lambda e:0 if e.dxftype()=='HATCH' else 1):draw(e)
    c.showPage();c.save()
    data=buf.getvalue()
    if paper:(OUT/(key+'.pdf')).write_bytes(data)
    pdf=fitz.open(stream=data,filetype='pdf')
    clip=fitz.Rect(ox+left*scale,size[1]-oy-top*scale,ox+right*scale,size[1]-oy-bottom*scale)
    if paper:
        assert not pdf[0].get_images()
        assert len(pdf[0].get_drawings())>100
    pix=pdf[0].get_pixmap(clip=clip,matrix=fitz.Matrix(4,4))
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    if mode=='light':
        im.thumbnail((1820,1530));im.save(OUT/(key+'.webp'),quality=94,method=6)
    elif proofs:im.save(proofs/(key+'-'+mode+'.png'))


if __name__=='__main__':
    proofs=Path(sys.argv[1]) if len(sys.argv)>1 else None
    if proofs:proofs.mkdir(exist_ok=True)
    for row in json.loads((OUT/'plans.json').read_text()):
        for mode in (['paper','light','dark','bare'] if proofs else ['paper','light']):
            plot(row,mode,proofs)
