"""Lleva los ambientes propios a los catálogos de Mind, CAD, Styles, Bloques y Search. Después: node research/blackline-search/build-visual-index.cjs"""
import json,re,pathlib
R=pathlib.Path(__file__).resolve().parents[1];I=json.loads((R/'assets/ambientes/v1/index.json').read_text())['items'];J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
p=R/'mind/stock.json';S=[x for x in json.loads(p.read_text()) if not x['id'].startswith('amb-')]+[dict(id=x['id'],g='p',es=x['es'],en=x['en'],cat=x['cat'],url=f"/assets/ambientes/v1/{x['id']}.dxf",image=f"/assets/ambientes/v1/{x['id']}.svg") for x in I];p.write_text('[\n'+',\n'.join(map(J,S))+'\n]\n')
p=R/'search/cad-data.js';s=re.sub(r'\{"id":"amb-.*\n','',p.read_text());k=s.index('{"id":"sel-bano-01"');p.write_text(s[:k]+''.join(J(dict(id=x['id'],es=x['es'],en=x['en'],cat=x['cat'],view='floor',kind='cad',area=round(x['w']*x['d'],1),formats=['DWG','DXF'],image=f"/assets/ambientes/v1/{x['id']}.svg"))+',\n' for x in I)+s[k:])
def up(f,rx):
    q=R/f;t=q.read_text();n=re.sub(rx,lambda m:m.group(1)+str(int(m.group(2))+1),t);assert n!=t,(f,rx);q.write_text(n)
up('assets/ambientes/franja.js',r'(stock\.json\?v=)(\d+)');up('mind/plans.mjs',r'(stock\.json\?v=)(\d+)');up('mind/files-ui.mjs',r'(plans\.mjs\?v=)(\d+)');up('mind/mind.js',r'(files-ui\.mjs\?v=)(\d+)');up('mind/mind.js',r'(cad-data\.js\?v=ambientes-)(\d+)');up('mind/index.html',r'(mind\.js\?v=)(\d+)')
for f in ['styles/index.html','blocks/index.html']: up(f,r'(franja\.js\?v=)(\d+)')
# El CAD lleva versiones con fecha: la franja y su barra van juntas.
import datetime; q=R/'index.html'; t=q.read_text(); v=datetime.date.today().strftime('%Y%m%d')+'-ambientes-'+str(len(I)); q.write_text(re.sub(r'((?:assets/ambientes/franja|cad-ambientes)\.js\?v=)[^"\']+',lambda m:m.group(1)+v,t))
up('search/index.html',r'(cad-data\.js\?v=ambientes-)(\d+)')
for f in ['search/index.html','blocks/index.html','plans/index.html']: up(f,r'(visual-data\.js\?v=ambientes-)(\d+)')
print(len(I),'ambientes')
