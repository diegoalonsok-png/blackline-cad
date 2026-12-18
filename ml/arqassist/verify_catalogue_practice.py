"""Independent Python verification of native plan edits; never publish unreviewed geometry."""
import argparse
import json
import math
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
IDS = ('plan-075','plan-078','plan-086','plan-092','T-2D-075a','T-3D-150a','T-2D-L-075a','T-3D-H-150a')
TAGS = ('window-width','window-position')
EPS = 1e-6

def number(v):
    return type(v) in (int,float) and math.isfinite(v)

def vec(v,n):
    return isinstance(v,list) and len(v)==n and all(number(x) for x in v)

def source_path(id):
    if id not in IDS:
        raise ValueError('Unapproved source')
    folder = 'arq-catalogue' if id.startswith('plan-') else 'arq-tipologias'
    return 'assets/'+folder+'/v1/'+id+'.json'

def verify(p,src,id,tag,attempt=0):
    errors, warnings = [], []
    def require(ok,code):
        if not ok: errors.append(code)
    require(p.get('schema')=='blackline.architecture.v1' and p.get('units')=='m','invalid-schema-or-units')
    meta=p.get('practice',{})
    require(meta.get('id')==id+'--practice-'+tag and meta.get('sourceId')==id and meta.get('sourcePath')==source_path(id),'bad-provenance')
    require(meta.get('status')=='experimental-not-for-publication','bad-status')
    recovery=attempt>=5
    require(meta.get('strategy')==('recovery-clearance-first-5cm' if recovery else None),'bad-strategy')
    # The permitted change in this exercise is exactly one dimension of one existing window.
    strip=lambda x:{k:v for k,v in x.items() if k not in ('practice','name','code','openings')}
    require(strip(p)==strip(src),'unexpected-source-mutation')
    ops=p['openings']; old=src['openings']
    require(len(ops)==len(old),'opening-count')
    changed=[i for i,(a,b) in enumerate(zip(ops,old)) if a!=b]
    require(len(changed)==1,'expected-one-change')
    walls={}
    for w in p['walls']:
        key=w.get('id')
        if not isinstance(key,str) or key in walls or not vec(w.get('a'),2) or not vec(w.get('b'),2) or not number(w.get('thickness')) or w['thickness']<=0:
            errors.append('invalid-wall');continue
        length=math.dist(w['a'],w['b'])
        require(length>EPS,'zero-wall-length');walls[key]=length
    ranges={}
    for i,o in enumerate(ops):
        host=o.get('host');off=o.get('offset');width=o.get('width')
        if host not in walls or not number(off) or not number(width) or width<=0:
            errors.append('invalid-opening');continue
        lo,hi=off-width/2,off+width/2
        require(lo>=-EPS and hi<=walls[host]+EPS,'opening-outside-host')
        if i in changed:
            require(lo>=.05-EPS and hi<=walls[host]-.05+EPS and width>=.5,'window-clearance')
        ranges.setdefault(host,[]).append((lo,hi,i))
    for intervals in ranges.values():
        intervals.sort()
        for a,b in zip(intervals,intervals[1:]):
            gap=.05 if a[2] in changed or b[2] in changed else 0
            require(a[1]+gap<=b[0]+EPS,'overlapping-openings')
    if len(changed)==1:
        i=changed[0];a,b=ops[i],old[i];field='width' if tag=='window-width' else 'offset'
        require(a.get('kind')==b.get('kind')=='framed-window','not-window')
        require({k:v for k,v in a.items() if k!=field}=={k:v for k,v in b.items() if k!=field},'unauthorized-opening-edit')
        require(number(a.get(field)) and number(b.get(field)) and abs(abs(a[field]-b[field])-(.05 if recovery else .1))<=EPS,'incorrect-edit-distance')
        require(meta.get('change')=={'openingIndex':i,'host':b.get('host'),'field':field,'before':b.get(field),'after':a.get(field)},'incorrect-edit-record')
    room_ids=set();bounds=[]
    for r in p['rooms']:
        q=r.get('clearBounds');key=r.get('id')
        if not isinstance(key,str) or key in room_ids or not vec(q,4) or min(q[2:])<=EPS:
            errors.append('invalid-room');continue
        room_ids.add(key);bounds.append(q)
    for i,a in enumerate(bounds):
        for b in bounds[i+1:]:
            require(min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0])<=EPS or min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1])<=EPS,'room-overlap')
    missing=0
    for b in p['blocks']:
        require(isinstance(b.get('catalogId'),str) and bool(b['catalogId']) and b.get('scale')==1 and vec(b.get('point'),2),'invalid-native-block')
        if 'envelope' not in b: missing+=1
        else: require(vec(b['envelope'],4) and min(b['envelope'][2:])>0,'invalid-block-envelope')
    if missing: warnings.append(f'{missing} blocks without explicit envelopes; furniture clearance not verified')
    warnings.append('Native schema and permitted window edit only; rendered wall cuts, full circulation, lighting and regulations require separate review.')
    return {'accepted':not errors,'errors':sorted(set(errors)),'warnings':warnings}

def run(out):
    out=out.resolve()
    if out==ROOT or ROOT in out.parents:
        raise ValueError('Use a new external practice output directory')
    out.mkdir(parents=True,exist_ok=False)
    sources={id:json.loads((ROOT/source_path(id)).read_text()) for id in IDS}
    pending={(id,tag) for id in IDS for tag in TAGS}
    accepted=[]; attempts=[]
    with tempfile.TemporaryDirectory(prefix='arq-practice-') as tmp:
        for attempt in range(9):
            if not pending: break
            folder=Path(tmp)/str(attempt)
            subprocess.run(['node',str(ROOT/'ml/arqassist/catalogue_practice.cjs'),str(folder),str(attempt)],cwd=ROOT,check=True)
            for id,tag in sorted(pending):
                key=id+'--practice-'+tag
                file=folder/(key+'.json')
                if not file.is_file():
                    verdict={'accepted':False,'errors':['no-candidate'],'warnings':[]}
                else:
                    try:
                        p=json.loads(file.read_text())
                        verdict=verify(p,sources[id],id,tag,attempt)
                    except (ValueError,TypeError,KeyError,IndexError,AttributeError) as e:
                        verdict={'accepted':False,'errors':['invalid-candidate: '+str(e)],'warnings':[]}
                attempts.append({'id':key,'attempt':attempt+1,'strategy':'clearance-first-5cm' if attempt>=5 else 'standard-10cm',**verdict})
                if verdict['accepted']:
                    p['practice']['independentVerification']={'scope':'native-window-edit','attempt':attempt+1,'warnings':verdict['warnings']}
                    (out/(key+'.json')).write_text(json.dumps(p,indent=2,allow_nan=False)+'\n')
                    accepted.append(key)
            pending={(id,tag) for id,tag in pending if id+'--practice-'+tag not in accepted}
    from collections import Counter
    failures=Counter(code for a in attempts if not a['accepted'] for code in a['errors'])
    report={'accepted':accepted,'rejected':[id+'--practice-'+tag for id,tag in sorted(pending)],'attempts':attempts,'error_frequency':dict(failures.most_common()),'adaptive_recovery_used':any(a['attempt']>5 for a in attempts),'all_rejected':not accepted,'requires_generator_review':bool(pending),'production_promoted':False}
    if pending:
        report['next_action']='Review generator and affected source geometry against error_frequency; add regression tests before rerunning. Do not weaken verifier or publish rejected candidates.'
    (out/'verification-report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({'accepted':len(accepted),'rejected':len(pending),'attempts':len(attempts)}))
    if pending: raise SystemExit('Practice incomplete; rejected candidates not saved as accepted')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,required=True)
    run(parser.parse_args().out)
