"""Miniaturas de la paleta de bloques 3D, dibujadas por el motor de Axo. Uso: python3 scripts/axo-blocks-thumbs.py <carpeta del sitio>"""
import sys,threading,functools,http.server,json,base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
root=sys.argv[1];port=int(sys.argv[2]) if len(sys.argv)>2 else 8899
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
    def log_message(self,*a):pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(H,directory=root)).serve_forever,daemon=True).start()
J=json.load(open(root+'/axo/blocks3d/index.json'));W,HH=200,150
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page();g.on('pageerror',lambda e:print('ERR',e))
    g.goto(f'http://127.0.0.1:{port}/axo/');g.wait_for_function('window.AXO?.ready');g.wait_for_timeout(1500)
    only=sys.argv[3:]
    for cat,*_ in J['cats']:
        if only and cat not in only:continue
        L=[i for i in J['items'] if i['cat']==cat];S=Image.new('RGB',(W*6,HH*J['rows'][cat]),'white')
        for i in L:
            u=g.evaluate("""async([id,c])=>{const K=await import('/axo/kit.mjs');await K.need([{o:'kit',id}]);const m=AXO.maker();[m.az,m.el]=c==='openings'?[28,18]:[35,24];m.load(AXO.build({type:'blank',ground:'none',extra:[{o:'kit',id}]}),'plugin');return m.image(400,300,'image/png')}""",[i['id'],cat])
            q=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((W,HH),Image.LANCZOS);S.paste(q,(i['s']%6*W,i['s']//6*HH))
        S.save(f'{root}/axo/blocks3d/{cat}.webp',quality=82,method=6);print(cat,len(L),flush=True)
    b.close()
