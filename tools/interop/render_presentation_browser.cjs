const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.BlacklineCAD3D&&document.querySelector('#cad3dOpen'),{},{timeout:60000});
  await page.evaluate(()=>window.BlacklineCAD3D.open());
  await page.waitForSelector('#cad3dLab .view canvas',{timeout:60000});
  const box=(id,x,y,z,w,d,h)=>({id,type:'box',x,y,z,w,d,h,layerId:'0'});
  const records=[box(1,0,0,0,8,6,.3),box(2,0,2.85,.3,8,.3,3),box(3,-3.85,0,.3,.3,6,3),box(4,0,0,3.3,8,6,.25),box(5,2,-2,.3,.4,.4,3)];
  const fixture={format:'BLACKLINE-CAD3D-1',units:'m',records};
  await page.locator('#cad3dLab .fileInput').setInputFiles({name:'presentation-fixture.3djson',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await page.waitForFunction(()=>document.querySelector('.cad3dStatus')?.textContent.includes('5 objetos 3D cargados'),{},{timeout:30000});
  // Open panel in presentation mode directly, avoiding expensive unrelated NPR passes.
  await page.evaluate(()=>{document.querySelector('[data-sketch-direct-mode]').value='presentation';document.querySelector('.cad3dSketchCapturePanel').hidden=false;document.querySelector('[data-presentation-resolution]').value='1920';document.querySelector('[data-sketch-direct-mode]').dispatchEvent(new Event('change'));});
  const read=()=>page.evaluate(()=>{const panel=document.querySelector('.cad3dSketchCapturePanel'),a=panel.querySelector('.cad3dSketchCaptureOriginal'),b=panel.querySelector('.cad3dSketchCapturePreview');const x=a.getContext('2d').getImageData(0,0,a.width,a.height).data,y=b.getContext('2d').getImageData(0,0,b.width,b.height).data;let sum=0;for(let i=0;i<x.length;i+=4)sum+=Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]);return {title:panel.querySelector('.cad3dSketchCompare>div:last-child strong').textContent,dimensions:panel.querySelector('[data-presentation-dimensions]').textContent,diff:sum/(a.width*a.height*3),original:a.toDataURL(),preview:b.toDataURL()};});
  fs.mkdirSync('/tmp/render-presentation',{recursive:true});
  for(const preset of ['studio','overcast','warm']){
   await page.locator('[data-presentation-light]').selectOption(preset);
   const r=await read();assert.match(r.title,/luz ambiental y materiales/);assert.ok(r.diff>.1,'expected nonidentical rendered RGB');assert.match(r.dimensions,/px/);
   for(const key of ['original','preview'])fs.writeFileSync('/tmp/render-presentation/'+preset+'-'+key+'.png',Buffer.from(r[key].split(',')[1],'base64'));
   console.log(preset,r.dimensions,'mean RGB delta',r.diff);
  }
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('.cad3dSketchDownload').click()]);await download.saveAs('/tmp/render-presentation/full.png');const png=fs.readFileSync('/tmp/render-presentation/full.png');assert.equal(png.readUInt32BE(0),0x89504e47);assert.ok(Math.max(png.readUInt32BE(16),png.readUInt32BE(20))===1920);console.log('PNG export',png.readUInt32BE(16),png.readUInt32BE(20));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
