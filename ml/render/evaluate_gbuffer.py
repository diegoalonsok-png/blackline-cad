"""Evaluate the accepted tonal CNN on procedural 3D G-buffers painted by
the actual JavaScript Croquis Studio. Offline diagnostic; no production changes.
The analytic target is not a human rating or a photographic reference."""
import argparse
import json
import subprocess
from pathlib import Path
import numpy as np
import torch
from train_tones import Sketch, quantize, SIZE, HATCH, GRAIN, WASH

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--salida", required=True)
    a=ap.parse_args()
    torch.set_num_threads(2)
    source=Path(__file__).with_name("gbuffer_scenes.cjs")
    fixture=json.loads(subprocess.check_output(["node",str(source)],text=True))
    assert fixture["size"]==SIZE and len(fixture["scenes"])==32
    X=[]; Y=[]; B=[]; M=[]
    density=[(.38,.22,.18,.035),(.45,.23,.12,.07),(.30,.35,.03,.09),(.27,.38,.02,.02)]
    for scene in fixture["scenes"]:
        arr=lambda k: np.asarray(scene[k],dtype=np.float32).reshape(SIZE,SIZE)
        l,lum,mask,edge,base=map(arr,["light","lum","mask","edge","base"])
        eligible=arr("protected")==0
        assert eligible.any() and np.isfinite(base).all()
        features=np.zeros((11,SIZE,SIZE),np.float32)
        features[:7]=[l,lum,mask,edge,HATCH,GRAIN,WASH]
        style=scene["style"];features[7+style]=1.
        dl,dm,dh,dn=density[style]
        target=np.clip(1-dl*(1-l)-dm*(1-lum)-dh*HATCH*(1-l)+dn*(GRAIN-.5)+(.025*WASH if style==2 else 0),0,1)
        target[~eligible]=base[~eligible]
        X.append(features);Y.append(target[None]);B.append(base[None]);M.append(eligible[None])
    x,y,b,m=[torch.from_numpy(np.stack(v)) for v in (X,Y,B,M)]
    model=Sketch();model.load_state_dict(torch.load(a.checkpoint,map_location="cpu",weights_only=True))
    model,_=quantize(model);model.eval()
    with torch.no_grad():
        p=model(x)
        assert torch.isfinite(p).all()
        baseline=float((b[m]-y[m]).abs().mean())
        reports=[]
        for gain,cap in [(0.2,30/255),(.35,30/255),(.2,60/255)]:
            out=torch.where(m,(b+gain*(p-b).clamp(-cap,cap)).clamp(0,1),b)
            error=float((out[m]-y[m]).abs().mean())
            per={}
            for i,name in enumerate(fixture["styles"]):
                sm=m & (x[:,7+i:8+i]>.5)
                per[name]={"base_mae":float((b[sm]-y[sm]).abs().mean()),"candidate_mae":float((out[sm]-y[sm]).abs().mean())}
            protected=int((out[~m]!=b[~m]).sum())
            assert protected==0
            reports.append({"gain":gain,"cap":cap,"mae":error,"delta_vs_base":error-baseline,"protected_pixels_changed":protected,"styles":per,
              "max_tone_delta":float((out-b).abs().max()),"all_styles_nonregression":all(v["candidate_mae"]<=v["base_mae"] for v in per.values())})
    report={"status":"procedural raycast G-buffer + production JS paint; analytic tone diagnostic only",
       "scenes":len(x),"families":4,"views":2,"baseline_mae":baseline,"candidates":reports,
       "production_deployed":False,"webgl_capture_validated":False}
    Path(a.salida).write_text(json.dumps(report,indent=2,allow_nan=False),encoding="utf-8")
    print(json.dumps(report,indent=2,allow_nan=False))

if __name__=="__main__":main()
