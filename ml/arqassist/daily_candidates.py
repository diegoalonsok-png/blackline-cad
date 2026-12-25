"""Hourly bounded candidate search. Evaluation only; no unvalidated production promotion."""
import argparse, datetime, json, subprocess, sys
from pathlib import Path

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--benchmark',type=Path,required=True)
    a=p.parse_args(); a.out.mkdir(parents=True,exist_ok=True)
    geometry=json.loads(a.benchmark.read_text())['metrics']
    if geometry['total']!=100 or geometry['complete']<59 or geometry['negativePassed']!=geometry['negativeTotal']:
        raise RuntimeError('CAD geometry regression; candidate selection blocked')
    day=datetime.datetime.now(datetime.timezone.utc).date()
    step=int(datetime.datetime.now(datetime.timezone.utc).timestamp()//3600)
    # Fixed reference and two bounded alternatives; vary training effort every hour,
    # never change the evaluation templates or use failed evaluation cases for training.
    configs=[(100,10000),(60+10*(step%7),10000),(100+10*(step%5),15000)]
    candidates=[]
    for i,(epochs,count) in enumerate(configs):
        dest=a.out/f'candidate-{i}.json'
        subprocess.run([sys.executable,str(Path(__file__).with_name('train_intents.py')),'--epochs',str(epochs),'--colloquial-count',str(count),'--output',str(dest)],check=True)
        r=json.loads(dest.read_text())['report']
        assert r['colloquial_holdout_examples']==500
        candidates.append({'file':dest.name,'epochs':epochs,'examples':count,'report':r})
    base=candidates[0]['report']
    def score(r): return (r['colloquial_holdout_accuracy'],r['heldout_accuracy'])
    eligible=[c for c in candidates if c['report']['heldout_accuracy']>=base['heldout_accuracy'] and all(c['report']['colloquial_by_label'][k]['correct']>=v['correct'] for k,v in base['colloquial_by_label'].items())]
    best=max(eligible,key=lambda c:score(c['report']))
    improved=score(best['report'])>score(base)
    result={'date_utc':str(day),'geometry':geometry,'candidates':candidates,'selected':best['file'],'improved_over_reference':improved,'production_promoted':False,'limitations':['Fixed synthetic template holdouts are development metrics, not independent real-world generalization.','Geometry is assessed independently of candidate weights; candidate is not yet wired to CAD.','No automatic code changes or user prompt collection.']}
    (a.out/'selection.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps({'selected':best['file'],'improved':improved,'geometry':geometry},ensure_ascii=False))
if __name__=='__main__':main()
