/* Instantánea de Blackline Blocks por categoría para generar páginas indexables.
 * Uso: servir el repo en 127.0.0.1:8765 y correr: BL_LANG=es node scripts/extract-block-snapshot.cjs (y BL_LANG=en).
 * Luego: python scripts/build-block-pages.py */
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const L=process.env.BL_LANG==='en'?'en':'es';const base=process.env.BL_URL||'http://127.0.0.1:8765';
const cats=['models3d','doors3d','windows3d','bathplans','kitchenplans','bedplans','houseplans','roomplans','bath','kitchen','furniture','bed','office','doors','windows','sofas','chairs','tables','land','vehicle','people','symbols','other'];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1400,height:900},locale:L==='es'?'es-AR':'en-US'});await p.route(/polyhaven|googletagmanager|cloudflareinsights/,r=>r.abort());const out={};
for(const c of cats){await p.goto(base+'/blocks/?category='+c+'&lang='+L,{waitUntil:'networkidle'});await p.waitForTimeout(1500);
 const total=await p.textContent('#count').catch(()=>'');const items=[];
 for(let i=0;i<40;i++){items.push(...await p.$$eval('#grid article.resource',as=>as.map(a=>({n:a.querySelector('h3')?.textContent.trim(),img:a.querySelector('img')?.getAttribute('src')||'',d:a.querySelector('.info p.hint')?.textContent.trim()||'',h:a.querySelector('.info small.hint')?.textContent.trim()||'',src:a.querySelectorAll('.info small.hint')[1]?.textContent.trim()||'',f:[...a.querySelectorAll('.actions button')].map(x=>x.textContent.replace('↓','').trim())}))));
  const nx=await p.$('#next');if(!nx||await nx.isDisabled()||!(await nx.isVisible()))break;await nx.click();await p.waitForTimeout(250)}
 out[c]={total,items};console.log(c,total,items.length)}
fs.writeFileSync(path.join(__dirname,'data/blocks-snapshot-'+L+'.json'),JSON.stringify(out));await b.close()})();
