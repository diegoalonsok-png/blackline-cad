import sys,subprocess,os
from lib import Dw
from lista import B
os.makedirs('/tmp/sel',exist_ok=True)
for i,n,e,c,f in B:
    b=Dw(0,0)
    try: f(b)
    except Exception as x: print(i,repr(x)); continue
    open(f'/tmp/sel/{i}.svg','w').write(b.svg(300)); subprocess.run(['rsvg-convert',f'/tmp/sel/{i}.svg','-o',f'/tmp/sel/{i}.png'])
L=[f'/tmp/sel/{x[0]}.png' for x in B if os.path.exists(f'/tmp/sel/{x[0]}.png')]
subprocess.run(['montage',*L,'-tile','9x','-geometry','210x210+4+4','/tmp/sel.png'])
