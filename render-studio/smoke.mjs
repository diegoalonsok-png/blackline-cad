import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve} from 'node:path';

const server=http.createServer(async(req,res)=>{
 try{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><html><body></body></html>');}
  if(req.url==='/studio.js'){res.setHeader('Content-Type','text/javascript');return res.end(await fs.readFile(resolve('../assets/blackline-render-studio.js')));}
  res.writeHead(404);res.end();
 }catch(e){res.writeHead(500);res.end(String(e));}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1100,height:850}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(async()=>{
  const {openRenderStudio}=await import('/studio.js');
  const groups=[];
  function quad(a,b,c,d,color){groups.push({category:'wall',color,opacity:1,triangles:[[a,b,c],[a,c,d]]});}
  quad([-3,-3,0],[3,-3,0],[3,3,0],[-3,3,0],[210,205,190]);
  quad([-3,3,0],[3,3,0],[3,3,3],[-3,3,3],[220,220,215]);
  quad([-3,-3,0],[-3,3,0],[-3,3,3],[-3,-3,3],[185,190,200]);
  quad([-.8,-.5,0],[.8,-.5,0],[.8,-.5,1.3],[-.8,-.5,1.3],[180,65,40]);
  openRenderStudio({groups,camera:{position:[4,-6,3],target:[0,1,1],aspect:1.6,fov:45},sun:{enabled:true,azimuth:300,elevation:50,power:1},lights:[{type:'panel',x:0,y:0,z:2.7,power:25,length:1,color:'#ffe0b0',elevation:-90,enabled:true}]});
 });
 await fs.mkdir('../qa-path-studio',{recursive:true});
 for(const mode of ['day','night']){
  await page.selectOption('[data-mode]',mode);await page.selectOption('[data-size]','640');await page.selectOption('[data-samples]','16');
  await page.click('[data-start]');
  await page.waitForFunction(()=>document.querySelector('[data-status]').textContent.includes('completo')||document.querySelector('[data-status]').textContent.startsWith('Render Studio:'),{},{timeout:180000});
  const status=await page.locator('[data-status]').textContent();assert.match(status,/completo/,status);
  const image=await page.evaluate(()=>document.querySelector('[data-view] canvas').toDataURL('image/png').split(',')[1]);
  const bytes=Buffer.from(image,'base64');assert.ok(bytes.length>6000,'PNG too small');await fs.writeFile('../qa-path-studio/'+mode+'.png',bytes);
 }
 assert.notDeepEqual(await fs.readFile('../qa-path-studio/day.png'),await fs.readFile('../qa-path-studio/night.png'),'day/night render identical');
 assert.deepEqual(errors,[]);
 await page.locator('#blacklinePathStudio form button').click();await page.locator('#blacklinePathStudio').waitFor({state:'detached',timeout:5000});
 console.log('Independent WebGL path tracer rendered day/night PNGs');
}finally{await browser?.close();server.close();}
