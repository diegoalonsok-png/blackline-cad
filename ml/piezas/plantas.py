"""Blackline · plantas sintéticas para enseñar a reconocer muebles, artefactos y puertas (1 ene 2027).
Todo el material es propio: piezas dibujadas acá, las del taller de bloques y la biblioteca de Blackline. No usa imágenes de terceros.
Cada escena sale como (imagen, muros, piezas) a 3 cm por píxel, con el trazo, el piso y la suciedad de una imagen de internet."""
import json,math,random,os
import numpy as np,cv2
CL=['bed2','bed','sofa','sofal','armchair','chair','stool','table','round','coffee','desk','nightstand','wardrobe','wc','bidet','basin','tub','shower','hob','sink','fridge','washer','car','plant','tree','rug','sunbed','console','billiard','piano','grill','bike','door','person','stairs','elevator','bar']
CL=CL[:];ID={c:i for i,c in enumerate(CL)}
PX=.03;R=random.Random()
U=lambda a,b:R.uniform(a,b)
P=lambda p:R.random()<p
# ---- trazos: (puntos Nx2, cerrado, peso 0 fino 1 medio 2 grueso)
def box(x0,y0,x1,y1,r=0,w=1):
    if r<=0: return (np.array([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],float),1,w)
    r=min(r,(x1-x0)/2,(y1-y0)/2);a=[]
    for cx,cy,t in ((x1-r,y0+r,-90),(x1-r,y1-r,0),(x0+r,y1-r,90),(x0+r,y0+r,180)):
        for k in range(5):
            q=math.radians(t+k*22.5);a.append((cx+r*math.cos(q),cy+r*math.sin(q)))
    return (np.array(a),1,w)
def ell(cx,cy,a,b=None,w=1,t0=0,t1=360,n=28,sq=2.0):
    b=a if b is None else b;t=np.radians(np.linspace(t0,t1,n));c,s=np.cos(t),np.sin(t)
    return (np.stack([cx+a*np.sign(c)*np.abs(c)**(2/sq),cy+b*np.sign(s)*np.abs(s)**(2/sq)],1),1 if t1-t0>=360 else 0,w)
def ln(*p,w=1): return (np.array(p,float),0,w)
def wob(cx,cy,a,b,k=7,amp=.08,w=1,n=48):
    t=np.linspace(0,2*np.pi,n,endpoint=False);f=1+sum(amp/(i+1)*np.sin((i+2)*t+U(0,6.3)) for i in range(3));return (np.stack([cx+a*f*np.cos(t),cy+b*f*np.sin(t)],1),1,w)
def pillow(x,y,w,h,a=0):
    s=R.random();q=box(-w/2,-h/2,w/2,h/2,.25*h if s<.6 else 0,0)[0]
    if s>.8: q=wob(0,0,w/2,h/2,amp=.05)[0]
    c,d=math.cos(a),math.sin(a);return (np.stack([x+q[:,0]*c-q[:,1]*d,y+q[:,0]*d+q[:,1]*c],1),1,0)
# ---- piezas propias. Origen al centro, respaldo hacia +y.
def g_bed(two=True):
    w=U(1.35,2.0) if two else U(.8,1.1);d=U(1.88,2.2);L=[box(-w/2,-d/2,w/2,d/2,U(0,.12)*(P(.6)),1)];top=d/2
    if P(.5): top-=U(.05,.14);L.append(ln((-w/2,top),(w/2,top)))
    ph=U(.3,.5);n=2 if two else 1;pw=w/n*U(.72,.92)
    for i in range(n):
        x=(i-(n-1)/2)*w/n;L.append(pillow(x,top-ph/2-.05,pw,ph,U(-.06,.06)))
        if P(.3): L.append(pillow(x+U(-.05,.05),top-ph-.1,pw*.8,ph*.8,U(-.1,.1)))
    if P(.25): L.append(pillow(0,top-ph-.16,.45,.3))
    y=top-ph-U(.08,.3)
    s=R.random()
    if s<.35: L.append(ln((-w/2,y),(w/2,y)));L.append(ln((-w/2,y-U(.1,.3)),(w/2,y-U(.1,.3)))) if P(.5) else 0
    elif s<.7:
        k=U(.3,.8);sg=R.choice((-1,1));L+=[ln((-w/2,y),(w/2,y)),ln((sg*(w/2-k),y),(sg*w/2,y-k)),ln((sg*(w/2-k),y),(sg*(w/2-k*.9),y-k*.8),(sg*w/2,y-k))]
    elif s<.85: L.append(wob(0,-.1,w*.48,d*.3,amp=.04,w=0))
    if P(.2): L+=[ln((-w/2,-d/2+.5),(w/2,-d/2+.5),w=0),ln((-w/2,-d/2+.15),(w/2,-d/2+.15),w=0)]
    if P(.15):
        for i in range(R.randint(4,12)): v=-d/2+.1+i*.12;L.append(ln((-w/2,v),(w/2,v),w=0)) if v<y else 0
    return w,d,L
def g_sofa(n=None):
    n=n or R.choice((2,2,3,3,3,4));a=U(.1,.24)*(P(.88));w=n*U(.55,.8)+2*a;d=U(.72,1.02);b=U(.14,.28);r=U(0,.12)*(P(.6));L=[box(-w/2,-d/2,w/2,d/2,r)]
    if P(.9): L.append(ln((-w/2+a*P(.5),d/2-b),(w/2-a*P(.5),d/2-b)))
    if a and P(.9): L+=[ln((-w/2+a,-d/2),(-w/2+a,d/2-b)),ln((w/2-a,-d/2),(w/2-a,d/2-b))]
    m=R.random()
    for i in range(n):
        x0=-w/2+a+(w-2*a)*i/n;x1=-w/2+a+(w-2*a)*(i+1)/n
        if m<.55: L.append(box(x0+.01,-d/2+.01,x1-.01,d/2-b-.01,.05,0))
        elif m<.85 and i: L.append(ln((x0,-d/2),(x0,d/2-b)))
        if P(.35): L.append(box(x0+.03,d/2-b-.16,x1-.03,d/2-b+.02,.05,0))
    for _ in range(R.choice((0,0,1,2,3))): L.append(pillow(R.choice((-1,1))*(w/2-a-.2)+U(-.05,.05),d/2-b-U(.1,.3),.4,.28,U(-.9,.9)))
    return w,d,L
def g_sofal():
    w=U(2.2,3.3);d=U(.8,1.0);e=U(1.45,2.4);s=R.choice((-1,1));b=.2;q=[(-w/2,e/2),(w/2,e/2),(w/2,e/2-d),(-w/2+d,e/2-d),(-w/2+d,-e/2),(-w/2,-e/2)];L=[(np.array(q),1,1),ln((-w/2+b,-e/2+.0),(-w/2+b,e/2-b),(w/2,e/2-b))]
    for i in range(1,R.randint(3,4)): x=-w/2+d+(w-d)*i/3.2;L.append(ln((x,e/2-b),(x,e/2-d)))
    if P(.6):L.append(ln((-w/2+b,e/2-d),(-w/2+d,e/2-d)))
    if P(.5):L.append(box(w/2-.18,e/2-d,w/2,e/2))
    for _ in range(R.choice((0,1,2))): L.append(pillow(U(-w/2+.4,w/2-.3),e/2-b-.15,.4,.28,U(-.6,.6)))
    return w,e,[(p*np.array([s,1]),c,k) for p,c,k in L]
def g_arm():
    w=U(.68,1.0);d=w*U(.88,1.08);s=R.random();L=[]
    if s<.3: a=U(.1,.18);L=[box(-w/2,-d/2,w/2,d/2,U(0,.14)),box(-w/2+a,-d/2+.0,w/2-a,d/2-a*1.2,.06,0)]
    elif s<.6: L=[wob(0,0,w/2,d/2,amp=.035),ell(0,-d*.06,w*.36,d*.38,0,-215,35)]
    elif s<.8: L=[ell(0,0,w/2,d/2,sq=U(2,3.6)),ell(0,-.04,w*.34,d*.36,0,sq=U(2,3))]
    else: L=[ell(0,0,w/2,d/2,1,-30,210),ln((w/2*.87,-d/4),(w*.3,-d/2),(-w*.3,-d/2),(-w/2*.87,-d/4)),ell(0,0,w*.36,d*.36,0,-20,200)]
    if P(.25):L.append(pillow(0,d*.12,.42,.25,U(-.3,.3)))
    return w,d,L
def g_chair():
    w=U(.38,.56);d=w*U(.92,1.15);s=R.random();b=U(.03,.09);L=[]
    if s<.3: L=[box(-w/2,-d/2,w/2,d/2,U(0,.1)),ln((-w/2,d/2-b),(w/2,d/2-b))]
    elif s<.5: L=[(np.array([(-w*.42,-d/2),(w*.42,-d/2),(w/2,d/2-b),(-w/2,d/2-b)]),1,1),box(-w/2,d/2-b,w/2,d/2,b/3,2 if P(.5) else 1)]
    elif s<.68: L=[box(-w*.45,-d/2,w*.45,d*.36,.08),ell(0,d*.1,w/2,d*.4,1,20,160),ell(0,d*.1,w/2+.0,d*.33,0,20,160)]
    elif s<.82: L=[ell(0,-.02,w*.44,d*.44),ell(0,0,w/2,d/2,1,15,165)]
    elif s<.92: L=[box(-w*.42,-d/2,w*.42,d*.38,.05),box(-w/2,d*.42,w/2,d/2,0,2)]
    else: L=[box(-w/2,-d/2,w/2,d/2,.14)]
    if P(.12):L+=[box(-w/2-.05,-d*.3,-w/2,d*.3,.02),box(w/2,-d*.3,w/2+.05,d*.3,.02)]
    return w,d,L
def g_stool(): 
    r=U(.16,.24)
    if P(.75): return 2*r,2*r,[ell(0,0,r)]+([ell(0,0,r*U(.5,.85),w=0)] if P(.5) else [])
    return 2*r,2*r,[box(-r,-r,r,r,.05)]
def deco(w,d):
    L=[]
    for _ in range(R.choice((0,0,0,1,1,2,3))):
        x,y=U(-w*.3,w*.3),U(-d*.25,d*.25);L.append(ell(x,y,U(.05,.14),w=0) if P(.7) else box(x-.12,y-.09,x+.12,y+.09,0,0))
    return L
def g_table(w=None,d=None):
    w=w or U(1.0,2.8);d=d or U(.7,1.15);s=R.random();r=U(.03,.2)*(P(.5))
    if s<.86: L=[box(-w/2,-d/2,w/2,d/2,r)]+([box(-w/2+.05,-d/2+.05,w/2-.05,d/2-.05,r,0)] if P(.25) else [])
    else: L=[ell(0,0,w/2,d/2,sq=U(2,4))]
    if P(.15):
        for i in range(1,5):y=-d/2+d*i/5;L.append(ln((-w/2,y),(w/2,y),w=0))
    return w,d,L+deco(w,d)
def g_round(r=None):
    r=r or U(.42,.85);return 2*r,2*r,[ell(0,0,r)]+([ell(0,0,r-.05,w=0)] if P(.3) else [])+deco(r,r)
def g_coffee():
    s=R.random()
    if s<.45: w,d=U(.8,1.4),U(.45,.8);return w,d,[box(-w/2,-d/2,w/2,d/2,U(0,.15)*(P(.5)))]+([box(-w/2+.05,-d/2+.05,w/2-.05,d/2-.05,0,0)] if P(.35) else [])+deco(w,d)
    if s<.8: r=U(.3,.52);return 2*r,2*r,[ell(0,0,r)]+([ell(0,0,r*.85,w=0)] if P(.3) else [])+deco(r,r)
    w,d=U(.8,1.3),U(.5,.8);return w,d,[wob(0,0,w/2,d/2,amp=.07)]
def g_desk():
    w,d=(U(.95,1.8) if P(.75) else U(1.8,2.6)),U(.48,.8);L=[box(-w/2,-d/2,w/2,d/2)]
    if P(.6): m=U(.4,.6);x=U(-.2,.2);L+=[box(x-m/2,d/2-.22,x+m/2,d/2-.12,0,0)];L+= [box(x-.2,-.12,x+.2,.02,.02,0)] if P(.6) else []
    if P(.35): L.append(box(-w*.35,-.12,-w*.35+.3,.1,0,0))
    if P(.3): L.append(ell(U(.2,w/2-.1),U(-.1,.1),.04,w=0))
    return w,d,L
def g_night():
    w=U(.36,.62);d=w*U(.75,1.05);L=[box(-w/2,-d/2,w/2,d/2)]
    if P(.6): r=U(.08,.15);L.append(ell(0,0,r,w=0));L.append(ell(0,0,r*.45,w=0)) if P(.5) else 0
    if P(.25): L+=[ln((-.17,0),(.17,0),w=0),ln((0,-.17),(0,.17),w=0)]
    return w,d,L
def g_ward(w=None):
    w=w or (U(.9,3.6) if P(.8) else U(.5,1.2));d=U(.3,.68) if P(.3) else U(.5,.68);s=R.random();L=[box(-w/2,-d/2,w/2,d/2)] if P(.85) else [ln((-w/2,-d/2),(w/2,-d/2))]
    if s<.62:
        L.append(ln((-w/2,0),(w/2,0),w=0)) if P(.9) else 0;x=-w/2+U(.05,.15);st=U(.05,.14)
        while x<w/2-.05:
            a=U(-.07,.07)*(P(.6));h=d*U(.34,.43);L.append(ln((x-a,-h),(x+a,h),w=0));x+=st*U(.7,1.4)
    elif s<.82:
        n=max(1,round(w/U(.45,.9)))
        for i in range(n):
            a,b=-w/2+w*i/n,-w/2+w*(i+1)/n;L+=[ln((a,-d/2),(b,d/2),w=0),ln((a,d/2),(b,-d/2),w=0)]+([ln((b,-d/2),(b,d/2))] if i<n-1 else [])
    else:
        n=max(2,round(w/.6));L+=[ln((-w/2+w*i/n,-d/2),(-w/2+w*i/n,d/2)) for i in range(1,n)]
    if P(.2): L.append(ln((-w/2,-d/2+.05),(w/2,-d/2+.05)))
    return w,d,L
def g_wc():
    w=U(.34,.42);d=U(.55,.74);t=U(.12,.2);s=R.random();L=[]
    if s<.75: L.append(box(-w/2,d/2-t,w/2,d/2,U(0,.05)))
    e=d-t if s<.75 else d;cy=-d/2+e/2;k=U(2,3);hw=w*U(.42,.5)
    if P(.6): L.append(ell(0,cy,hw,e/2,sq=k))
    else: L.append((np.vstack([[[-hw,cy+e/2],[-hw,cy]],ell(0,cy,hw,e/2,1,180,360)[0],[[hw,cy],[hw,cy+e/2]]]),1,1))
    if P(.75): L.append(ell(0,cy-.01,hw*.72,e*.36,0,sq=k))
    if P(.3): L.append(ell(0,d/2-t/2,.02,w=0))
    return w,d,L
def g_bidet():
    w=U(.34,.4);d=U(.5,.62);k=U(2,3.4);L=[ell(0,0,w/2,d/2,sq=k) if P(.6) else (np.vstack([[[-w/2,d/2],[-w/2,0]],ell(0,0,w/2,d/2,1,180,360)[0],[[w/2,0],[w/2,d/2]]]),1,1)]
    if P(.85):L.append(ell(0,-.03,w*.34,d*.34,0))
    L+=[ell(0,d*.36,.018,w=0),ell(0,-.05,.02,w=0)]
    return w,d,L
def tap(x,y,l=.12): return [ln((x,y),(x,y-l),w=0)]+([ell(x,y,.015,w=0)] if P(.5) else [])
def g_basin():
    w=U(.42,1.1);d=U(.36,.56);s=R.random();L=[]
    if s<.8: L.append(box(-w/2,-d/2,w/2,d/2,U(0,.06)))
    bw=min(w*.44,U(.18,.28));bd=min(d*.42,U(.13,.21));L.append(ell(0,-.02,bw,bd,0 if s<.8 else 1,sq=2 if P(.5) else U(3,8)))
    if s>=.8: w,d=2*bw,2*bd+.04
    L+=tap(0,d/2-.04,d*.3) if P(.75) else []
    if P(.5): L.append(ell(0,-.02,.018,w=0))
    return w,d,L
def g_tub():
    if P(.35): # exenta, ovalada
        w=U(1.4,1.85);d=U(.68,.9);L=[wob(0,0,w/2,d/2,amp=U(.01,.05))]+([ell(0,0,w/2-.07,d/2-.07,0)] if P(.5) else [])+[ell(U(-.5,.5)*w*.7,0,.025,w=0)]
        if P(.6): L.append(ln((w*.3,d*.5),(w*.36,d*.2),w=0))
        return w,d,L
    w=U(1.35,1.85);d=U(.66,.88);k=U(.05,.1);L=[box(-w/2,-d/2,w/2,d/2,U(0,.06)),box(-w/2+k,-d/2+k,w/2-k,d/2-k,U(.08,.32),0)]
    L+=[ell(-w/2+k+.16,0,.025,w=0)] if P(.8) else []
    return w,d,L
def g_shower():
    w=U(.72,1.7);d=U(.72,1.05);s=R.random();L=[box(-w/2,-d/2,w/2,d/2)]
    if s<.35: L+=[ln((-w/2,-d/2),(w/2,d/2),w=0),ln((-w/2,d/2),(w/2,-d/2),w=0)]+([ell(0,0,.04,w=0)] if P(.6) else [])
    elif s<.6: L+=[box(-w/2+.05,-d/2+.05,w/2-.05,d/2-.05,.06,0),ell(U(-.1,.1),U(-.1,.1),.035,w=0)]
    else: L+=[ln((0,d/2),(0,d/2-.3),w=0),ell(0,d/2-.38,U(.07,.13),w=0)]+([ell(0,-.1,.03,w=0)] if P(.4) else [])
    return w,d,L
def g_hob():
    w=U(.5,.82);d=U(.46,.62);L=[box(-w/2,-d/2,w/2,d/2,U(0,.04))];n=R.choice((4,4,4,4,5,2));X=[(-.25,.22),(.25,.22),(-.25,-.22),(.25,-.22),(0,0)][:n] if n!=2 else [(0,.22),(0,-.22)];r0=U(.05,.1)
    for x,y in X:
        r=r0*U(.8,1.2);L.append(ell(x*w,y*d,r,w=0))
        if P(.6):L.append(ell(x*w,y*d,r*.5,w=0))
        if P(.15):L+=[ln((x*w-r,y*d),(x*w+r,y*d),w=0),ln((x*w,y*d-r),(x*w,y*d+r),w=0)]
    if P(.3):L.append(ln((-w/2,-d/2+.06),(w/2,-d/2+.06),w=0))
    return w,d,L
def g_sink():
    n=R.choice((1,1,1,2));dr=P(.55);w=n*U(.36,.46)+(U(.3,.45) if dr else 0)+.06;d=U(.38,.52);L=[box(-w/2,-d/2,w/2,d/2,U(0,.06))] if P(.85) else [];x=-w/2+.03;sg=R.choice((-1,1));bw=.4
    for i in range(n): L.append(box(x,-d/2+.04,x+bw-.03,d/2-.07,U(.01,.09),0));L.append(ell(x+bw/2,-.02,.025,w=0)) if P(.7) else 0;x+=bw
    if dr:
        for i in range(R.randint(4,7)): y=-d/2+.08+i*.055;L.append(ln((x+.03,y),(w/2-.03,y),w=0)) if y<d/2-.06 else 0
    L+=tap(-w/2+.03+n*bw/2-.02,d/2-.04,d*.35) if P(.75) else []
    return w,d,[(p*np.array([sg,1]),c,k) for p,c,k in L]
def g_fridge():
    w=U(.58,.95);d=U(.58,.75);L=[box(-w/2,-d/2,w/2,d/2)];s=R.random()
    L.append(ln((-w/2,-d/2+.06),(w/2,-d/2+.06))) if s<.75 else 0
    if s>.5: L+=[ln((-w/2,-d/2+.06),(w/2,d/2),w=0)]+([ln((w/2,-d/2+.06),(-w/2,d/2),w=0)] if P(.5) else [])
    if P(.35): L.append(ln((-w/2+.03,-d/2-.03),(w/2-.03,-d/2-.03),w=2))
    if P(.25): L.append(ln((0,-d/2),(0,-d/2+.06)))
    return w,d,L
def g_washer():
    w=U(.52,.66);d=w*U(.9,1.05);L=[box(-w/2,-d/2,w/2,d/2,U(0,.05))];s=R.random()
    if s<.6: L+=[ell(0,-.03,w*.34,w=0)]+([ell(0,-.03,w*.26,w=0)] if P(.5) else [])
    elif s<.85: L+=[box(-w*.36,-d*.38,w*.36,d*.22,.08,0),ell(0,-d*.08,.05,w=0)]
    L.append(ln((-w/2,d/2-.11),(w/2,d/2-.11),w=0)) if P(.65) else 0
    return w,d,L
def g_car():
    w=U(4.1,4.9);d=U(1.7,1.95);h=d/2;L=[ell(0,0,w/2,h,sq=U(4,6)),box(-w*.24,-h*.66,w*.12,h*.66,.12,0)]
    L+=[ln((w*.12,-h*.66),(w*.22,-h*.78),(w*.25,0),(w*.22,h*.78),(w*.12,h*.66),w=0),ln((-w*.24,-h*.66),(-w*.33,-h*.74),(-w*.35,0),(-w*.33,h*.74),(-w*.24,h*.66),w=0)]
    if P(.7): L+=[ln((w*.22,-h*.78),(w*.47,-h*.6),w=0),ln((w*.22,h*.78),(w*.47,h*.6),w=0)]
    if P(.7): L+=[box(w*.17,h*.95,w*.21,h*1.1,.02,0),box(w*.17,-h*1.1,w*.21,-h*.95,.02,0)]
    q=[(p[:,::-1].copy(),c,k) for p,c,k in L];return d,w,q
def g_plant(r=None):
    r=r or U(.2,.42);s=R.random();L=[]
    if s<.5:
        n=R.randint(6,13);o=U(0,6)
        for i in range(n):
            a=o+i*2*math.pi/n+U(-.15,.15);l=r*U(.75,1.05);q=l*U(.14,.26);c,d=math.cos(a),math.sin(a);B=np.array([(0,0),(l*.35,q),(l*.7,q*.7),(l,0),(l*.7,-q*.7),(l*.35,-q)]);L.append((np.stack([B[:,0]*c-B[:,1]*d,B[:,0]*d+B[:,1]*c],1),1,0));L.append(ln((0,0),(l*c,l*d),w=0)) if P(.5) else 0
    elif s<.75: L=[ell(0,0,r*U(.5,.7))]+[ln((0,0),(r*math.cos(a),r*math.sin(a)),w=0) for a in np.linspace(0,6.28,R.randint(7,15))]
    else: L=[wob(0,0,r,r,amp=.16),wob(0,0,r*.6,r*.6,amp=.16,w=0),ell(0,0,r*.15,w=0)]
    return 2*r,2*r,L
def scrib(r,n):
    L=[]
    for _ in range(n):
        a,q=U(0,6.28),r*math.sqrt(U(0,1));L.append(wob(q*math.cos(a),q*math.sin(a),r*U(.1,.24),r*U(.1,.24),amp=.25,w=0,n=16))
    return L
def g_tree(r=None):
    r=r or U(.7,2.6);s=R.random()
    if s<.3: return 2*r,2*r,scrib(r*.86,R.randint(16,46))
    if s<.5: return 2*r,2*r,[wob(0,0,r,r,amp=.07),ell(0,0,r*.05)]+[ln((0,0),(r*.9*math.cos(a),r*.9*math.sin(a)),w=0) for a in np.linspace(0,6.28,R.randint(5,16))]
    if s<.65: return 2*r,2*r,[ell(0,0,r),ell(0,0,r*.05)]+([ell(0,0,r*.8,w=0)] if P(.4) else [])
    def br(x,y,a,l,k):
        L=[];n=R.randint(2,3)
        for i in range(n):
            b=a+(i-(n-1)/2)*U(.5,.9);q=l*U(.6,1);X,Y=x+q*math.cos(b),y+q*math.sin(b);L.append(ln((x,y),(X,Y),w=0))
            L+=br(X,Y,b,l*.68,k-1) if k>1 else ([ell(X,Y,U(.04,.1)*r,w=0)] if P(.5) else [])
        return L
    L=[]
    for i in range(R.randint(4,6)):L+=br(0,0,i*1.25+U(-.2,.2),r*.42,3)
    return 2*r,2*r,L
def g_rug():
    w,d=U(1.5,3.6),U(1.1,2.6);s=R.random()
    if s<.15: r=min(w,d)/2;return 2*r,2*r,[ell(0,0,r)]
    L=[box(-w/2,-d/2,w/2,d/2,0,0)]+([box(-w/2+.1,-d/2+.1,w/2-.1,d/2-.1,0,0)] if P(.4) else [])
    if P(.35): L+=[ln((x,sy*d/2),(x,sy*(d/2+.06)),w=0) for x in np.arange(-w/2,w/2,.08) for sy in(-1,1)]
    return w,d,L
def g_sunbed():
    if P(.4):
        w,d=U(.6,.85),U(1.75,2.15);L=[box(-w/2,-d/2,w/2,d/2,U(.08,.25)) if P(.6) else wob(0,0,w/2,d/2,amp=.03)];y=d/2-U(.5,.85);L.append(ln((-w/2,y),(-w*.1,y+U(-.04,.04)),(w/2,y)));L+=[ln((U(-w*.4,0),v),(U(0,w*.4),v+U(-.15,.15)),w=0) for v in (U(-d*.4,-d*.2),U(-d*.1,y),U(y,d/2-.1))]
        if P(.5): L.append(pillow(0,d/2-.2,w*.8,.26,U(-.1,.1)))
        return w,d,L
    w,d=U(.58,.8),U(1.75,2.1);L=[box(-w/2,-d/2,w/2,d/2,U(0,.14))];y=d/2-U(.45,.8);L.append(ln((-w/2,y),(w/2,y)))
    if P(.5): L.append(pillow(0,d/2-.18,w*.75,.22))
    if P(.35): L+=[ln((-w/2,v),(w/2,v),w=0) for v in np.arange(-d/2+.1,y,U(.08,.2))]
    return w,d,L
def g_console():
    w,d=U(1.0,2.4),U(.3,.5);L=[box(-w/2,-d/2,w/2,d/2)];s=R.random()
    if s<.4: m=U(.5,.8)*w;L.append(box(-m/2,-.05,m/2,.03,0,0))
    elif s<.6: m=w*.35;L+=[ln((-m,-.08),(m,.08),w=0),ln((-m,.08),(m,-.08),w=0)]
    elif s<.8:
        x=-w/2+.05
        while x<w/2-.1: L.append(box(x,-d*.35,x+.05,d*U(.1,.35),0,0));x+=U(.05,.15)
    else: n=R.randint(2,4);L+=[ln((-w/2+w*i/n,-d/2),(-w/2+w*i/n,d/2),w=0) for i in range(1,n)]
    return w,d,L
def g_grill():
    w,d=U(.8,1.5),U(.5,.7);L=[box(-w/2,-d/2,w/2,d/2),box(-w*.4,-d*.36,w*.2,d*.36,0,0)]+[ln((x,-d*.36),(x,d*.36),w=0) for x in np.arange(-w*.4,w*.2,.05)];return w,d,L
def g_pool():
    w,d=U(1.2,1.5),U(2.2,2.8);L=[box(-w/2,-d/2,w/2,d/2,.05),box(-w/2+.1,-d/2+.1,w/2-.1,d/2-.1,0,0)]
    for x in(-1,1):
        for y in(-1,0,1): L.append(ell(x*(w/2-.09),y*(d/2-.09),.05,w=0))
    if P(.5):L+=[ell(U(-.3,.3),U(-.6,.6),.03,w=0) for _ in range(R.randint(3,9))]+[ln((-.1,-.5),(.15,.5),w=0)]
    return w,d,L
def g_person():
    w,d=U(.5,.8),U(.45,1.2);L=[wob(0,0,w*.48,min(d*.3,.2),amp=.1),wob(U(-.05,.05),U(-.02,.1),.11,.12,amp=.05)]
    for s_ in(-1,1):
        x=s_*w*.4;L.append(ln((x,0),(x+s_*U(-.05,.1),-U(.1,.3)),(x-s_*U(0,.2),-U(.25,.42))));L.append(ln((x*.8,-.04),(x*.8+s_*U(-.05,.05),-U(.1,.25)),(x*.5,-U(.2,.35))))
    if d>.75: L+=[ln((s_*.08,-.1),(s_*U(.05,.25),-d*.5),(s_*U(0,.2),-d*.72)) for s_ in(-1,1)]+[ln((s_*.18,-.1),(s_*U(.2,.35),-d*.48),(s_*U(.1,.3),-d*.72)) for s_ in(-1,1)]
    q=np.concatenate([p for p,_,_ in L]);c=(q.max(0)+q.min(0))/2;z=q.max(0)-q.min(0);return z[0],z[1],[(p-c,a,b) for p,a,b in L]
def g_stairs():
    w,n=U(.75,1.5),R.randint(5,17);t=U(.24,.31);d=n*t;L=[ln((-w/2,-d/2+i*t),(w/2,-d/2+i*t),w=-1 if P(.1) else 0) for i in range(n+1)]
    if P(.8): L+=[ln((-w/2,-d/2),(-w/2,d/2)),ln((w/2,-d/2),(w/2,d/2))]
    if P(.7): L+=[ln((0,-d/2+.1),(0,d/2-.1),w=0),ln((-.09,d/2-.25),(0,d/2-.1),(.09,d/2-.25),w=0)]
    if P(.3): y=U(-d*.2,d*.2);L.append(ln((-w/2-.05,y-.2),(w/2+.05,y+.2)))
    return w,d,L
def g_elev():
    w,d=U(1.1,2.1),U(1.1,2.3);L=[box(-w/2,-d/2,w/2,d/2)];k=U(0,.14);s_=R.random()
    L+=[box(-w/2+k,-d/2+k,w/2-k,d/2-k,0,0)] if k>.05 else []
    if s_<.85: L+=[ln((-w/2+k,-d/2+k),(w/2-k,d/2-k),w=0),ln((-w/2+k,d/2-k),(w/2-k,-d/2+k),w=0)]
    L+=[ln((-w*.3,-d/2-.04),(w*.3,-d/2-.04)),ln((0,-d/2-.07),(0,-d/2),w=0)] if P(.7) else []
    if P(.4): L.append(box(-w*.3,d/2-k-.12,w*.3,d/2-k-.02,0,0))
    return w,d,L
HERE=os.path.dirname(os.path.abspath(__file__));LIB={};TAL={}
def load(lib='/tmp/det/lib.json',tal='/tmp/det/taller.json'):
    nums=lambda s:{x for a in s.split() for x in([a] if '-' not in a else [str(i).zfill(len(a.split('-')[0])) for i in range(int(a.split('-')[0]),int(a.split('-')[1])+1)])}
    pick={'chair':('silla','031 054 057 069 075 080 082 084 086 088 090 130 132 133 134 156 159'),'armchair':('sillon','001 007 010 016 019 071 095'),'sofa':('sillon','003 008 009 011 012 017 018 020 021 027 038 039 041 062 063 064 066 067 096 097 098 099 100'),
     'sofal':('sillon','079'),'bed2':('dorm','04 17 29 40 69'),'bed':('dorm','03 16 27 41 67 68'),'sink':('lav','01-07 12 14 16 18-28 29 32-46 50-57 58-62 64-67'),'hob':('co','03 05 07 10 13 23 25 27-34 39-47'),
     'wc':('wc','050 051 052 055 056 057 058 059 060 062 063 064 069'),'shower':('du','02 03 04 05 06 07 10 12 13 14 15 16 19 24 25 29 30 31'),'tub':('tin','05 07 10-34'),'basin':('lv','110 111 113-202 205'),'car':('auto','079-151'),'tree':('plan','001-050'),'plant':('plan','002 014 036 040 044 045'),'plant2':('plantita','02 03 05'),'billiard':('mueb','046 047')}
    bad={'auto114','lv189','lv193'};A=json.load(open(lib));E={'chair':{'069':'w','159':'e','156':'n'}}
    for k,(pre,s) in pick.items():
        N=nums(s);c=k.replace('plant2','plant')
        for o in A:
            t=o['id'].split('-')[-1]
            if not t.startswith(pre) or not t[len(pre):] in N or t in bad or k=='tub' and o['w']<.3: continue
            S=np.array(o['S'],float).reshape(-1,2,2)-np.array([o['w']/2,o['d']/2]);w,d=o['w'],o['d']
            # a su medida de verdad: el archivo trae proporciones, no siempre el tamaño
            real={'chair':.52,'armchair':.85,'wc':.68,'basin':None,'hob':.6,'car':4.5,'shower':.95,'tub':1.65,'bed2':2.05,'bed':2.0,'tree':3.0,'plant':.6}.get(c)
            if real: m=real/max(w,d);S,w,d=S*m,w*m,d*m
            if c=='basin': m=U(.55,.9)/max(w,d);S,w,d=S*m,w*m,d*m
            if c=='sink': m=(.95 if max(w,d)/min(w,d)>1.6 else .55)/max(w,d);S,w,d=S*m,w*m,d*m
            if c in('car',) and w>d: S=S[:,:,::-1].copy();w,d=d,w
            if c=='tub' and d>w: S=S[:,:,::-1].copy();w,d=d,w
            LIB.setdefault(c,[]).append((w,d,S,c not in('shower','tub','car','tree','plant','chair','armchair','billiard')))
    m={'cama':'bed2','cuna':'bed','inodoro':'wc','bidet':'bidet','lavatorio':'basin','banera':'tub','ducha':'shower','sofa-l':'sofal','sofa':'sofa','sillon':'armchair','silla':'chair','silla-oficina':'chair','ratona':'coffee','escritorio':None,'tv':'console','persona':'person','alfombra':'rug','piano':'piano','placard':'wardrobe','heladera':'fridge','anafe':'hob','pileta-cocina':'sink','lavarropas':'washer','auto':'car','suv':'car','bicicleta':'bike','arbol':'tree','planta':'plant','palmera':'tree','reposera':'sunbed','parrilla':'grill'}
    for o in json.load(open(tal)):
        c=m.get(o['id'])
        if not c: continue
        L=[]
        for e in o['E']:
            if 'c' in e: L.append(ell(e['c'][0],e['c'][1],e['c'][2],w=2-min(2,(e['w'] or 2)-1)-0))
            else: L.append((np.array(e['p'],float),e.get('z',0),0 if e['w']==3 else 1))
        q=np.concatenate([p for p,_,_ in L]);ce=(q.max(0)+q.min(0))/2;TAL.setdefault(c,[]).append((o['w'],o['d'],[(p-ce,z,w) for p,z,w in L]))
GEN={'bed2':lambda:g_bed(True),'bed':lambda:g_bed(False),'sofa':g_sofa,'sofal':g_sofal,'armchair':g_arm,'chair':g_chair,'stool':g_stool,'table':g_table,'round':g_round,'coffee':g_coffee,'desk':g_desk,'nightstand':g_night,'wardrobe':g_ward,'wc':g_wc,'bidet':g_bidet,'basin':g_basin,'tub':g_tub,'shower':g_shower,'hob':g_hob,'sink':g_sink,'fridge':g_fridge,'washer':g_washer,'car':g_car,'plant':g_plant,'tree':g_tree,'rug':g_rug,'sunbed':g_sunbed,'console':g_console,'billiard':g_pool,'grill':g_grill,'person':g_person,'stairs':g_stairs,'elevator':g_elev}
RARE=[c for c in GEN if c not in('elevator','stairs','wc','basin','bidet','shower','tree','car','plant','desk','stool')]
SYM={'stool','table','round','coffee','tree','plant','rug','nightstand','billiard','hob','shower','bike','elevator','stairs','person'}
def make(c):
    """(w, d, trazos, tiene respaldo conocido)"""
    s=R.random()
    if c in LIB and s<(.45 if len(LIB[c])>3 else .12):
        w,d,S,o=R.choice(LIB[c]);a,b=U(.88,1.12),U(.88,1.12);f=R.choice((-1,1));return w*a,d*b,[(q*np.array([a*f,b]),0,0) for q in S],o
    if c in TAL and (s>.8 or c not in GEN):
        w,d,L=R.choice(TAL[c]);f=R.choice((-1,1));return w,d,[(p*np.array([f,1]),z,k) for p,z,k in L],c not in SYM
    w,d,L=GEN[c]();return w,d,[q for q in L if isinstance(q,tuple)],c not in SYM
# ---- escena
class Scene:
    def __init__(s,W,H): s.W,s.H=W,H;s.items=[];s.walls=[];s.free=[];s.occ=[];s.pat=[];s.extra=[]
    def bar(s,b): s.items.append(('bar',(b[0]+b[2])/2,(b[1]+b[3])/2,0,b[2]-b[0],b[3]-b[1],[],False,b))
    def fits(s,b,g=.03): return all(b[2]<=o[0]+g or b[0]>=o[2]-g or b[3]<=o[1]+g or b[1]>=o[3]-g for o in s.occ)
    def add(s,c,x,y,a=0,it=None,over=False,force=False):
        """a: giro en grados; con 0 el respaldo mira a +y"""
        w,d,L,o=it or make(c);q=math.radians(a);ca,sa=abs(math.cos(q)),abs(math.sin(q));bw,bh=(w*ca+d*sa)/2,(w*sa+d*ca)/2;b=(x-bw,y-bh,x+bw,y+bh)
        if not over and not force and not s.fits(b): return None
        s.items.append((c,x,y,a,w,d,L,o,b));
        if not over: s.occ.append(b)
        return b
def against(s,c,rm,side=None,t=None,off=.02,it=None,corner=None):
    """contra una pared del ambiente, con el respaldo en ella"""
    x0,y0,x1,y1=rm;it=it or make(c);w,d=it[0],it[1];sd=side or R.choice('nsew');L=(x1-x0) if sd in'ns' else (y1-y0)
    if w>L-.02 or d>((y1-y0) if sd in'ns' else (x1-x0))-.3: return None
    t=U(0,1) if t is None else t
    if corner is not None: t=corner
    u=w/2+.01+(L-w-.02)*t;v=d/2+off
    x,y,a={'n':(x0+u,y1-v,0),'s':(x0+u,y0+v,180),'w':(x0+v,y0+u,90),'e':(x1-v,y0+u,-90)}[sd];return s.add(c,x,y,a,it)and(sd,x,y,w,d,a)
def loc(sd,x,y,du,dv):
    """desplaza en el sistema del mueble: du a lo ancho, dv hacia el ambiente"""
    return {'n':(x+du,y-dv),'s':(x-du,y+dv),'w':(x+dv,y+du),'e':(x-dv,y-du)}[sd]
ANG={'n':0,'s':180,'w':90,'e':-90}
def bedroom(s,rm):
    two=min(rm[2]-rm[0],rm[3]-rm[1])>2.5 and P(.75)
    b=against(s,'bed2' if two else 'bed',rm,off=U(.01,.06),t=U(.25,.75) if two else None)
    if b:
        sd,x,y,w,d,a=b
        for q in(-1,1):
            if P(.72):
                it=make('nightstand');dx=q*(w/2+it[0]/2+U(.01,.08));X,Y=loc(sd,x,y,dx,-(d/2-it[1]/2));
                if inside(rm,X,Y,it): s.add('nightstand',X,Y,a,it)
        if P(.3): s.add('rug',*loc(sd,x,y,0,.5),a,(w*1.5,1.9,g_rug()[2][:0]+[box(-w*.75,-.95,w*.75,.95,0,0)],False),over=True)
    for c,p in(('wardrobe',.75),('desk',.3),('console',.3),('plant',.25),('armchair',.25)):
        if P(p): r=against(s,c,rm);seat(s,r,rm) if r and c=='desk' else None
def inside(rm,x,y,it): m=max(it[0],it[1])/2;return rm[0]+m<x+.06 and x<rm[2]-m+.06 and rm[1]+m<y+.06 and y<rm[3]-m+.06
def seat(s,r,rm):
    sd,x,y,w,d,a=r
    if P(.85): it=make('chair');X,Y=loc(sd,x,y,U(-.2,.2),d/2+it[1]/2-U(-.1,.15));s.add('chair',X,Y,a+180+U(-25,25)*(P(.3)),it,force=True)
STY=[None]
def chairs(s,x,y,w,d,a,round_=False,n=None):
    it=make('chair');same=lambda:it if P(.96) else make('chair');ca,sa=math.cos(math.radians(a)),math.sin(math.radians(a));g=U(-.16,.08)
    def put(u,v,b): s.add('chair',x+u*ca-v*sa,y+u*sa+v*ca,a+b+U(-4,4)*(P(.2)),same(),force=True)
    if round_:
        n=n or max(3,min(8,int(2*math.pi*(w/2+.2)/.72)));o=U(0,360)*(P(.5))
        for i in range(n):
            q=math.radians(o+i*360/n);r=w/2+it[1]/2+g;put(r*math.cos(q),r*math.sin(q),o+i*360/n-90)
        return
    n=max(1,int((w-.1)/U(.56,.72)))
    for i in range(n):
        u=(i-(n-1)/2)*(w/n);put(u,d/2+it[1]/2+g,0);
        if P(.97):put(u,-d/2-it[1]/2-g,180)
    if P(.6): put(w/2+it[1]/2+g,0,-90);put(-w/2-it[1]/2-g,0,90)
def dining(s,x,y,rm=None):
    a=R.choice((0,90));
    if P(.72): it=make('table');m=(it[0]+1.1,it[1]+1.1)
    else: it=make('round');m=(it[0]+1.1,)*2
    bw,bh=(m if a==0 else m[::-1]);b=(x-bw/2,y-bh/2,x+bw/2,y+bh/2)
    if rm and (b[0]<rm[0] or b[1]<rm[1] or b[2]>rm[2] or b[3]>rm[3]) or not s.fits(b): return
    s.add('table' if len(set(m))==2 else 'round',x,y,a,it,force=True);chairs(s,x,y,it[0],it[1],a,len(set(m))==1);s.occ.append(b)
def living(s,rm):
    L=P(.25);r=against(s,'sofal' if L else 'sofa',rm,off=U(.02,.3) if P(.7) else U(.5,1.5))
    if r:
        sd,x,y,w,d,a=r;X,Y=loc(sd,x,y,U(-.15,.15),d/2+U(.55,.95))
        if P(.45): gw=w+U(0,.8);gd=U(1.6,2.6);rx,ry=loc(sd,x,y,0,d/2+gd/2-.2);s.add('rug',rx,ry,a,(gw,gd,[box(-gw/2,-gd/2,gw/2,gd/2,0,0)]+([box(-gw/2+.08,-gd/2+.08,gw/2-.08,gd/2-.08,0,0)] if P(.35) else []),False),over=True)
        if P(.85):
            it=make('coffee');s.add('coffee',X,Y,a,it)
            if P(.25): it2=make('coffee');s.add('coffee',*loc(sd,X,Y,U(.3,.5),U(.2,.5)),a,it2,force=True)
        for q in R.sample((-1,1),R.choice((0,1,2,2))):
            if P(.5): s.add('armchair',*loc(sd,x,y,q*U(.5,.7),d/2+U(1.5,2.1)),a+180+U(-25,25))
            else: s.add('armchair',*loc(sd,x,y,q*(w/2+U(.1,.6)),d/2+U(.5,1.1)),a+q*(90+U(-25,25)))
    for c,p in(('console',.55),('plant',.5),('plant',.25),('piano',.04)):
        if P(p): against(s,c,rm,off=U(0,.12))
def kitchen(s,rm):
    sd=R.choice('nsew');L=(rm[2]-rm[0]) if sd in'ns' else (rm[3]-rm[1]);d=U(.56,.68);ox=.0
    q={'n':(rm[0],rm[3]-d,rm[2],rm[3]),'s':(rm[0],rm[1],rm[2],rm[1]+d),'w':(rm[0],rm[1],rm[0]+d,rm[3]),'e':(rm[2]-d,rm[1],rm[2],rm[3])}[sd]
    if not s.fits(q): return
    if P(.92): s.extra.append((box(*q)[0],1,1))
    S=['hob','sink','fridge']+(['washer'] if P(.3) else []);R.shuffle(S);n=len(S);
    for i,c in enumerate(S):
        if P(.9):
            it=make(c);u=(i+U(.3,.7))/n*L-L/2;u=max(-L/2+it[0]/2+.01,min(L/2-it[0]/2-.01,u));cx,cy=(rm[0]+rm[2])/2,(rm[1]+rm[3])/2
            if sd in'ns': x=cx+u;y=rm[3]-(it[1]/2+(d-it[1])*U(.3,.7)*(c!='fridge')) if sd=='n' else rm[1]+(it[1]/2+(d-it[1])*U(.3,.7)*(c!='fridge'))
            else: y=cy+u;x=rm[2]-(it[1]/2+(d-it[1])*.5*(c!='fridge')) if sd=='e' else rm[0]+(it[1]/2+(d-it[1])*.5*(c!='fridge'))
            s.add(c,x,y,ANG[sd],it)
    s.bar(q);s.occ.append(q)
    if P(.62): # isla o barra con banquetas
        w,dd=U(1.4,3.6),U(.55,1.05);cx,cy=(rm[0]+rm[2])/2,(rm[1]+rm[3])/2;a=0 if sd in'ns' else 90;x,y=loc(sd,cx,cy,0,-((rm[3]-rm[1]) if sd in'ns' else (rm[2]-rm[0]))/2+d+U(.9,1.3)+dd/2);b=(x-(w if a==0 else dd)/2,y-(dd if a==0 else w)/2,x+(w if a==0 else dd)/2,y+(dd if a==0 else w)/2)
        if s.fits(b) and b[0]>rm[0] and b[1]>rm[1] and b[2]<rm[2] and b[3]<rm[3]:
            s.extra.append((box(*b)[0],1,1));s.bar(b);n=int(w/U(.5,.75));c=R.choice(('stool','stool','chair'));it=make(c)
            for i in range(n): X,Y=loc(sd,x,y,(i-(n-1)/2)*w/n,dd/2+it[1]/2+U(-.2,.06));s.add(c,X,Y,ANG[sd]+180,it,force=True)
            if P(.6): s.add(R.choice(('sink','sink','hob')),*loc(sd,x,y,U(-.3,.3)*w,-.1),ANG[sd],force=True)
            s.occ.append(b)
    if P(.35): dining(s,U(rm[0]+1,rm[2]-1),U(rm[1]+1,rm[3]-1),rm)
def bath(s,rm):
    S=['wc','basin',R.choice(('shower','tub','shower'))]+(['bidet'] if P(.4) else [])+(['washer'] if P(.15) else []);R.shuffle(S);S.sort(key=lambda c:c not in('tub','shower'))
    for c in S:
        for _ in range(5):
            if against(s,c,rm,off=U(0,.03),corner=R.choice((0,1)) if c in('tub','shower') else None): break
def study(s,rm):
    r=against(s,'desk',rm);r and seat(s,r,rm)
    for c,p in(('wardrobe',.3),('console',.6),('sofa',.4),('armchair',.3),('plant',.4),('bed',.15)):
        if P(p): against(s,c,rm)
def core(s,rm):
    for _ in range(R.choice((1,1,2,3))): against(s,'elevator',rm,off=0)
    a=R.choice((0,90,180,270));it=make('stairs');s.add('stairs',U(rm[0]+.8,rm[2]-.8),U(rm[1]+.8,rm[3]-.8),a,it)
    if P(.5): q=math.radians(a);s.add('stairs',s.items[-1][1]+(it[0]+.05)*math.cos(q),s.items[-1][2]+(it[0]+.05)*math.sin(q),a,it) if s.items else 0
def game(s,rm):
    x,y=(rm[0]+rm[2])/2,(rm[1]+rm[3])/2;s.add('billiard',x,y,R.choice((0,90)));living(s,rm)
def outdoor(s,rm,n=6):
    for _ in range(n):
        c=R.choices(['tree','plant','car','sunbed','dining','bike','grill'],[6,3,2,2.2,1.2,.6,.6])[0];x,y=U(rm[0],rm[2]),U(rm[1],rm[3])
        if c=='dining': dining(s,x,y)
        elif c=='tree' and P(.35): # macizo
            for _ in range(R.randint(2,5)): s.add('tree',x+U(-2,2),y+U(-2,2),U(0,360),force=True)
        elif c=='sunbed':
            a=R.choice((0,90,180,270))+U(-25,25)*(P(.5))
            for i in range(R.choice((1,2,2))): s.add('sunbed',x+i*U(1,1.3)*math.cos(math.radians(a)),y+i*1.1*math.sin(math.radians(a)),a)
        else: s.add(c,x,y,R.choice((0,90,180,270))+(U(-20,20) if P(.15) else 0) if c in('car','bike','grill') else U(0,360))
def split(rm,t):
    """parte un rectángulo en ambientes; devuelve ambientes y tabiques (eje)"""
    w,h=rm[2]-rm[0],rm[3]-rm[1];A=w*h
    if max(w,h)<4 or A<9 or A<16 and P(.75) or A<30 and P(.4): return [rm],[]
    v=w>h if abs(w-h)>1 else P(.5);L=w if v else h
    if L<3.4: return [rm],[]
    c=U(1.5,L-1.5) if P(.6) else R.choice((U(1.5,2.1),L-U(1.5,2.1)));a=(rm[0],rm[1],rm[0]+c-t/2,rm[3]) if v else (rm[0],rm[1],rm[2],rm[1]+c-t/2);b=(rm[0]+c+t/2,rm[1],rm[2],rm[3]) if v else (rm[0],rm[1]+c+t/2,rm[2],rm[3]);wl=(rm[0]+c-t/2,rm[1],rm[0]+c+t/2,rm[3]) if v else (rm[0],rm[1]+c-t/2,rm[2],rm[1]+c+t/2)
    p,q=split(a,t);r,u=split(b,t);return p+r,[wl]+q+u
def openings(s,wl,inner,rooms):
    """abre puertas y ventanas en un muro; devuelve los tramos que quedan"""
    x0,y0,x1,y1=wl;v=(y1-y0)>(x1-x0);L=(y1-y0) if v else (x1-x0);t=(x1-x0) if v else (y1-y0);cuts=[];u=U(.05,.9)
    while u<L-.7:
        k=R.random();door=k<(.75 if inner else .2);w=U(.65,.95) if door else U(.6,2.6);
        if u+w>L-.05: break
        if door and P(.9 if inner else .95) or not door and not inner:
            cuts.append((u,w,door))
        elif inner and P(.3): cuts.append((u,U(.8,2.2),None));w=cuts[-1][1]
        u+=w+U(.5,3.2)
    out=[];p=0
    for u,w,dr in cuts:
        if u>p: out.append((p,u))
        p=min(L,u+w);T=lambda a,b:(x0+b,y0+a) if v else (x0+a,y0+b)
        if dr: # hoja y cuarto de vuelta
            sd=R.choice((-1,1));h=R.choice((0,1));base=t if sd>0 else 0;c=u+w*h;dirn=1 if h==0 else -1;ang=np.linspace(0,math.pi/2,14);arc=[T(c+dirn*w*math.cos(a),base+sd*w*math.sin(a)) for a in ang];dash=P(.3);leaf=P(.85)
            s.extra.append((np.array(arc),0,-1 if dash else 0))
            if leaf: q=[T(c,base),T(c,base+sd*w)];s.extra.append((np.array(q),0,1)) if P(.6) else s.extra.append((np.array([T(c,base),T(c,base+sd*w),T(c+dirn*.04,base+sd*w),T(c+dirn*.04,base)]),1,0))
            A=np.array(arc+[T(c,base)]);b=(*A.min(0),*A.max(0));cx,cy=(b[0]+b[2])/2,(b[1]+b[3])/2;s.items.append(('door',cx,cy,0,b[2]-b[0],b[3]-b[1],[],False,b))
            k=(b[0]+.1,b[1]+.1,b[2]-.1,b[3]-.1);s.occ.append(k)
            if P(.4): s.extra+= [(np.array([T(u,0),T(u+w,0)]),0,0),(np.array([T(u,t),T(u+w,t)]),0,0)]
        elif dr is False:
            n=R.choice((2,3,4,4));s.extra+=[(np.array([T(u,t*i/(n-1)),T(u+w,t*i/(n-1))]),0,0) for i in range(n)]+([(np.array([T(u+w/2,t*.3),T(u+w/2,t*.7)]),0,0)] if P(.3) else [])
    if p<L: out.append((p,L))
    return [((x0,y0+a,x1,y0+b) if v else (x0+a,y0,x0+b,y1)) for a,b in out if b-a>.03]
def scene(size=320,seed=None):
    if seed is not None: R.seed(seed);np.random.seed(seed%(2**32))
    W=size*PX;s=Scene(W,W);ex=U(.1,.35);it=min(ex,U(.07,.18));m=R.random()
    hw,hh=U(5,15),U(5,15);ox,oy=U(-hw+3,W-3),U(-hh+3,W-3);house=(ox,oy,ox+hw,oy+hh);ins=(ox+ex,oy+ex,ox+hw-ex,oy+hh-ex);rooms,tab=split(ins,it)
    ext=[(ox,oy,ox+hw,oy+ex),(ox,oy+hh-ex,ox+hw,oy+hh),(ox,oy+ex,ox+ex,oy+hh-ex),(ox+hw-ex,oy+ex,ox+hw,oy+hh-ex)]
    for w in ext: s.walls+=openings(s,w,False,rooms)
    for w in tab: s.walls+=openings(s,w,True,rooms)
    vis=lambda r:r[2]>0 and r[3]>0 and r[0]<W and r[1]<W
    for rm in rooms:
        if not vis(rm): continue
        A=(rm[2]-rm[0])*(rm[3]-rm[1]);k=min(rm[2]-rm[0],rm[3]-rm[1]);f=[]
        if A<7.5 and k>1: f=[bath]*4+[study]
        elif A<16: f=[bedroom]*4+[kitchen]*2+[study]*2+[living]*2+[bath]+[core]+[lambda s,r:dining(s,(r[0]+r[2])/2,(r[1]+r[3])/2,r)]
        else: f=[core]+[living]*3+[bedroom]*2+[kitchen]*2+[game]*(1 if P(.25) else 0)
        if k<1: continue
        f=R.choice(f);f(s,rm)
        if A>18 and P(.7): R.choice((kitchen,living,lambda s,r:dining(s,U(r[0]+1,r[2]-1),U(r[1]+1,r[3]-1),r)))(s,rm)
        if A>12 and P(.75): dining(s,U(rm[0]+1,rm[2]-1),U(rm[1]+1,rm[3]-1),rm)
        for _ in range(R.choice((0,0,1,2,3))+int(A/14)): # pieza suelta, para que no dependa sólo del lugar
            c=R.choice(RARE);s.add(c,U(rm[0]+.4,rm[2]-.4),U(rm[1]+.4,rm[3]-.4),R.choice((0,90,180,270))+(U(-45,45) if P(.25) else 0)) if c not in('tree','car') else 0
        if P(.55): s.pat.append((rm,R.choice(('wood','wood','tile','tile','hatch')),P(.5)))
    o=[(0,0,W,oy-.3),(0,oy+hh+.3,W,W),(0,oy,ox-.3,oy+hh),(ox+hw+.3,oy,W,oy+hh)]
    for rm in rooms:
        if vis(rm):
            for _ in range(R.choice((0,0,0,0,1,1,2))): s.add('person',U(rm[0]+.3,rm[2]-.3),U(rm[1]+.3,rm[3]-.3),U(0,360),over=P(.35))
    for r in o:
        if r[2]-r[0]>1 and r[3]-r[1]>1 and vis(r):
            if P(.75): outdoor(s,r,int(U(1,3+(r[2]-r[0])*(r[3]-r[1])/9)))
            if P(.3): s.pat.append((r,R.choice(('hatch','tile','dots','wood')),P(.5)))
    return s
# ---- dibujo
SS=2
def render(s,size=320):
    N=size*SS;k=SS/PX;F=16;f=lambda p:np.round((np.asarray(p)*k)*F).astype(np.int32)
    img=np.full((N,N),255,np.uint8);wm=np.zeros((N,N),np.uint8);pale=P(.45);ink=(U(120,205) if pale else U(0,110));wi=U(0,90) if P(.8) else ink;th=R.choice((1,1,2,2,3))
    hand=P(.22);wb=U(.004,.016)
    def draw(p,z,w,tone=None,im=img):
        if hand and w!=-1:
            p=np.asarray(p,float);q=np.vstack([p,p[:1]]) if z else p;c=int(min(250,ink+U(-20,30)))
            if len(q)<9:
                for a,b in zip(q[:-1],q[1:]):
                    l=math.hypot(*(b-a))
                    if l<.02: continue
                    for _ in range(R.choice((1,1,2))):
                        o=(b-a)/l*U(0,min(.07,l*.15));m=max(3,int(l/.15));u=np.linspace(0,1,m)[:,None];r_=(a-o)*(1-u)+(b+o)*u+np.cumsum(np.random.normal(0,wb/3,(m,2)),0);cv2.polylines(im,[f(r_).reshape(-1,1,2)],False,c,max(1,th-R.choice((0,1))),cv2.LINE_AA,4)
            else: cv2.polylines(im,[f(q+np.random.normal(0,wb/3,q.shape)).reshape(-1,1,2)],False,c,th,cv2.LINE_AA,4)
            return
        t=max(1,th+(1 if w==2 else 0)-(1 if w==0 and th>1 and P(.5) else 0));c=int(min(250,(ink if tone is None else tone)+(18 if w==0 else 0)))
        q=f(p)
        if w==-1:
            for i in range(0,len(q)-1,2): cv2.line(im,tuple(map(int,q[i])),tuple(map(int,q[i+1])),c,t,cv2.LINE_AA,4)
            return
        cv2.polylines(im,[q.reshape(-1,1,2)],bool(z),c,t,cv2.LINE_AA,4)
    for r,kd,fill in s.pat:
        x0,y0,x1,y1=[int(max(0,min(N,v*k))) for v in r]
        if x1-x0<4 or y1-y0<4: continue
        sub=img[y0:y1,x0:x1];c=int(U(max(ink,175),244));st=max(3,int(U(.1,.28)*k));h,w=sub.shape
        if fill and P(.4): sub[:]=int(U(215,250))
        v=P(.5)
        if kd=='wood':
            for i in range(0,w if v else h,st):
                if P(.12):continue
                a=(i,0) if v else (0,i);b=(i,h) if v else (w,i);cv2.line(sub,a,b,c,1)
        elif kd=='tile':
            st=int(U(.2,.7)*k);[cv2.line(sub,(i,0),(i,h),c,1) for i in range(0,w,st)];[cv2.line(sub,(0,i),(w,i),c,1) for i in range(0,h,int(st*R.choice((1,1,.5,2)))or 1)]
        elif kd=='hatch': [cv2.line(sub,(i,0),(i-h,h),c,1) for i in range(0,w+h,max(4,int(U(.06,.2)*k)))]
        else:
            for _ in range(int(w*h/180)): cv2.circle(sub,(int(U(0,w)),int(U(0,h))),1,c,-1)
    if P(.3): # curvas de nivel, líneas de trazos, ejes
        for _ in range(R.randint(1,5)):
            x=np.linspace(-1,s.W+1,40);y=U(0,s.W)+np.cumsum(np.array([U(-.16,.16) for _ in x]));p=np.stack([x,y],1);draw(p if P(.5) else p[:,::-1],0,0,U(185,245))
    if P(.3):
        for _ in range(R.randint(1,4)):
            u=U(0,s.W);p=np.stack([np.arange(0,s.W,.12),np.full(len(np.arange(0,s.W,.12)),u)],1);draw(p if P(.5) else p[:,::-1],0,-1)
    cover=P(.72);tuck=P(.5);order=sorted(s.items,key=lambda i:0 if i[0]=='rug' else 2 if tuck and i[0] in('table','round','desk') else 1)
    st=R.random();grey=st<.12;col=int(U(170,240))
    for p,z,w in s.extra:
        if z and w==1 and cover: cv2.fillPoly(img,[f(p).reshape(-1,1,2)],255,cv2.LINE_AA,4)
    for c,x,y,a,w,d,L,o,b in order:
        if not L: continue
        q=math.radians(a);M=np.array([[math.cos(q),math.sin(q)],[-math.sin(q),math.cos(q)]]);T=lambda p:np.asarray(p)@M+np.array([x,y])
        if cover and c!='tree' and (c!='rug' or P(.5)):
            A=T(L[0][0]) if L[0][1] and len(L)<200 else None
            if A is None:
                al=np.concatenate([p for p,_,_ in L]).astype(np.float32);A=T(cv2.convexHull(al)[:,0])
            cv2.fillPoly(img,[f(A).reshape(-1,1,2)],int(U(165,235)) if c=='rug' and P(.5) else col if grey else 255,cv2.LINE_AA,4)
        for p,z,k_ in L: draw(T(p),z,k_)
    for p,z,w in s.extra: draw(p,z,w)
    # texto y cotas
    for _ in range(R.choice((0,0,1,3,6,10))):
        t=R.choice(('DORMITORIO','Living','COCINA','Baño','12.5 m2','3.40','Bedroom','KITCHEN','4.20 x 3.10','WC','Hall','2,80','ESTAR','Master Bedroom',"10'-6\"","Garage"));x,y=int(U(0,N*.9)),int(U(20,N));sc=U(.35,1.1)
        im=img
        if P(.25):
            pad=np.full((60,260),255,np.uint8);cv2.putText(pad,t,(4,36),R.choice((0,2,3)),sc,int(ink),R.choice((1,1,2)),cv2.LINE_AA);pad=np.rot90(pad);h,w=pad.shape;y=min(y,N-h-1);x=min(x,N-w-1)
            if y>0:img[y:y+h,x:x+w]=np.minimum(img[y:y+h,x:x+w],pad)
        else: cv2.putText(img,t,(x,y),R.choice((0,2,3)),sc,int(ink),R.choice((1,1,2)),cv2.LINE_AA)
    ws=R.random()
    for w in s.walls:
        p=np.array([(w[0],w[1]),(w[2],w[1]),(w[2],w[3]),(w[0],w[3])]);q=f(p).reshape(-1,1,2);cv2.fillPoly(wm,[q],255,cv2.LINE_8,4)
        if ws<.7: cv2.fillPoly(img,[q],int(wi),cv2.LINE_AA,4)
        elif ws<.85: cv2.fillPoly(img,[q],int(U(120,200)),cv2.LINE_AA,4)
        else: cv2.fillPoly(img,[q],255,cv2.LINE_AA,4)
    if hand and ws<.85: nz=cv2.resize(np.random.normal(0,1,(N//3,N//3)).astype(np.float32),(N,N));img[(wm>0)&(nz>U(.5,1.6))]=int(U(130,235))
    if hand and P(.5):
        st=max(20,int(U(.4,.9)*k));img[st//2::st,st//2::st]=150;img[st//2+1::st,st//2::st]=150;img[st//2::st,st//2+1::st]=150
    if ws>=.7:
        cs,_=cv2.findContours(wm,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE);cv2.drawContours(img,cs,-1,int(wi),th,cv2.LINE_AA)
    g=cv2.resize(img,(size,size),interpolation=cv2.INTER_AREA);m=cv2.resize(wm,(size,size),interpolation=cv2.INTER_AREA)
    # suciedad: pérdida de resolución, JPG, ruido, papel
    if P(.6): z=U(.5,1.0);h=int(size*z);g=cv2.resize(cv2.resize(g,(h,h),interpolation=cv2.INTER_AREA),(size,size),interpolation=R.choice((cv2.INTER_LINEAR,cv2.INTER_CUBIC)))
    if P(.6): g=cv2.imdecode(cv2.imencode('.jpg',g,[1,int(U(35,92))])[1],0)
    x=g.astype(np.float32)/255
    if P(.3): x+=np.random.normal(0,U(.005,.04),x.shape)
    if P(.25): x=x*U(.85,1)
    x=np.clip(x/max(.5,np.percentile(x,75 if P(.9) else 90)),0,1);dark=1-x
    m=m.astype(np.float32)/255
    if P(.12): m*=0
    elif P(.3):
        for _ in range(R.randint(1,5)): a,b=int(U(0,size)),int(U(0,size));m[a:a+R.randint(10,60),b:b+R.randint(10,60)]=0
    return dark,m
def targets(s,size=320):
    """piezas visibles: clase, centro, caja y dirección del respaldo"""
    out=[];W=size*PX
    for c,x,y,a,w,d,L,o,b in s.items:
        bx=(max(0,b[0]),max(0,b[1]),min(W,b[2]),min(W,b[3]));A=(b[2]-b[0])*(b[3]-b[1])
        if bx[2]<=bx[0] or bx[3]<=bx[1] or (bx[2]-bx[0])*(bx[3]-bx[1])<.55*A or not(0<=x<W and 0<=y<W): continue
        q=math.radians(a+90);out.append((ID[c],x/PX,y/PX,(b[2]-b[0])/PX,(b[3]-b[1])/PX,math.cos(q) if o else 0,math.sin(q) if o else 0,1 if o else 0))
    return out
if __name__=='__main__':
    import sys
    load();rows=[]
    for r in range(3):
        row=[]
        for c in range(4):
            s=scene(320,seed=r*10+c+int(sys.argv[1]) if len(sys.argv)>1 else r*10+c);x,m=render(s);im=cv2.cvtColor(((1-x)*255).astype(np.uint8),cv2.COLOR_GRAY2BGR);im=cv2.resize(im,(640,640));
            for t in targets(s): k,cx,cy,w,h,dx,dy,o=t;cv2.rectangle(im,(int(cx*2-w),int(cy*2-h)),(int(cx*2+w),int(cy*2+h)),(0,0,220),1);cv2.putText(im,CL[k],(int(cx*2-w),int(cy*2-h)-2),0,.34,(200,60,0),1);o and cv2.arrowedLine(im,(int(cx*2),int(cy*2)),(int(cx*2+dx*14),int(cy*2+dy*14)),(0,150,0),1)
            row.append(im)
        rows.append(np.hstack(row))
    cv2.imwrite('/tmp/det/esc.png',np.vstack(rows))
