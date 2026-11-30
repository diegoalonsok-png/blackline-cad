const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('render panel no longer requests a private key or uses the Cloudflare retouch route',()=>{
 const lab=read('cad3d-lab.js'),retired=read('cad3d-ai-croquis.js'),html=read('index.html');
 assert.doesNotMatch(lab,/croquis\/render|data-sketch-ai\b|cadCroquisAILaunch/);
 assert.doesNotMatch(retired,/fetch\s*\(|prompt\s*\(|addEventListener\s*\(/);
 assert.doesNotMatch(html,/src="cad3d-ai-croquis\.js/);
 assert.match(lab,/data-sketch-local-ai/);
 assert.match(lab,/cad3d-local-render-ai-worker\.js/);
 assert.match(lab,/cad3dSketchDownload/);
});
test('optional on-device worker retains bounded input and local inference',()=>{
 const worker=read('assets/cad3d-local-render-ai-worker.js');
 assert.match(worker,/w>640\|\|h>640/);
 assert.match(worker,/swin2SR-classical-sr-x2-64/);
 assert.match(worker,/device:'wasm'/);
 assert.doesNotMatch(worker,/Authorization|\/croquis\/render/);
});
