import subprocess
from ambientes import A
L=[]
for i,n,e,c,a in A:
    if a.err: print(i,a.err)
    open(f'/tmp/sel/r_{i}.svg','w').write(a.fin(n).svg(420)); subprocess.run(['rsvg-convert',f'/tmp/sel/r_{i}.svg','-o',f'/tmp/sel/r_{i}.png']); L.append(f'/tmp/sel/r_{i}.png')
subprocess.run(['montage',*L,'-label','%f','-tile','7x','-geometry','280x300+4+4','/tmp/amb.png'])
