"""Second proposal experiment: exact scanline jambs + previously unseen groups.

The v1 holdout is permanently excluded. Train/validation keep their prior
family assignments; new holdout comes only from geometries not present anywhere
in v1's manifest. The original proposal gate and CAD contrast thresholds are
unchanged. This is research, not production.
"""
import argparse
from pathlib import Path
import train_doors as base

original_split=base.split_rows
original_proposals=base.proposals

def new_split(rows):
    first=original_split(rows)
    saved=base.SIZES
    try:
        base.SIZES={s:10000 for s in saved}
        all_groups=original_split(rows)
    finally:
        base.SIZES=saved
    old={q["group"] for q in first}
    unused=[q for q in all_groups if q["group"] not in old]
    selected=sorted(unused,key=lambda q:base.digest("door-v2-fresh-holdout:"+q["group"]))[:12]
    if len(selected)<5:raise ValueError("not enough untouched geometry groups for a new holdout")
    prior=[q for q in first if q["split"]!="holdout"]
    sealed=[{**q,"split":"holdout"} for q in selected]
    assert not ({q["group"] for q in sealed}&old)
    assert not ({q["wallFingerprint"] for q in sealed}&{q["wallFingerprint"] for q in first})
    print("V2 SPLIT",len(prior),len(sealed),"previous holdout excluded",sum(q["split"]=="holdout" for q in first),flush=True)
    return prior+sealed

def enhanced(rects,wall,gray,k):
    return original_proposals(rects,wall,gray,k,enhanced=True)

if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);args=a.parse_args()
    base.split_rows=new_split;base.proposals=enhanced
    base.run(args.out)
