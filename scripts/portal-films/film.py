"""Graba el flujo real de CAD2D3D en Chrome y arma los videos del portal (camara, cursor y rotulos).

Uso, con el sitio servido en http://localhost:8123 (python3 -m http.server 8123):
    python3 scripts/portal-films/film.py blocks|plans|arq|section|sheets|capataz-puertas|… es|en [--muestra]
    SITIO=http://localhost:8126 cambia el servidor; --muestra guarda un cuadro por segundo en /tmp/muestra-*.jpg en vez del video
Requiere playwright, numpy, opencv y Pillow. Imprime los tiempos de cada capitulo.
Los archivos publicados se comprimen despues a menos de 1,75 MB (limite de tests/portal-pavilion.test.cjs).
"""
import pathlib
HERE=pathlib.Path(__file__).resolve().parent;ROOT=HERE.parents[1]
import sys,time,json,re,math,subprocess,io
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright
KIND,L=sys.argv[1],sys.argv[2];ES=L=='es'
import os;B=os.environ.get('SITIO','http://localhost:8123');W,H=1560,1040;DPR=1.5;OW,OH=1008,672;FPS=24
RF='/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf'
def font(s,w):
    f=ImageFont.truetype(RF,s);f.set_variation_by_axes([w,100] if f.get_variation_axes()[0]['name'] in(b'Weight','Weight') else [100,w]);return f
T=lambda es,en:es if ES else en
class Rec:
    def __init__(s): s.fr=[];s.cam=(W/2,H/2,W);s.cur=(W*.62,H*.55);s.show=True;s.cap=('','');s.img=None;s.click=0;s.marks=[]
    def shot(s,g): s.img=cv2.imdecode(np.frombuffer(g.screenshot(type='jpeg',quality=93),np.uint8),1)
    def put(s): s.fr.append((s.img,s.cam,s.cur,s.show,s.cap,s.click));s.click=max(0,s.click-1)
    def hold(s,sec,g=None,live=False):
        for i in range(round(sec*FPS)):
            if live and i%2==0: s.shot(g)
            s.put()
    def mark(s): s.marks.append(round(len(s.fr)/FPS,2))
E=lambda t:t*t*(3-2*t)
R=Rec()
def move(g,x,y,sec=.7,cam=None,live=False,every=1):
    """mueve el mouse real; cam = destino de camara"""
    n=max(2,round(sec*FPS));x0,y0=R.cur;c0=R.cam
    for i in range(1,n+1):
        t=E(i/n);R.cur=(x0+(x-x0)*t,y0+(y-y0)*t)
        if cam: R.cam=tuple(a+(b-a)*t for a,b in zip(c0,cam))
        if live or i==n: g.mouse.move(*R.cur)
        if (live and i%every==0) or i==n: R.shot(g)
        R.put()
def camto(sec,cam,g=None):
    n=round(sec*FPS);c0=R.cam
    for i in range(1,n+1):
        t=E(i/n);R.cam=tuple(a+(b-a)*t for a,b in zip(c0,cam));R.put()
def fade(old,sec=.35):
    """fundido entre la pantalla anterior y la actual"""
    new=R.img;n=round(sec*FPS)
    for i in range(1,n+1): R.img=cv2.addWeighted(old,1-i/n,new,i/n,0);R.put()
    R.img=new
def click(g): R.click=9;g.mouse.click(*R.cur)
def typ(g,loc,txt):
    for i,ch in enumerate(txt): loc.press_sequentially(ch);R.shot(g);R.put();R.put()
def center(loc): b=loc.bounding_box();return b['x']+b['width']/2,b['y']+b['height']/2
def cap(a,b=''): R.cap=(a,b)
def quiet(g): g.on('pageerror',lambda e:print('ERR',str(e)[:160]));g.on('dialog',lambda d:(print('DLG',d.message[:120]),d.accept()))
def cad(c):
    g=c.new_page();quiet(g);g.goto(B+f'/?mode=workspace&lang={L}',wait_until='domcontentloaded');time.sleep(8);return g
def coords(g):
    """transformacion pantalla<->modelo leida de la barra de estado"""
    r=[]
    for x,y in((300,400),(900,700)):
        g.mouse.move(x,y);time.sleep(.35);t=g.evaluate("[...document.querySelectorAll('footer,div,span')].map(e=>e.children.length<3?e.textContent:'').find(t=>/^\\s*X:\\s*-?[\\d.,]+\\s+Y:/.test(t))")
        v=[float(q.replace(',','.')) for q in re.findall(r'-?\d+[.,]\d+',t)][:2];r.append((x,y,*v))
    (a,b,u,v),(a2,b2,u2,v2)=r;k=(a2-a)/(u2-u);ky=(b2-b)/(v2-v);return lambda X,Y:(a+(X-u)*k,b+(Y-v)*ky)
def wheel(g,x,y,steps,film=True,d=-1,sec=.045):
    g.mouse.move(x,y);R.cur=(x,y)
    for i in range(steps):
        g.mouse.wheel(0,d*100);time.sleep(sec)
        if film: R.shot(g);R.put();R.put();R.put()
def compose(out):
    test='--muestra' in sys.argv;fr=R.fr[::FPS] if test else R.fr;f1,f2,f3=font(23,600),font(14,400),None
    cur=Image.new('RGBA',(120,160),(0,0,0,0));d=ImageDraw.Draw(cur);P=[(8,6),(8,112),(33,88),(50,128),(68,120),(51,81),(86,81)]
    d.polygon(P,fill=(255,255,255,255));d.line(P+[P[0]],fill=(15,18,22,255),width=7,joint='curve');cur=cur.resize((30,40),Image.LANCZOS);C=np.array(cur)
    caps={}
    def chip(c):
        if c in caps: return caps[c]
        w=int(max(f1.getlength(c[0]),f2.getlength(c[1])))+36;h=66 if c[1] else 46
        m=Image.new('RGBA',(w*2,h*2),(0,0,0,0));ImageDraw.Draw(m).rounded_rectangle((0,0,w*2-1,h*2-1),22,fill=(13,17,23,236),outline=(70,80,92,255),width=2);m=m.resize((w,h),Image.LANCZOS)
        d=ImageDraw.Draw(m);d.text((18,9),c[0],font=f1,fill=(245,247,250,255))
        if c[1]: d.text((18,40),c[1],font=f2,fill=(172,184,196,255))
        caps[c]=np.array(m);return caps[c]
    def over(im,A,x,y,a=1.):
        h,w=A.shape[:2];x,y=int(round(x)),int(round(y));x0,y0=max(0,x),max(0,y);x1,y1=min(OW,x+w),min(OH,y+h)
        if x1<=x0 or y1<=y0:return
        S=A[y0-y:y1-y,x0-x:x1-x];al=S[...,3:4].astype(np.float32)/255*a;im[y0:y1,x0:x1]=(im[y0:y1,x0:x1]*(1-al)+S[...,2::-1]*al).astype(np.uint8)
    ff=None if test else subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{OW}x{OH}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','slow','-crf','24','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE)
    last=None;age=99
    for i,(im,(cx,cy,w),(mx,my),sh,cp,ck) in enumerate(fr):
        h=w*OH/OW;cx=min(max(cx,w/2),W-w/2);cy=min(max(cy,h/2),H-h/2);s=OW/w
        M=np.float32([[s/DPR,0,(w/2-cx)*s],[0,s/DPR,(h/2-cy)*s]])
        if s/DPR<1:
            x0,y0=int((cx-w/2)*DPR),int((cy-h/2)*DPR);cr=im[y0:y0+int(h*DPR)+1,x0:x0+int(w*DPR)+1];o=cv2.resize(cr,(OW,OH),interpolation=cv2.INTER_AREA)
        else:o=cv2.warpAffine(im,M,(OW,OH),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        X,Y=(mx-cx+w/2)*s,(my-cy+h/2)*s
        if ck: 
            t=1-ck/9;ov=o.copy();cv2.circle(ov,(int(X),int(Y)),int(8+26*t),(255,190,90),3,cv2.LINE_AA);o=cv2.addWeighted(ov,1-t,o,t,0)
        if sh: over(o,C,X-2,Y-2)
        if cp!=last: last=cp;age=0
        age+=1
        if cp[0]: over(o,chip(cp),18,OH-18-chip(cp).shape[0],min(1,age/7))
        if test: cv2.imwrite(f'/tmp/muestra-{KIND}-{L}-{i:02d}.jpg',o)
        else: ff.stdin.write(o.tobytes())
    if ff: ff.stdin.close();ff.wait()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--force-color-profile=srgb'])
    c=b.new_context(viewport={'width':W,'height':H},device_scale_factor=DPR,locale='es-AR' if ES else 'en-US')
    c.add_init_script(f"localStorage.setItem('cad2d-alias-language','{L}');localStorage.setItem('cad2d-ui-language','{L}');localStorage.setItem('cad2d-arqbar-size-v1','[660,42]');"
     "if(location.pathname.startsWith('/blocks')||location.pathname.startsWith('/plans'))addEventListener('DOMContentLoaded',()=>{const s=document.getElementById('status'),f=()=>{for(const e of document.querySelectorAll('p,small,span,div'))if(!e.children.length&&/^(Colecciones no disponibles|Unavailable collections)/.test(e.textContent))e.textContent=''};f();setInterval(f,60)});")
    g=cad(c)
    exec(open(HERE/f'{KIND}.py').read())
    b.close()
import os
out=str(ROOT/f"portal/media/{globals().get('OUT',f'insert-{KIND}-{L}')}.mp4");compose(out);print(KIND,L,len(R.fr)/FPS,'s',os.path.getsize(out)//1024 if os.path.exists(out) else 0,'KB marcas',R.marks)
