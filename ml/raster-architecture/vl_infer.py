"""Run official open weights locally on CPU. This process reads JPG ONLY.
DXF references, calibration and stock labels are deliberately never loaded.
"""
import argparse,hashlib,json,os,time,platform,resource
from pathlib import Path
from PIL import Image
from vl_schema import PROMPT as QWEN_PROMPT,parse as qwen_parse
from vl_schema_simple import PROMPT as INTERN_PROMPT,parse as intern_parse
ROOT=Path(__file__).resolve().parents[2]
CASES=(("case-01","T-2D-055b",(433,235,654,604)),("case-02","T-2D-055b",(111,235,457,604)),("case-03","T-3D-100a",(319,172,472,457)))
MODELS={"qwen":"Qwen/Qwen3-VL-2B-Instruct","internvl":"OpenGVLab/InternVL3_5-2B-HF"}
def run(out,variant="qwen",max_seconds=180,max_tokens=700):
    import torch
    import transformers
    from huggingface_hub import HfApi,snapshot_download
    from transformers import AutoProcessor,AutoModelForImageTextToText
    out.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(min(4,os.cpu_count() or 2));torch.set_num_interop_threads(1)
    torch.manual_seed(7324)
    PROMPT,parse=(INTERN_PROMPT,intern_parse) if variant=='internvl' else (QWEN_PROMPT,qwen_parse)
    name=MODELS[variant];api=HfApi();info=api.model_info(name,files_metadata=True)
    license_=getattr(info.card_data,"license",None) if info.card_data else None
    if license_!="apache-2.0":raise RuntimeError(f"official license not confirmed: {license_}")
    snap=snapshot_download(name,revision=info.sha,allow_patterns=["*.json","*.safetensors","*.txt","*.model","*.jinja","*.tiktoken"],ignore_patterns=["*.py","*.bin","*.pt","*.pth"])
    card={"model":name,"revision":info.sha,"license":license_,"torch":torch.__version__,"transformers":transformers.__version__,"device":"cpu","dtype":"bfloat16","cpu":platform.processor(),"threads":torch.get_num_threads(),"promptSHA256":hashlib.sha256(PROMPT.encode()).hexdigest(),"cases":CASES,"max_seconds_per_case":max_seconds,"max_new_tokens":max_tokens,"remote_code":False}
    (out/"model.json").write_text(json.dumps(card,indent=2));print("VLM MODEL",json.dumps(card),flush=True)
    processor=AutoProcessor.from_pretrained(snap,trust_remote_code=False,local_files_only=True)
    model=AutoModelForImageTextToText.from_pretrained(snap,torch_dtype=torch.bfloat16,device_map={"":"cpu"},low_cpu_mem_usage=True,attn_implementation="sdpa",local_files_only=True,trust_remote_code=False).eval()
    print("VLM LOADED",variant,sum(p.numel() for p in model.parameters()),"rssKB",resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,flush=True)
    results=[]
    for code,source,crop in CASES:
        src=ROOT/"assets/arq-tipologias/v1"/(source+".jpg");beg=time.monotonic()
        with Image.open(src) as im:img=im.convert("RGB").crop(crop)
        original=img.size;fac=min(3,768/max(original));img=img.resize((round(original[0]*fac),round(original[1]*fac)),Image.Resampling.BICUBIC)
        # Actual PIL image in processor; no external inference endpoint.
        msgs=[{"role":"user","content":[{"type":"image","image":img},{"type":"text","text":PROMPT}]}]
        inputs=processor.apply_chat_template(msgs,add_generation_prompt=True,tokenize=True,return_dict=True,return_tensors="pt")
        inputs={k:(v.to(dtype=torch.bfloat16,device="cpu") if torch.is_tensor(v) and v.is_floating_point() else v.to("cpu") if torch.is_tensor(v) else v) for k,v in inputs.items()}
        with torch.inference_mode():
            output=model.generate(**inputs,do_sample=False,max_new_tokens=max_tokens,max_time=max_seconds,use_cache=True)
        n=inputs["input_ids"].shape[-1];tokens=output[0,n:];raw=processor.decode(tokens,skip_special_tokens=True)
        (out/(code+".raw.txt")).write_text(raw)
        p=parse(raw);p.update({"id":code,"imageSHA256":hashlib.sha256(src.read_bytes()).hexdigest(),"raster":original,"crop":crop,"source":source,"inferenceImageSize":img.size,"generatedTokens":int(tokens.numel()),"seconds":round(time.monotonic()-beg,2),"peakRSSKB":resource.getrusage(resource.RUSAGE_SELF).ru_maxrss})
        (out/(code+".prediction.json")).write_text(json.dumps(p,indent=2,ensure_ascii=False))
        print("VLM ACTUAL INFERENCE",json.dumps({"id":code,"tokens":p["generatedTokens"],"seconds":p["seconds"],"records":len(p["records"]),"rejected":len(p["rejected"]),"done":p["done"],"raw":raw},ensure_ascii=False),flush=True)
        results.append({k:p[k] for k in ("id","generatedTokens","seconds","done","strict","peakRSSKB")})
    (out/"inference-summary.json").write_text(json.dumps(results,indent=2))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);a.add_argument("--variant",choices=MODELS,default="qwen");a.add_argument("--max-seconds",type=int,default=180);a.add_argument("--max-tokens",type=int,default=700);z=a.parse_args();run(z.out,z.variant,z.max_seconds,z.max_tokens)
