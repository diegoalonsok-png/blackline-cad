import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const root=path.resolve('..'),out=path.join(root,'qa-path-studio');
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(await fs.readFile(f));}
 catch(e){res.writeHead(404).end();}
});
await fs.mkdir(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?mode=3d',{waitUntil:'load',timeout:90000});
 await page.waitForFunction(()=>window.BlacklineCAD3D?.enabled&&document.querySelector('#cad3dLab .view canvas'),{},{timeout:60000});
 const lab=page.locator('#cad3dLab'),cmd=lab.locator('#cad3dCommand');
 await lab.locator('.fileInput').setInputFiles(path.join(root,'examples/qa-bim-render-house.3djson'));
 await page.waitForFunction(()=>/12 objetos 3D cargados/.test(document.querySelector('#cad3dLab .cad3dStatus')?.textContent||''),{},{timeout:60000});
 await cmd.fill('ZOOMEXTENTS');await cmd.press('Enter');
 async function snapshot(name){const p=page.waitForEvent('download');await cmd.fill('JSON');await cmd.press('Enter');const d=await p;await d.saveAs(path.join(out,name));return JSON.parse(await fs.readFile(path.join(out,name),'utf8'));}
 const before=await snapshot('bim-before.3djson');
 await lab.locator('[data-head-render]').click();
 const studio=page.locator('#blacklinePathStudio');
 await studio.waitFor({state:'visible',timeout:60000});
 assert.equal(await page.locator('#cad3dRenderPreview').count(),0,'Old render window opened');
 await studio.locator('[data-mode]').selectOption('day');
 await studio.locator('[data-size]').selectOption('640');
 await studio.locator('[data-samples]').selectOption('16');
 await studio.locator('[data-start]').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#blacklinePathStudio');return d&&(!d.querySelector('[data-save]').disabled||d.querySelector('[data-status]').textContent.startsWith('Render Studio:'));},{},{timeout:240000});
 assert.equal(await studio.locator('[data-save]').isEnabled(),true,await studio.locator('[data-status]').textContent());
 if(await studio.locator('[data-stop]').isEnabled())await studio.locator('[data-stop]').click();
 const p=page.waitForEvent('download');await studio.locator('[data-save]').click();await (await p).saveAs(path.join(out,'actual-bim.png'));
 await page.screenshot({path:path.join(out,'actual-bim-studio.png')});
 await studio.locator('form button').click();await studio.waitFor({state:'detached'});
 const after=await snapshot('bim-after.3djson');
 for(const k of ['records','layers','materials','lights','underlay'])assert.deepEqual(after[k],before[k],k+' modified by rendering');
 console.log('Verified real BIM toolbar -> independent GPU renderer -> PNG -> unchanged BIM model');
}finally{await browser?.close();server.close();}
