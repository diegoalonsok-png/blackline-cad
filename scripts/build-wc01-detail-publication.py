"""Recreate WC01 publication from the audited original drawing entity coordinates.
All units metres. Source supplied by user; reference redraw, not execution drawings."""
import os, pathlib, json, zipfile, math
import ezdxf
from collections import Counter
LAYERS=['0','MUROS','ESTRUCTURA','REVESTIMIENTO','MARMOL','SANITARIOS','INSTALACIONES','CARPINTERIA','COTAS','TEXTOS','EJES','VIDRIO','SIMBOLOS','NOTAS']
COLORS=[7,7,7,8,2,5,4,3,7,7,8,4,7,7]
WEIGHTS=[-3,35,35,13,25,25,18,25,13,13,13,18,18,13]
def xy(a):return list(zip(a[::2],a[1::2]))
def emit(m,records):
    for row in records:
        t,k,*a=row; attr={'layer':LAYERS[k]}
        if t=='L':m.add_line(a[:2],a[2:],dxfattribs=attr)
        elif t=='P':m.add_lwpolyline(xy(a[1:]),close=bool(a[0]),dxfattribs=attr)
        elif t=='T':m.add_text(a[3],dxfattribs={**attr,'insert':a[:2],'height':a[2],'rotation':a[4]})
        elif t=='C':m.add_circle(a[:2],a[2],dxfattribs=attr)
        elif t=='A':m.add_arc(a[:2],a[2],a[3],a[4],dxfattribs=attr)
        elif t=='E':m.add_ellipse(a[:2],major_axis=a[2:4],ratio=a[4],start_param=a[5],end_param=min(a[6],math.tau),dxfattribs=attr)
        elif t=='I':m.add_blockref(a[0],a[1:3],dxfattribs={**attr,'xscale':a[3],'yscale':a[4],'rotation':a[5]})
        elif t=='H':
            h=m.add_hatch(color=a[2],dxfattribs=attr)
            if a[0]=='SOLID':h.set_solid_fill(color=a[2])
            else:h.set_pattern_fill(a[0],color=a[2],scale=a[1])
            h.paths.add_polyline_path(xy(a[3:]),is_closed=True)
        elif t=='D':
            size,dec=a[7:9]
            o=m.add_linear_dim(base=a[:2],p1=a[2:4],p2=a[4:6],angle=a[6],dimstyle='Standard',override={'dimtxt':size,'dimasz':size*.65,'dimexo':size*.35,'dimexe':size*.45,'dimgap':size*.3,'dimdec':dec,'dimzin':0,'dimtad':1,'dimclrd':7,'dimclre':7,'dimclrt':7},dxfattribs=attr)
            o.render()
        else:raise ValueError(t)
def parse(s):
    return [json.loads(l) for l in s.strip().splitlines() if l.strip()]
def rect(k,x,y,X,Y):return ['P',k,1,x,y,X,y,X,Y,x,Y]
def hat(k,x,y,X,Y,scale,pattern='ANSI31'):return [['H',k,pattern,scale,8,x,y,X,y,X,Y,x,Y],rect(k,x,y,X,Y)]
blocks={
'LAVATORIO_OVAL':[['E',5,0,0,.245,0,.69387755,0,math.tau],['E',5,0,0,.218,0,.66513761,0,math.tau],['C',5,0,0,.022],rect(6,-.13,.19,.13,.23),rect(6,-.018,.06,.018,.21)],
'INODORO':[rect(5,-.19,-.02,.19,-.18),['P',5,1,-.19,-.18,-.18,-.34,-.13,-.48,-.06,-.57,0,-.59,.06,-.57,.13,-.48,.18,-.34,.19,-.18],['E',5,0,-.34,0,.17,.76470588,0,math.tau],rect(5,-.04,-.09,.04,-.06)],
'PUERTA_BATIENTE':[rect(7,0,-.018,.68,.018),['A',7,0,0,.68,0,90],['L',7,.6,-.028,.66,-.028]],
'RAL0_SIFONADO':[['C',6,0,0,.065],['C',6,0,0,.052]]+[['L',6,-.04,y,.04,y] for y in [-.032,-.016,0,.016,.032]]
}
plan=[]
for x,y,X,Y,s in [(0,0,.14,1.86,.00755906),(0,1.67,3.06,1.86,.00755906),(2.86,0,3.06,1.86,.00755906),(.14,0,.2,.14,.00377953),(.88,0,2.86,.14,.00755906)]:plan+=hat(1,x,y,X,Y,s)
plan+=hat(2,2.56,1.29,2.86,1.86,1,'SOLID')
plan += [rect(4,.14,1.05,1.15,1.67),rect(4,.16,1.06,1.14,1.65)]
plan+=hat(1,1.96,1.3,2.56,1.4,.00629921)+hat(1,1.96,1.4,2.06,1.67,.00629921)
plan+=parse('''
["P",1,1,2.06,1.4,2.56,1.4,2.56,1.67,2.06,1.67]
["L",10,2.06,1.4,2.56,1.67]
["L",10,2.06,1.67,2.56,1.4]
["T",9,2.18,1.43,0.045,"SHAFT",0]
["P",4,1,1.96,0.14,1.99,0.14,1.99,1.3,1.96,1.3]
["P",7,1,2.81,0.14,2.86,0.14,2.86,1.3,2.81,1.3]
["L",11,1.98,0.15,1.98,1.29]
["L",7,1.91,0.44,2.04,0.44]
["L",3,0.59,0.14,0.59,1.05]
["L",3,1.04,0.14,1.04,1.05]
["L",3,1.49,0.14,1.49,1.67]
["L",3,1.94,0.14,1.94,1.67]
["L",3,2.39,0.14,2.39,1.3]
["L",3,2.84,0.14,2.84,1.3]
["L",3,0.14,0.59,2.86,0.59]
["L",3,0.14,1.04,2.86,1.04]
["L",3,1.15,1.49,1.96,1.49]
["I",5,"LAVATORIO_OVAL",0.65,1.36,1,1,0]
["I",5,"INODORO",1.55,1.67,1,1,0]
["I",7,"PUERTA_BATIENTE",0.2,0.14,1,-1.0,90.0]
''')
plan+=hat(4,.2,.09,.88,.13,.00251969)
plan+=parse('''
["P",7,1,0.17,0.1,0.2,0.1,0.2,0.23,0.17,0.23]
["P",7,1,0.88,0.1,0.91,0.1,0.91,0.23,0.88,0.23]
["I",6,"RAL0_SIFONADO",2.4,0.31,1,1,0]
["C",6,2.4,0.99,0.067]
["L",6,2.4,0.99,2.4,1.3]
["P",6,1,2.33,1.27,2.47,1.27,2.47,1.3,2.33,1.3]
["L",12,2.27,0.18,2.3285,0.2385]
["L",12,2.53,0.44,2.4715,0.3815]
["L",12,2.27,0.44,2.3285,0.3815]
["L",12,2.53,0.18,2.4715,0.2385]
["T",9,0.93,1.1,0.04,"BA-01",0]
["T",9,0.24,0.035,0.034,"BG-02",0]
["T",9,1.89,0.19,0.03,"TENTO",90.0]
["T",9,1.04,0.91,0.075,"WC-01",0]
["T",9,1.05,0.83,0.041,"AREA 3,68 m² (fonte)",0]
["T",9,1.05,0.76,0.041,"P.D. = 2,30 m",0]
["T",9,1.05,0.62,0.041,"+0,045 (N.A.)",0]
["T",9,1.05,0.49,0.041,"0,00 (N.O.)",0]
["C",12,2.65,0.73,0.14]
["T",9,2.56,0.7,0.06,"J02",0]
["C",12,0.44,0.4,0.15]
["T",9,0.3,0.37,0.063,"PM3",0]
["C",12,0.97,0.56,0.053]
["L",12,0.87,0.56,1.07,0.56]
["L",12,0.97,0.46,0.97,0.66]
["P",12,1,1.67,0.84,1.55,0.77,1.79,0.77]
["T",9,1.65,0.88,0.045,"1",0]
["D",8,0.0,2.16,0.0,1.86,3.06,1.86,0.0,0.035,2]
["D",8,0.14,-0.2,0.14,0.14,2.86,0.14,0.0,0.035,2]
["D",8,0.2,-0.07,0.2,0.14,0.88,0.14,0.0,0.035,2]
["D",8,0.88,-0.07,0.88,0.14,2.86,0.14,0.0,0.035,2]
["D",8,-0.34,0.0,0.0,0.0,0.0,1.86,90.0,0.035,2]
["D",8,-0.19,0.14,0.14,0.14,0.14,1.67,90.0,0.035,2]
["D",8,0.14,1.96,0.14,1.67,1.15,1.67,0.0,0.035,2]
["D",8,1.15,1.96,1.15,1.67,1.96,1.67,0.0,0.035,2]
["D",8,1.96,1.96,1.96,1.67,2.56,1.67,0.0,0.035,2]
["T",9,0.0,-0.54,0.065,"1  PLANTA BAIXA  |  WC-01",0]
["L",9,0.0,-0.5595,0.89375,-0.5595]
["T",9,0.0,-0.5985,0.0312,"ESCALA DE REFERÊNCIA 1:25",0]
["T",13,0.0,-0.68,0.032,"Redibujo desde JPG: 3,06 m y 2,72 m calibrados; geometría interior aproximada.",0]
''')
view=[]
for x,y,X,Y in [(0,0,3.06,.14),(0,2.78,3.06,2.92),(0,.14,.14,2.78),(2.86,.14,3.06,2.78)]:view+=hat(2,x,y,X,Y,1,'SOLID')
view+=parse('''
["L",3,0.14,2.44,2.86,2.44]
["L",3,0.14,2.42,2.86,2.42]
["T",9,1.92,2.49,0.037,"FORRO DE GESSO",0]
''')
view += [['L',3,x,.14,x,2.42] for x in [.59,1.04,1.49,1.94,2.39,2.84]]+[['L',3,.14,y,2.86,y] for y in [.59,1.04,1.49,1.94,2.39]]
view+=hat(4,.15,.83,1.15,.98,.00755906)
view+=parse('''
["P",4,1,0.15,0.98,1.15,0.98,1.15,1.13,0.15,1.13]
["L",4,0.15,1.0,1.15,1.0]
["P",6,0,0.66,1.0,0.66,1.19,0.62,1.22,0.54,1.22]
["P",6,0,0.69,1.0,0.69,1.19,0.65,1.25,0.54,1.25]
["P",6,1,0.61,0.99,0.74,0.99,0.74,1.015,0.61,1.015]
["P",6,0,0.61,0.83,0.61,0.69,0.68,0.67,0.71,0.72,0.66,0.77,0.65,0.83]
["C",6,0.66,0.67,0.024]
["P",5,1,1.38,0.57,1.75,0.57,1.75,0.88,1.38,0.88]
["P",5,1,1.4,0.88,1.73,0.88,1.73,0.91,1.4,0.91]
["E",5,1.565,0.56,0.22,0.0,0.21818182,0.0,6.28318531]
["P",5,1,1.35,0.56,1.39,0.48,1.45,0.4,1.46,0.16,1.67,0.16,1.68,0.4,1.74,0.48,1.78,0.56]
["P",5,1,1.45,0.14,1.68,0.14,1.68,0.16,1.45,0.16]
["P",7,1,1.95,0.14,1.98,0.14,1.98,2.42,1.95,2.42]
["P",7,1,2.78,0.14,2.81,0.14,2.81,2.42,2.78,2.42]
["L",11,1.98,1.95,2.78,1.95]
["P",4,1,1.95,0.14,2.02,0.14,2.02,0.19,1.95,0.19]
["P",6,0,2.46,2.07,2.46,2.19,2.35,2.19]
["E",6,2.33,2.18,0.075,0.0,0.21333333,0.0,6.28318531]
["P",6,1,2.36,1.4,2.46,1.4,2.46,1.44,2.36,1.44]
["L",6,2.41,1.42,2.47,1.42]
''')
for x,y,X,Y,tx,ty,t in [( .25,2.43,-.12,2.43,-.34276,2.43616,'FORRO DE GESSO'),(.26,2.16,-.12,2.16,-.41696,2.16616,'CERÂMICA 45 x 45 cm'),(.67,1.22,-.13,1.43,-.41212,1.43616,'MISTURADOR DE MESA'),(.25,.96,-.12,1,-.46148,1.00616,'BANCADA E FRONTISPÍCIO'),(.23,.85,-.12,.79,-.3576,.79616,'SAIA DE MÁRMORE'),(.66,.68,-.12,.65,-.2092,.65616,'SIFÃO'),(2.33,2.18,3.18,2.18,3.195,2.18616,'CHUVEIRO DE PAREDE'),(2.42,1.42,3.18,1.42,3.195,1.42616,'MISTURADOR'),(1.75,.58,3.18,.58,3.195,.58616,'BACIA MONOBLOCO')]:
    view += [['L',9,x,y,X,Y],['C',9,x,y,.00364],['T',9,tx,ty,.028,t,0]]
view+=parse('''
["D",8,-0.16,0.14,0.0,0.14,0.0,2.44,90.0,0.035,2]
["D",8,0.14,-0.16,0.14,0.14,2.86,0.14,0.0,0.035,2]
["D",8,0.1,0.14,0.15,0.14,0.15,0.98,90.0,0.035,2]
["T",9,2.35,0.45,0.035,"+0,045 (N.A.)",0]
["T",9,2.35,0.36,0.035,"0,00 (N.O.)",0]
["T",9,0.0,-0.46,0.065,"2  VISTA 01  |  WC-01",0]
["L",9,0.0,-0.4795,0.75075,-0.4795]
["T",9,0.0,-0.5185,0.0312,"ESCALA DE REFERÊNCIA 1:25",0]
''')
counter=hat(4,0,0,.5,.03,.00188976)+hat(4,0,-.15,.022,0,.00138583)+hat(4,.478,.03,.5,.18,.00138583)
counter+=parse('''
["L",1,0.5,-0.21,0.5,0.24]
["L",1,0.512,-0.21,0.512,0.24]
["P",5,1,0.15,-0.008,0.35,-0.008,0.35,-0.018,0.15,-0.018]
''')
counter += [['P',5,0,*[v for i in range(41) for v in (round(.165+.17*i/40,8),round(-.018-.12*max(0,math.sin(math.pi*i/40))**.88,8))]]]
counter+=parse('''
["P",6,0,0.39,0.032,0.39,0.19,0.387,0.207,0.377,0.218,0.361,0.224,0.238,0.224,0.238,0.207,0.355,0.207,0.368,0.203,0.373,0.192,0.373,0.032]
["P",6,1,0.356,0.03,0.412,0.03,0.412,0.039,0.356,0.039]
["L",6,0.238,0.204,0.26,0.204]
''')
counter += [['L',10,.25,round(-.23+.04*i,3),.25,round(-.208+.04*i,3)] for i in range(13)]
counter+=parse('''
["D",8,0.0,0.255,0.0,0.18,0.5,0.18,0.0,0.011,3]
["D",8,-0.04,-0.15,0.0,-0.15,0.0,0.0,90.0,0.011,3]
["D",8,-0.04,0.0,0.0,0.0,0.0,0.03,90.0,0.01,3]
["D",8,0.545,0.03,0.5,0.03,0.5,0.18,90.0,0.011,3]
["L",9,0.489,0.12,0.56,0.12]
["C",9,0.489,0.12,0.00156]
["T",9,0.575,0.12264,0.012,"FRONTISPÍCIO EM MÁRMORE",0]
["L",9,0.012,-0.105,0.12,-0.105]
["C",9,0.012,-0.105,0.00156]
["T",9,0.135,-0.10236,0.012,"SAIA EM MÁRMORE",0]
["T",9,0.136,-0.125,0.01,"BRANCO NACIONAL · H=15 cm",0]
["T",9,0.0,-0.29,0.025,"3  BANCADA BA-01",0]
["L",9,0.0,-0.2975,0.22,-0.2975]
["T",9,0.0,-0.3125,0.012,"ESCALA DE REFERÊNCIA 1:5",0]
["T",13,0.0,-0.39,0.012,"Cotas legibles: 0,50 / 0,03 / 0,15 m. Curvas y grifería aproximadas.",0]
''')
threshold=hat(2,-.24,-.055,.28,0,.00346457)+hat(2,-.24,0,0,.045,.00283465)+hat(2,.04,0,.28,.04,.00251969)
threshold += [rect(3,-.24,.045,0,.05),rect(3,.04,.04,.28,.045)]
threshold+=hat(4,0,.02,.04,.05,.00188976)
threshold+=parse('''
["P",7,1,-0.015,0.05,0.0,0.05,0.0,0.18,-0.015,0.18]
["P",7,1,-0.03,0.05,-0.015,0.05,-0.015,0.18,-0.03,0.18]
["P",7,1,0.04,0.045,0.055,0.045,0.055,0.18,0.04,0.18]
["P",7,1,0.055,0.045,0.07,0.045,0.07,0.18,0.055,0.18]
["L",9,-0.03,0.153,-0.09,0.153]
["C",9,-0.03,0.153,0.00143]
["T",9,-0.19245,0.15542,0.011,"ALIZAR EM VISTA",0]
["L",9,-0.015,0.112,-0.09,0.112]
["C",9,-0.015,0.112,0.00143]
["T",9,-0.19828,0.11442,0.011,"BATENTE EM VISTA",0]
["L",9,0.07,0.153,0.12,0.153]
["C",9,0.07,0.153,0.00143]
["T",9,0.135,0.15542,0.011,"ALIZAR EM VISTA",0]
["L",9,0.055,0.112,0.12,0.112]
["C",9,0.055,0.112,0.00143]
["T",9,0.135,0.11442,0.011,"BATENTE EM VISTA",0]
["L",9,0.035,0.033,0.12,0.025]
["C",9,0.035,0.033,0.00143]
["T",9,0.135,0.02742,0.011,"BAGUETE EM MÁRMORE",0]
["T",9,0.136,0.01,0.01,"BRANCO NACIONAL",0]
["L",9,-0.15,0.02,-0.26,0.02]
["C",9,-0.15,0.02,0.00143]
["T",9,-0.3333,0.02242,0.011,"CONTRAPISO",0]
["L",9,-0.15,-0.032,-0.26,-0.032]
["C",9,-0.15,-0.032,0.00143]
["T",9,-0.29832,-0.02958,0.011,"LAJE",0]
["L",8,-0.13,0.05,-0.13,0.115]
["P",12,1,-0.13,0.05,-0.142,0.062,-0.118,0.062]
["T",9,-0.118,0.102,0.011,"+0,05 (N.A.)",0]
["T",9,-0.118,0.082,0.01,"0,00 (N.O.)",0]
["L",8,0.17,0.045,0.17,0.11]
["P",12,1,0.17,0.045,0.158,0.057,0.182,0.057]
["T",9,0.182,0.097,0.011,"+0,045 (N.A.)",0]
["T",9,0.182,0.077,0.01,"0,00 (N.O.)",0]
["D",8,0.0,0.075,0.0,0.05,0.04,0.05,0.0,0.009,3]
["D",8,-0.055,0.02,0.0,0.02,0.0,0.05,90.0,0.009,3]
["T",9,-0.24,-0.115,0.025,"4  BAGUETE BG-02",0]
["L",9,-0.24,-0.1225,-0.02,-0.1225]
["T",9,-0.24,-0.1375,0.012,"ESCALA DE REFERÊNCIA 1:5",0]
["T",13,-0.24,-0.215,0.011,"Desnivel terminado 5 mm; espesor de capas no verificado.",0]
''')
SPECS=[
('planta','WC-01 - Detalle constructivo de baño, planta y shaft',plan,80,9,9,4,'1:25',['planta de baño','wet area','shaft','ducha']),
('vista','WC-01 - Detalle constructivo, vista interior y revestimiento',view,79,3,5,0,'1:25',['vista interior','elevation','ceramica','sanitarios']),
('ba01','BA-01 - Detalle constructivo, corte de mesada y lavatorio',counter,41,4,3,0,'1:5',['mesada','countertop','marmol','section']),
('bg02','BG-02 - Detalle constructivo, umbral de mármol y niveles',threshold,50,2,4,0,'1:5',['umbral','threshold','contrapiso','section'])]
def main():
    out=pathlib.Path(os.environ.get('RUNNER_TEMP','/tmp'))
    pack=out/'WC01-publication.zip'; rows=[]
    with zipfile.ZipFile(pack,'w',zipfile.ZIP_DEFLATED) as z:
        for slug,name,data,n,nd,nh,ni,scale,tags in SPECS:
            doc=ezdxf.new('R2010');doc.units=6;doc.header['$MEASUREMENT']=1
            for l,c,w in zip(LAYERS[1:],COLORS[1:],WEIGHTS[1:]):doc.layers.new(l,dxfattribs={'color':c,'lineweight':w})
            if slug=='planta':
                for b,entities in blocks.items():emit(doc.blocks.new(b),entities)
            emit(doc.modelspace(),data)
            f=out/('WC01_'+slug+'.dxf');doc.saveas(f)
            check=ezdxf.readfile(f);m=check.modelspace()
            assert not check.audit().errors and check.units==6
            assert len(m)==n,(slug,len(m),n)
            assert (len(m.query('DIMENSION')),len(m.query('HATCH')),len(m.query('INSERT')))==(nd,nh,ni)
            rows.append({'id':'arq-20261201-wc01-detalle-'+slug,'name':name,'category':'detail','category_title':'Detalles constructivos / Construction details','tags':['detalle constructivo','WC-01','bathroom','DXF','editable','free','reference redraw','redibujo aproximado','escala de referencia '+scale,'source-jpg-0eec006dea0029624e1dc8dd52f09f57',*tags],'dwg':'dwg/'+f.name})
            z.write(f,'blackline_ready/dwg/'+f.name)
            print(slug,Counter(e.dxftype() for e in m),flush=True)
        z.writestr('blackline_ready/manifests/block_catalog.json',json.dumps({'items':rows},ensure_ascii=False))
    if os.environ.get('GITHUB_ENV'):
        with open(os.environ['GITHUB_ENV'],'a') as f:f.write('PACKAGE_FILE='+str(pack)+'\n')
if __name__=='__main__':main()
