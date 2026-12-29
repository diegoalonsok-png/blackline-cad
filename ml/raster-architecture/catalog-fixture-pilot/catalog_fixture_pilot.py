"""Research-only stock block matching; no OCR, ML training, or web requests.
Source evidence is global calibrated raster only. Catalog block definitions are unchanged.
"""
import argparse, json, math, pathlib, hashlib, itertools
from dataclasses import dataclass, asdict
import ezdxf
from ezdxf import path, bbox, disassemble
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd, signal

KINDS={1:'cooktop',2:'cooktop',3:'kitchen_sink',4:'kitchen_sink',6:'fridge',7:'wc',8:'bidet',9:'vanity',10:'shower',11:'bath',12:'basin',13:'bed',14:'bed',15:'wardrobe',16:'dresser',17:'desk',18:'table',19:'sofa',20:'table'}
LAYERS={'wc':'A-FIXTURE-WC','bidet':'A-FIXTURE-BIDET','vanity':'A-FIXTURE-VANITY','shower':'A-FIXTURE-SHOWER','bath':'A-FIXTURE-BATH','basin':'A-FIXTURE-BASIN','bed':'A-FURN-BED','wardrobe':'A-FURN-WARDROBE','dresser':'A-FURN-DRESSER','desk':'A-FURN-DESK','table':'A-FURN-TABLE','sofa':'A-FURN-SOFA','cooktop':'A-KITCHEN-COOKTOP','fridge':'A-KITCHEN-FRIDGE','kitchen_sink':'A-KITCHEN-SINK'}
@dataclass(frozen=True)
class Frame:
    xmin:float; ymin:float; xmax:float; ymax:float; ppm:float
    @property
    def shape(self):return (round((self.ymax-self.ymin)*self.ppm)+1,round((self.xmax-self.xmin)*self.ppm)+1)
    def xy(self,p):return ((p[0]-self.xmin)*self.ppm,(self.ymax-p[1])*self.ppm)
    def world(self,x,y):return (self.xmin+x/self.ppm,self.ymax-y/self.ppm)

@dataclass
class Block:
    key:str; kind:str; name:str; geometry:list; width:float; depth:float; sha:str

def load_catalog(root):
    p=root/'assets/architecture-demand-v1'; cat=json.loads((p/'catalog.json').read_text());assert cat['units']=='m' and cat['schema']=='cad2d-architecture-metadata-v1'
    entries=[]
    for row in cat['blocks']:
        n=int(row['key'].split('-')[-1]);
        if n not in KINDS: continue
        raw=(p/(row['key']+'.json')).read_bytes();b=json.loads(raw);assert b['id']==row['id'] and b['width']==row['width'] and b['depth']==row['depth']
        assert all(v[0] in {'line','rect','circle','ellipse'} and all(math.isfinite(q) for q in v[1:]) for v in b['parts'])
        entries.append(Block(row['key'],KINDS[n],row['id'],b['parts'],b['width'],b['depth'],hashlib.sha256(raw).hexdigest()))
    return entries

def define(doc,b):
    name='BL_ORIGINAL_'+b.key.replace('-','_').upper()
    if name in doc.blocks:return name
    block=doc.blocks.new(name,base_point=(0,0,0));a={'layer':'0'}
    for e in b.geometry:
        q=e[1:];t=e[0]
        if t=='line':block.add_line(q[:2],q[2:],dxfattribs=a)
        elif t=='rect':
            x,y,w,h=q;block.add_lwpolyline([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],close=True,dxfattribs=a)
        elif t=='circle':block.add_circle(q[:2],q[2],dxfattribs=a)
        elif t=='ellipse':
            x,y,rx,ry=q; major=(rx,0,0) if rx>=ry else (0,ry,0);block.add_ellipse((x,y),major_axis=major,ratio=min(rx,ry)/max(rx,ry),dxfattribs=a)
    return name

def insert(doc,b,origin,rotation,scale):
    layer=LAYERS[b.kind];
    if layer not in doc.layers:doc.layers.new(layer,dxfattribs={'color':7})
    return doc.modelspace().add_blockref(define(doc,b),origin,dxfattribs={'layer':layer,'rotation':rotation,'xscale':scale,'yscale':scale,'zscale':scale})

def draw_entities(entities,frame,*,width=1,skip=frozenset()):
    h,w=frame.shape;im=Image.new('L',(w,h),255);d=ImageDraw.Draw(im)
    for e in disassemble.recursive_decompose(entities):
        if e.dxf.layer in skip:continue
        try:
            p=path.make_path(e); pts=[frame.xy(v) for v in p.flattening(.002,segments=8)]
            if len(pts)>1:d.line(pts,fill=0,width=width)
        except (TypeError,ValueError,NotImplementedError,AttributeError):
            # Dimensions/text/hatch excluded by explicit input fixture preprocessing.
            continue
    return im

def actual_ink(im):
    # Local paper maximum reduces illumination variation but does not infer objects.
    pix=np.array(im.convert('L'));bg=nd.maximum_filter(pix,size=31); norm=np.minimum(255,255*pix.astype(float)/np.maximum(bg,1));return norm<155

def template(b,ppm,rot,scale,pad=3):
    d=ezdxf.new();e=insert(d,b,(0,0),rot,scale);bb=bbox.extents(e.virtual_entities());lo=np.array(tuple(bb.extmin)[:2]);hi=np.array(tuple(bb.extmax)[:2]);frame=Frame(lo[0]-pad/ppm,lo[1]-pad/ppm,hi[0]+pad/ppm,hi[1]+pad/ppm,ppm)
    mask=np.array(draw_entities([e],frame,width=max(1,round(ppm*.012))))<128
    return mask,frame

def corr(img,k):return signal.fftconvolve(img.astype(np.float32),k[::-1,::-1].astype(np.float32),mode='valid')

def iou(a,b):
    x=max(0,min(a[2],b[2])-max(a[0],b[0]));y=max(0,min(a[3],b[3])-max(a[1],b[1]));return x*y/max(1e-9,(a[2]-a[0])*(a[3]-a[1])+(b[2]-b[0])*(b[3]-b[1])-x*y)

def detect(im,frame,blocks,*,scales=(.8,.9,1.,1.1,1.2),min_support=.94,min_precision=.90,min_score=.94,margin=.10):
    obs=actual_ink(im);tol=max(1,round(frame.ppm*.018));obs_near=nd.distance_transform_edt(~obs)<=tol;out=[]
    for b in blocks:
        for rot,scale in itertools.product((0,90,180,270),scales):
            mask,f=template(b,frame.ppm,rot,scale);h,w=mask.shape
            if min(h,w)<8 or h>obs.shape[0] or w>obs.shape[1] or mask.sum()<30:continue
            near=nd.distance_transform_edt(~mask)<=tol
            sup=np.clip(corr(obs_near,mask)/mask.sum(),0,1)
            evidence=np.maximum(1,corr(obs,np.ones_like(mask)))
            prec=np.clip(corr(obs,near)/evidence,0,1)
            score=2*sup*prec/np.maximum(1e-6,sup+prec)
            # Candidate records with independent original evidence, including ambiguity.
            good=(sup>=.72)&(prec>=.71)&(score>=.69)
            good &= score>=nd.maximum_filter(score,size=max(5,round(frame.ppm*.12)))-1e-7
            yy,xx=np.where(good)
            order=np.argsort(score[yy,xx])[-20:]
            for i in order:
                y,x=int(yy[i]),int(xx[i]);cx,cy=frame.world(x,y);origin=(cx-f.xmin,cy-f.ymax);box=(cx+3/frame.ppm,cy-(h-4)/frame.ppm,cx+(w-4)/frame.ppm,cy-3/frame.ppm)
                out.append(dict(key=b.key,kind=b.kind,rotation=rot,scale=scale,origin=origin,bounds=box,x=x,y=y,score=float(score[y,x]),support=float(sup[y,x]),precision=float(prec[y,x])))
    out.sort(key=lambda c:c['score'],reverse=True);selected=[];review=[];suppressed=[]
    for c in out:
        if any(iou(c['bounds'],q['bounds'])>.23 for q in selected+review):continue
        alternatives=[q for q in out if q['kind']!=c['kind'] and iou(c['bounds'],q['bounds'])>.36];second=max([q['score'] for q in alternatives],default=0.)
        c['class_margin']=c['score']-second;c['alternative']=max(alternatives,key=lambda q:q['score'])['kind'] if alternatives else None
        c['state']='proposal' if c['score']>=min_score and c['support']>=min_support and c['precision']>=min_precision and c['class_margin']>=margin else 'review'
        (selected if c['state']=='proposal' else review).append(c)
    # Remove only corroborated original ink proximate to inserted template. Residual remains review.
    explained=np.zeros_like(obs);by={b.key:b for b in blocks}
    for c in selected:
        mask,_=template(by[c['key']],frame.ppm,c['rotation'],c['scale']);r=nd.distance_transform_edt(~mask)<=tol;h,w=r.shape;y,x=c['y'],c['x'];explained[y:y+h,x:x+w]|=r
    return selected,review,obs & ~explained

def synthetic(blocks,seed,ppm=85):
    rng=np.random.default_rng(seed);doc=ezdxf.new('R2000');doc.units=6;m=doc.modelspace();doc.layers.new('A-WALLS',dxfattribs={'color':7});a={'layer':'A-WALLS'}
    # Public catalogue templates are independent of these layouts; no training on holdout positions/rotation.
    for x0,y0,x1,y1 in [(0,0,8.6,.13),(0,5.4,8.6,5.54),(0,0,.13,5.54),(8.47,0,8.6,5.54),(3.0,0,3.13,2.4),(3.0,3.1,3.13,5.54)]:m.add_lwpolyline([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],close=True,dxfattribs=a)
    by={b.kind:b for b in blocks}; keys={b.key:b for b in blocks};gt=[]
    # Alternate geometry IDs when possible across seeds, all held-out layouts independently placed.
    entries=[('block-07',(.65,.8),90),('block-08',(1.75,.6),0),('block-10',(.4,3.55),0),('block-12',(1.75,3.6),180),('block-14' if seed%2 else 'block-13',(3.6,1.0),90),('block-19',(6.0,2.7),180)]
    # Rotating around catalogue base, then anchor by observed bbox min to deterministic room location.
    for key,pos,rot0 in entries:
        b=keys[key];rot=(rot0+90*(seed%4))%360;scale=[.9,1.,1.1][seed%3];temp=ezdxf.new();e=insert(temp,b,(0,0),rot,scale);bb=bbox.extents(e.virtual_entities());lo=np.array(tuple(bb.extmin)[:2]);hi=np.array(tuple(bb.extmax)[:2]);anchor=np.array(pos)+rng.uniform(-.08,.08,size=2);origin=anchor-lo
        e=insert(doc,b,tuple(origin),rot,scale);bb=bbox.extents(e.virtual_entities());gt.append(dict(kind=b.kind,key=b.key,origin=list(origin),rotation=rot,scale=scale,bounds=[*tuple(bb.extmin)[:2],*tuple(bb.extmax)[:2]]))
    return doc,Frame(-.15,-.15,8.75,5.69,ppm),gt

# Independently annotated public stock fixtures. IDs are source DXF handle groups (bbox from original CAD geometry), not raster guesses.
STOCK={
'amb-bano-01': [('shower',['9D']),('basin',['AC','AD','AE','AF','B0']),('wc',['B1','B2','B3','B4']),('bidet',['B5','B6','B7','B8','B9'])],
'amb-bano-03': [('shower',['A1']),('wc',['B0','B1','B2','B3']),('bidet',['B4','B5','B6','B7','B8']),('basin',['C1','C2','C3','C4','C5']),('basin',['C6','C7','C8','C9','CA'])],
'amb-suite-03':[('shower',['B5']),('wc',['C3','C4','C5','C6']),('bidet',['C7','C8','C9','CA','CB']),('basin',['CC','CD','CE','CF','D0']),('bed',['D5','D6','D7','D8','D9','DA'])],
}
def stock(root,name,ppm=85):
    doc=ezdxf.readfile(root/f'assets/ambientes/v1/{name}.dxf');assert doc.units==6
    include=[e for e in doc.modelspace() if e.dxf.layer not in {'COTAS','TEXTOS','PISO','MUROS-RELLENO'}];bb=bbox.extents(include);lo=tuple(bb.extmin);hi=tuple(bb.extmax);f=Frame(lo[0]-.15,lo[1]-.15,hi[0]+.15,hi[1]+.15,ppm);gt=[]
    for kind,handles in STOCK[name]:
        found=[doc.entitydb.get(h) for h in handles];assert all(found);bb=bbox.extents(found);gt.append(dict(kind=kind,source_handles=handles,bounds=[*tuple(bb.extmin)[:2],*tuple(bb.extmax)[:2]]))
    return include,f,gt

def score(pred,gt):
    hits=[];remaining=set(range(len(gt)));false=[]
    for c in pred:
        best=max(remaining,key=lambda i:iou(c['bounds'],gt[i]['bounds']),default=None)
        if best is not None and iou(c['bounds'],gt[best]['bounds'])>=.55 and c['kind']==gt[best]['kind']:
            g=gt[best];remaining.remove(best);a,b=c['bounds'],g['bounds'];err=math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2);hits.append(dict(kind=c['kind'],iou=iou(a,b),center_error_m=err,rotation_exact= g.get('rotation')==c['rotation'] if 'rotation' in g else None,scale_error=abs(g['scale']-c['scale']) if 'scale' in g else None))
        else:false.append(c)
    return dict(tp=len(hits),fp=len(false),fn=len(remaining),hits=hits,unmatched=[gt[i] for i in sorted(remaining)],false=false)

def run(root,out):
    out.mkdir(parents=True,exist_ok=True);blocks=load_catalog(root);by={b.key:b for b in blocks};reports=[]
    cases=[]
    for seed in (1,17,23,28):
        d,f,g=synthetic(blocks,seed);d.saveas(out/f'synth-{seed}-source.dxf');cases.append((f'synth-{seed}',list(d.modelspace()),f,g,'calibration' if seed==1 else 'heldout-layout',65 if seed==23 else 93))
    for name in STOCK:
        ent,f,gt=stock(root,name);cases.append((name,ent,f,gt,'heldout-stock-geometry',85))
    for name,ents,f,gt,split,jpgq in cases:
        image=draw_entities(ents,f,width=max(1,round(f.ppm*.012)));imgpath=out/(name+'.jpg');image.save(imgpath,quality=jpgq);image=Image.open(imgpath);pred,rev,rest=detect(image,f,blocks);doc=ezdxf.new('R2000');doc.units=6
        for c in pred:insert(doc,by[c['key']],c['origin'],c['rotation'],c['scale'])
        doc.saveas(out/(name+'-proposal-NOT-APPROVED.dxf'));Image.fromarray(np.uint8(~rest)*255).save(out/(name+'-residual.png'))
        m=score(pred,gt);report=dict(name=name,split=split,truth=gt,proposals=pred,review=rev,metrics=m);reports.append(report);print(name,split,{k:m[k] for k in ['tp','fp','fn']},'review',len(rev),flush=True)
    (out/'report.json').write_text(json.dumps({'catalogue':[{k:v for k,v in asdict(b).items() if k!='geometry'} for b in blocks],'cases':reports},indent=2));return reports
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--repo',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();run(a.repo,a.out)
