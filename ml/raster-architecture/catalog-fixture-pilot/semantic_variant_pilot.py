"""Second research-only pass: learn labelled *source drawing variants* and fit a named original catalogue block.
No model API, no context classification, no production use. Source signatures are prototype descriptors, not exported shapes.
"""
import argparse, collections, itertools, json, math, pathlib, hashlib
from dataclasses import dataclass
import ezdxf
from ezdxf import bbox, path
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage as nd
from catalog_fixture_pilot import Frame, actual_ink, corr, iou, draw_entities, load_catalog, define, LAYERS

# Human annotations from source native entities; orientation of the semantic block follows rear/head feature, not room label.
# Training/reference source: previously tested stock models, plus suite01 (only labelled bathtub and bed).
DEV={
'amb-bano-01': [('shower',180,['9D','A2','A3','A4','A5','A6','A7','A8','A9']),('basin',0,['AC','AD','AE','AF','B0']),('wc',90,['B1','B2','B3','B4']),('bidet',90,['B5','B6','B7','B8','B9'])],
'amb-bano-03': [('shower',180,['A1','A6','A7','A8','A9','AA','AB','AC','AD']),('wc',90,['B0','B1','B2','B3']),('bidet',90,['B4','B5','B6','B7','B8']),('basin',90,['C1','C2','C3','C4','C5']),('basin',90,['C6','C7','C8','C9','CA'])],
'amb-suite-03':[('shower',180,['B5','BA','BB','BC','BD','BE','BF','C0','C1']),('wc',180,['C3','C4','C5','C6']),('bidet',270,['C7','C8','C9','CA','CB']),('basin',270,['CC','CD','CE','CF','D0']),('bed',90,['D5','D6','D7','D8','D9','DA'])],
'amb-suite-01':[('bath',90,['129','12A','12B','12C']),('bed',0,['FF','100','101','102','103','104'])],
}
# Different source CAD generator (segments/arcs instead of ambientes polylines). Full shower drain/head without measured enclosure is NOT annotated as box.
HOLD={
'ref-bath-toilette-150x120':[('wc',180,['1B','1C','1D','1E','1F','20','21','22','23','24','25','26']),('basin',0,['2B','2C','2D','2E','2F','30'])],
'ref-bath-linear-220x140':[('basin',0,['20','21','22','23','24','25']),('wc',180,['26','27','28','29','2A','2B','2C','2D','2E','2F','30','31'])],
'ref-bath-tub-shower-260x250':[('bath',0,['1C','1D','1E','1F','20','21','22','23','24','25']),('wc',270,['32','33','34','35','36','37','38','39','3A','3B','3C','3D']),('bidet',270,['3E','3F','40','41','42','43','44','45','46','47','48','49','4A']),('basin',180,['4F','50','51','52','53','54'])],
}
# Shower catalogue does not prove actual shower orientation/size when only fittings exist; require enclosure with source bbox. Bed and bath allow known 180 symmetry for axis scoring except head evidence.
MAP={'wc':'block-07','bidet':'block-08','bath':'block-11','shower':'block-10','bed':'block-13','basin':'dk-lavatorio'}
@dataclass
class Proto:
    source:str;kind:str;orientation:int;handles:list;lines:list;size:tuple;fingerprint:str

def rot(p,a):
    c=math.cos(math.radians(a));s=math.sin(math.radians(a));x,y=p;return (x*c-y*s,x*s+y*c)
def bounds(lines):
    q=np.concatenate([np.array(x) for x in lines]);lo=q.min(axis=0);hi=q.max(axis=0);return lo,hi

def source(root,n,entries,ppm=85):
    loc='assets/ambientes/v1' if n.startswith('amb-') else 'assets/arq-room-cad/v1';d=ezdxf.readfile(root/loc/(n+'.dxf'));assert d.units==6
    ents=[e for e in d.modelspace() if e.dxf.layer not in {'COTAS','TEXTOS','PISO','MUROS-RELLENO','A-DIMS','A-TEXT'}];bb=bbox.extents(ents);lo=tuple(bb.extmin);hi=tuple(bb.extmax);frame=Frame(lo[0]-.15,lo[1]-.15,hi[0]+.15,hi[1]+.15,ppm)
    protos=[];gt=[]
    for kind,orient,handles in entries:
        es=[d.entitydb.get(h) for h in handles];assert all(es);b=bbox.extents(es);gt.append(dict(kind=kind,rotation=orient,bounds=[*tuple(b.extmin)[:2],*tuple(b.extmax)[:2]],source_handles=handles))
        lines=[[rot((v.x,v.y),-orient) for v in path.make_path(e).flattening(.002,segments=8)] for e in es];lo,hi=bounds(lines);size=hi-lo;lines=[[tuple(np.array(p)-lo) for p in q] for q in lines]
        normalized=[[[round(p[0]/max(size),3),round(p[1]/max(size),3)] for p in q] for q in lines];fingerprint=hashlib.sha256(json.dumps(normalized,separators=(',',':')).encode()).hexdigest();protos.append(Proto(n,kind,orient,handles,lines,tuple(size),fingerprint))
    return ents,frame,gt,protos

def mask_proto(p,ppm,angle,sc):
    lines=[[rot((r[0]*sc,r[1]*sc),angle) for r in q] for q in p.lines];lo,hi=bounds(lines);pad=3/ppm;f=Frame(lo[0]-pad,lo[1]-pad,hi[0]+pad,hi[1]+pad,ppm);h,w=f.shape;im=Image.new('L',(w,h),255);d=ImageDraw.Draw(im)
    for q in lines:
        if len(q)>1:d.line([f.xy(t) for t in q],fill=0,width=max(1,round(ppm*.012)))
    return np.array(im)<128,f

def scan(im,f,bank):
    obs=actual_ink(im);tol=max(1,round(f.ppm*.021));nearobs=nd.distance_transform_edt(~obs)<=tol;out=[]
    for p in bank:
        for a,s in itertools.product((0,90,180,270),(.8,.9,1.,1.1,1.2)):
            mask,tf=mask_proto(p,f.ppm,a,s);h,w=mask.shape
            if h>obs.shape[0] or w>obs.shape[1] or min(h,w)<8 or mask.sum()<30:continue
            support=np.clip(corr(nearobs,mask)/mask.sum(),0,1);near=nd.distance_transform_edt(~mask)<=tol;precision=np.clip(corr(obs,near)/np.maximum(1,corr(obs,np.ones_like(mask))),0,1);score=2*support*precision/np.maximum(1e-6,support+precision)
            good=(support>=.55)&(precision>=.55)&(score>=.63)&(score>=nd.maximum_filter(score,size=max(5,round(f.ppm*.14)))-1e-7);ys,xs=np.where(good)
            for i in np.argsort(score[ys,xs])[-14:]:
                y,x=int(ys[i]),int(xs[i]);X,Y=f.world(x,y);b=(X+3/f.ppm,Y-(h-4)/f.ppm,X+(w-4)/f.ppm,Y-3/f.ppm)
                out.append(dict(kind=p.kind,source=p.source,handles=p.handles,fingerprint=p.fingerprint,rotation=a,prototype_scale=s,bounds=b,score=float(score[y,x]),support=float(support[y,x]),precision=float(precision[y,x])))
    out.sort(key=lambda c:c['score'],reverse=True);return out

def choose(raw,gate):
    ss,pp,ff,margin=gate;proposals=[];review=[]
    for c in raw:
        if any(iou(c['bounds'],q['bounds'])>.25 for q in proposals+review):continue
        alt=[q for q in raw if q['kind']!=c['kind'] and iou(c['bounds'],q['bounds'])>.33];diff=c['score']-max([q['score'] for q in alt],default=0.)
        x={**c,'margin':diff};good=c['score']>=ff and c['support']>=ss and c['precision']>=pp and diff>=margin
        (proposals if good else review).append(x)
    return proposals,review

def measure(pred,gt):
    available=set(range(len(gt)));hits=[];bad=[]
    for p in pred:
        i=max(available,key=lambda i:iou(p['bounds'],gt[i]['bounds']),default=None)
        if i is None or iou(p['bounds'],gt[i]['bounds'])<.50 or gt[i]['kind']!=p['kind']:bad.append(p);continue
        g=gt[i];available.remove(i);a,b=p['bounds'],g['bounds'];ce=math.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2);orient=(p['rotation']-g['rotation'])%360;hits.append({'kind':p['kind'],'iou':iou(a,b),'centre_error_m':ce,'orientation_exact':orient==0,'axis_exact':orient%180==0,'truth_index':i})
    return dict(tp=len(hits),fp=len(bad),fn=len(available),hits=hits,false=bad,unmatched=[gt[i] for i in sorted(available)])

def define_dk(doc,root):
    fn=root/'assets/blackline-dk-demand-v1/dk-lavatorio.json';r=json.loads(fn.read_text());assert r['id']=='dk-lavatorio';name='BL_ORIGINAL_DK_LAVATORIO'
    if name in doc.blocks:return name
    b=doc.blocks.new(name,base_point=(0,0));a={'layer':'0'}
    for x in r['e']:
        if x[0]=='L':b.add_line(x[1:3],x[3:5],dxfattribs=a)
        elif x[0]=='C':b.add_circle(x[1:3],x[3],dxfattribs=a)
        elif x[0]=='A':b.add_arc(x[1:3],x[3],x[4],x[5],dxfattribs=a)
        elif x[0]=='P':b.add_lwpolyline(list(zip(x[2][0::2],x[2][1::2])),close=bool(x[1]),dxfattribs=a)
        else:raise ValueError(x[0])
    return name

def fit_catalog(root,doc,p,cat):
    kind=p['kind'];a=p['rotation'];box=p['bounds'];wx=box[2]-box[0];wy=box[3]-box[1];width,depth=(wx,wy) if a%180==0 else (wy,wx)
    key=MAP[kind]
    if kind=='bed' and width<1.28:key='block-14'
    name=define_dk(doc,root) if key=='dk-lavatorio' else define(doc,cat[key]);block=doc.blocks[name];bb=bbox.extents(block);bw=bb.extmax.x-bb.extmin.x;bd=bb.extmax.y-bb.extmin.y;sx=width/bw;sy=depth/bd
    # Do not turn unknown shapes into unbounded distorted furniture. Shape choice only; true size from observed footprint.
    if not (.60<=sx<=1.65 and .60<=sy<=1.65 and max(sx,sy)/min(sx,sy)<=1.4):return None,'catalogue footprint incompatible'
    corners=[rot((x*sx,y*sy),a) for x in (bb.extmin.x,bb.extmax.x) for y in (bb.extmin.y,bb.extmax.y)];lo=np.min(corners,axis=0);origin=(box[0]-float(lo[0]),box[1]-float(lo[1]));layer=LAYERS[kind];
    if layer not in doc.layers:doc.layers.new(layer,dxfattribs={'color':7})
    e=doc.modelspace().add_blockref(name,origin,dxfattribs={'layer':layer,'rotation':a,'xscale':sx,'yscale':sy,'zscale':1});return e,dict(key=key,name=name,layer=layer,origin=origin,rotation=a,sx=sx,sy=sy)

def run(root,out):
    out.mkdir(parents=True,exist_ok=True);dev={n:source(root,n,gt) for n,gt in DEV.items()};bank=[p for i in dev.values() for p in i[3]];candidates={}
    # Leave-one-file-out development: no prototype from the source image being searched.
    for n,(ents,f,gt,ps) in dev.items():
        if n=='amb-suite-01':continue # added prototype source for bath and bed, not part of paired dev 14 comparator
        im=draw_entities(ents,f);im.save(out/(n+'-dev.jpg'),quality=88);im=Image.open(out/(n+'-dev.jpg'));candidates[n]=(scan(im,f,[p for p in bank if p.source!=n]),gt)
        print('scanned dev',n,len(candidates[n][0]),flush=True)
    gates=[(.80,.75,.82,.07),(.85,.80,.85,.08),(.90,.85,.89,.09),(.94,.90,.94,.10),(.75,.72,.78,.05)]
    table=[]
    for gate in gates:
        scores=[measure(choose(raw,gate)[0],gt) for raw,gt in candidates.values()];tp=sum(x['tp'] for x in scores);fp=sum(x['fp'] for x in scores);fn=sum(x['fn'] for x in scores);table.append({'gate':gate,'tp':tp,'fp':fp,'fn':fn});print('development gate',gate,tp,fp,fn)
    safe=[q for q in table if q['fp']==0];chosen=max(safe,key=lambda q:q['tp']) if safe else min(table,key=lambda q:(q['fp'],-q['tp']));gate=tuple(chosen['gate']);print('LOCKED',gate,flush=True)
    # Freeze the selected gate before any new source family image is read for detection.
    reports=[];cat={b.key:b for b in load_catalog(root)};fingerprints={p.fingerprint for p in bank}
    for n,entries in HOLD.items():
        ents,f,gt,truth_proto=source(root,n,entries);assert not any(p.fingerprint in fingerprints for p in truth_proto),'source signature leaked into heldout'
        im=draw_entities(ents,f);imgp=out/(n+'-heldout.jpg');im.save(imgp,quality=88);im=Image.open(imgp);raw=scan(im,f,bank);proposals,review=choose(raw,gate);doc=ezdxf.new('R2000');doc.units=6;kept=[];unfit=[]
        for p in proposals:
            e,info=fit_catalog(root,doc,p,cat)
            if e is None:unfit.append({**p,'why':info});continue
            # Independent re-rasterization of original *catalogue definition* against source JPG. Do not discard unmatched source ink.
            m=draw_entities([e],f);mask=np.array(m)<128;orig=actual_ink(im);nearobs=nd.distance_transform_edt(~orig)<=max(1,round(f.ppm*.02));p={**p,'insert':info,'catalogue_ink_support':float((mask&nearobs).sum()/max(1,mask.sum()))}
            # Keep unexplained ink always. If entire catalogue geometry uncorroborated, return as review instead of export.
            if p['catalogue_ink_support']<.50:doc.modelspace().delete_entity(e);unfit.append({**p,'why':'catalogue ink support < .50'});continue
            kept.append(p)
        doc.saveas(out/(n+'-proposal-NOT-APPROVED.dxf'));orig=actual_ink(im);mask=np.array(draw_entities(doc.modelspace(),f))<128;near=nd.distance_transform_edt(~mask)<=max(1,round(f.ppm*.02)) if mask.any() else np.zeros_like(mask);Image.fromarray(np.uint8(~(orig&~near))*255).save(out/(n+'-residual.png'))
        semantic=measure(proposals,gt);final=measure(kept,gt);reports.append(dict(name=n,truth=gt,heldout_geometry_fingerprints=[p.fingerprint for p in truth_proto],semantic=semantic,final=final,proposals=kept,unfit=unfit,review=review));print('HELDOUT',n,'semantic',semantic['tp'],semantic['fp'],semantic['fn'],'final',final['tp'],final['fp'],final['fn'],flush=True)
    dev_matches={n:measure(choose(raw,gate)[0],gt) for n,(raw,gt) in candidates.items()};report={'development_gate_comparison':table,'locked_gate':gate,'development_leave_one_file_out':dev_matches,'baseline_on_development_first_pass':{'tp':0,'fp':0,'fn':14},'bank':[{'source':p.source,'kind':p.kind,'orientation':p.orientation,'handles':p.handles,'fingerprint':p.fingerprint} for p in bank],'holdout':reports};(out/'variant-report.json').write_text(json.dumps(report,indent=2));return report
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--repo',required=True,type=pathlib.Path);p.add_argument('--out',required=True,type=pathlib.Path);a=p.parse_args();run(a.repo,a.out)
