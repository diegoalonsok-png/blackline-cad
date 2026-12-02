"""Export experimental RGB checkpoint as bounded, non-executable JSON for local browser beta."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import torch

def main():
    p=argparse.ArgumentParser();p.add_argument("--checkpoint",required=True);p.add_argument("--out",required=True);p.add_argument("--source",default="local lab");a=p.parse_args()
    source=Path(a.checkpoint)
    state=torch.load(source,map_location="cpu",weights_only=True)
    pack={"format":"blackline-rgb-finish-v1","cap":.18,"source":a.source,"checkpoint_sha256":hashlib.sha256(source.read_bytes()).hexdigest(),"layers":[]}
    for i,shape in zip((0,2,4,6),((24,7,3,3),(24,24,3,3),(16,24,3,3),(3,16,1,1))):
        w=state[f"net.{i}.weight"];b=state[f"net.{i}.bias"]
        assert tuple(w.shape)==shape and tuple(b.shape)==(shape[0],) and torch.isfinite(w).all() and torch.isfinite(b).all()
        scale=max(float(w.abs().max())/127,1e-8)
        q=(w/scale).round().clamp(-127,127).to(torch.int8)
        pack["layers"].append({"shape":list(shape),"scale":scale,"weights":base64.b64encode(q.numpy().tobytes()).decode("ascii"),"bias":b.tolist()})
    Path(a.out).write_text(json.dumps(pack,separators=(",",":"),allow_nan=False),encoding="utf-8")
if __name__=="__main__":main()
