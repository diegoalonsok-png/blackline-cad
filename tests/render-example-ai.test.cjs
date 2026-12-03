const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function loadModel(){
 const ctx={self:{}};vm.runInNewContext(fs.readFileSync('assets/render-ai/v1/cad3d-example-model.js','utf8'),ctx);
 return ctx.self.BlacklineExampleModel;
}
const core=require('../assets/cad3d-example-core.js');

test('bundled example-render model is a valid int8 PyTorch export',()=>{
 const m=loadModel();
 assert.equal(m.format,'blackline-example-render-v1');
 assert.equal(m.styleDim,64);
 const names=m.layers.map(l=>l.name);
 for(const n of ['style.convs.0.weight','style.head.2.weight','painter.e1.conv.weight','painter.e1.film.weight','painter.d1.conv.weight','painter.out.weight'])assert(names.includes(n),n);
 assert(fs.statSync('assets/render-ai/v1/cad3d-example-model.js').size<2e6,'model stays light for the browser');
});

test('style code and painting are deterministic, sized and opaque (image only)',()=>{
 const m=loadModel(),w=40,h=28,px=new Uint8ClampedArray(w*h*4),ex=new Uint8ClampedArray(32*24*4);
 for(let i=0;i<w*h;i++){px.set([(i*7)%255,(i*3)%255,180,255],i*4);}
 for(let i=0;i<32*24;i++){ex.set([230,(i*5)%255,200,255],i*4);}
 const code=core.styleCode(m,ex,32,24);
 assert.equal(code.length,64);assert(code.every(Number.isFinite));
 const a=core.paint(m,px,w,h,code),b=core.paint(m,px,w,h,code);
 assert.equal(a.length,w*h*4);assert.deepEqual(Array.from(a),Array.from(b));
 for(let i=3;i<a.length;i+=4)assert.equal(a[i],255);
 const other=core.styleCode(m,new Uint8ClampedArray(32*24*4).fill(40),32,24);
 assert.notDeepEqual(Array.from(core.paint(m,px,w,h,other)),Array.from(a),'a different example paints differently');
});

test('worker loads the local engine and the R2-served model path; nothing uploaded',()=>{
 const wk=fs.readFileSync('assets/cad3d-example-worker.js','utf8');
 assert(wk.includes("'render-ai/v1/cad3d-example-model.js'"));
 assert(wk.includes('vendor/tfjs/tf-core.min.js')&&wk.includes('vendor/tfjs/tf-backend-webgl.min.js'));
 assert(!/fetch\(|XMLHttpRequest|https?:\/\//.test(wk.replace(/\/\*[\s\S]*?\*\//g,'')),'no network calls from the worker');
 for(const f of ['tf-core.min.js','tf-backend-cpu.min.js','tf-backend-webgl.min.js','LICENSE'])assert(fs.existsSync('assets/vendor/tfjs/'+f),f);
 const mw=fs.readFileSync('functions/assets/_middleware.js','utf8');
 assert(mw.includes('assets\\/render-ai\\/v1\\/cad3d-example-model\\.js'));
 assert(JSON.parse(fs.readFileSync('_routes.json','utf8')).include.includes('/assets/render-ai/v1/*'));
});

test('render panel defaults to the SketchUp-style geometric studio; example AI stays dormant',()=>{
 const presets=JSON.parse(fs.readFileSync('assets/render-examples/presets.json','utf8'));
 for(const p of presets)assert(fs.existsSync(p.file),p.file);
 const lab=fs.readFileSync('cad3d-lab.js','utf8');
 assert(lab.includes('<option value=\\"legacy\\" selected>Croquis tipo SketchUp'));
 assert(!lab.includes('<option value=\\"ejemplo\\"'),'example AI is not offered in the panel');
});

test('example-AI training loop is manual only and accepts only on control improvement',()=>{
 const wf=fs.readFileSync('.github/workflows/render-example-ai.yml','utf8');
 assert(!/cron:/.test(wf)&&wf.includes('workflow_dispatch'));
 assert(wf.includes('--control /tmp/control.bin')&&wf.includes("steps.train.outputs.accepted == 'true'"));
 assert(wf.includes('s3://$R2_BUCKET/assets/render-ai/v1/cad3d-example-model.js'));
 const py=fs.readFileSync('ml/render/example/train_example.py','utf8');
 assert(py.includes('accepted = best < before * .995 or not resumed'));
});
