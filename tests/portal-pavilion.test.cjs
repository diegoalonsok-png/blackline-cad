'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const source = JSON.parse(read('assets/pabellon.3djson'));
const api = import('../portal/pavilion.mjs');

test('Pavilion stays editable, including openings, lighting and the original material definitions',async()=>{
  const {variant,nominal,isFin,cutList} = await api;
  const baseline = variant(source,nominal);
  assert.equal(baseline.volume.toFixed(6),'1.425152');
  assert.equal(baseline.delta,0);
  for(const count of [4,8,12,14]){
    const study=variant(source,{count,angle:55,depth:800});
    const copy=JSON.parse(JSON.stringify(study.model));
    assert.equal(copy.format,'BLACKLINE-CAD3D-1');
    assert.equal(copy.units,'m');
    assert.equal(copy.records.length,20+count);
    assert.deepEqual(copy.records.filter(r=>!isFin(r)),source.records.filter(r=>!isFin(r)));
    assert.deepEqual(copy.lights,source.lights);
    const ids=copy.records.flatMap(r=>[r.id,...r.openings.map(o=>o.id)]);
    assert.equal(ids.length,new Set(ids).size);
    const lines=cutList(study).trim().split('\r\n');
    assert.equal(lines.length,count+1);
    const total=lines.slice(1).reduce((v,line)=>v+Number(line.split(',').at(-1)),0);
    assert.ok(Math.abs(total-study.volume)<1e-8);
    assert.equal(study.fins[0].x,-5.15);
    assert.ok(Math.abs(study.fins.at(-1).x+3.33)<1e-9);
  }
  assert.deepEqual(source,JSON.parse(read('assets/pabellon.3djson')));
});

test('Valid dimensions keep blades apart and clear of the front mullions',async()=>{
  const {variant,nominal} = await api;
  for(let angle=55;angle<=105;angle++){
    const study=variant(source,{count:14,angle,depth:800});
    assert.ok(study.step*Math.sin(angle*Math.PI/180)>.08);
    assert.ok(study.fins[0].y+Math.hypot(.4,.04)<-2.195);
  }
  for(const bad of [{count:15},{depth:351},{depth:0},{angle:Infinity},{angle:106},{count:5.3}]){
    assert.throws(()=>variant(source,{...nominal,...bad}),RangeError);
  }
  assert.equal(variant(source,{...nominal,count:12}).delta.toFixed(2),'50.00');
});

test('Preview wall parts exclude the four door and window openings', async()=>{
  const {parts}=await api;
  for (const wall of source.records.filter(r=>r.openings.length)){
    const net=wall.w*wall.h-wall.openings.reduce((a,o)=>a+o.w*o.h,0);
    const boxes=parts(wall);
    assert.equal(boxes.filter(b=>b.kind).length,wall.openings.length);
    assert.ok(Math.abs(boxes.filter(b=>!b.kind).reduce((v,b)=>v+b.w*b.h,0)-net)<1e-7);
  }
});

test('Pavilion links reconstruct the selected design without copying other URL parameters',async()=>{
  const {readDesign,designUrl,variant}=await api;
  for (const count of [4,8,12,14]) for(const depth of [350,760,800]) for(const angle of [55,70,105]){
    const options={count,depth,angle};
    const selected=variant(source,options);
    const href=designUrl('https://example.org/portal/?ref=unrelated#features','es',selected);
    assert.equal(href,'https://example.org/portal/?lang=es#pabellon='+[count,depth,angle].join('-'));
    const restored=readDesign(new URL(href).hash);
    assert.deepEqual(restored,options);
    assert.deepEqual(variant(source,restored).model,selected.model);
  }
  for(const bad of ['#top','#pabellon=15-760-70','#pabellon=8-765-70','#pabellon=4-800-52',
    '#pabellon=8-760-70-extra','#pabellon=08-760-70','#pabellon=4-800-80&url=x','']){
    assert.equal(readDesign(bad),null);
  }
});

test('Tour assets, anchors, native controls and accessible descriptions exist',()=>{
  const html=read('portal/index.html');
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id),id);
  const films=[...html.matchAll(/<video ([^>]+)>/g)];
  assert.equal(films.length,33); // Existing 32 tours plus the real DWG/DXF Viewer tutorial.
  const viewer=html.match(/<figure class="film" data-film="viewer">\s*<video ([^>]+)>/);assert.ok(viewer,'Viewer tutorial included');
  const attrs=Object.fromEntries([...viewer[1].matchAll(/([a-z-]+)="([^"]+)"/g)].map(m=>[m[1],m[2]]));
  for(const [attribute,file] of Object.entries({src:'viewer-en.mp4','data-src-es':'viewer-es.mp4',poster:'viewer-en.webp','data-poster-es':'viewer-es.webp'})){
    assert.equal(attrs[attribute].split('?')[0],'media/'+file,attribute);
    assert.match(attrs[attribute],/\?v=[a-z0-9-]+$/i,'Explicit cache version');
  }
  assert.equal(attrs['aria-describedby'],'viewer-info');
  const film=html.match(/<figure class="film" data-film="viewer">([\s\S]*?)<\/figure>/)[1];
  assert.deepEqual([...film.matchAll(/data-start="([\d.]+)" data-start-es="([\d.]+)"/g)].map(m=>m.slice(1).map(Number)),[[0,0],[2.5,2.5],[5.5,5.5],[8.25,8.25]]);
  assert.ok(ids.includes('viewer-info'));
  assert.ok(html.includes('id="heroDrawing"') && html.includes('id="heroTour"'));
  for (const [,attrs] of films){
    for(const attribute of ['muted','playsinline','loop','controls','preload="none"'])assert.ok(attrs.includes(attribute));
    assert.ok(ids.includes(attrs.match(/aria-describedby="([^"]+)"/)[1]));
    for(const [,asset] of attrs.matchAll(/(?:poster|src|poster-es|src-es)="([^"?]+)/g)){
      const data=fs.readFileSync(path.join(root,'portal',asset));
      assert.ok(data.length>4000 && data.length<1750000);
      if(asset.endsWith('.mp4')){
        assert.equal(data.toString('ascii',4,8),'ftyp');
        assert.ok(data.indexOf('moov')>0 && data.indexOf('moov')<data.indexOf('mdat'));
      }
    }
  }
});

test('Casa Pinos keeps the source intact, the four openings and the adjustable fins',async()=>{
  const {pines}=await import('../portal/pines.mjs');
  const {variant,nominal,cutList}=await api;
  const sample=pines(source);
  assert.deepEqual(source,JSON.parse(read('assets/pabellon.3djson')));
  assert.deepEqual(sample.records.flatMap(r=>r.openings),source.records.flatMap(r=>r.openings));
  assert.ok(sample.records.some(r=>r.name==='Hogar'));
  assert.equal(sample.records.filter(r=>r.name.startsWith('Pérgola ')).length,10);
  const roofs=sample.records.filter(r=>r.name.startsWith('Cubierta'));
  const area=roofs.reduce((a,r)=>a+r.w*r.d,0);
  assert.ok(Math.abs(area+.9*2.05-11.4*6.75)<1e-7);
  for(const count of [4,8,14]) {
    const copy=variant(sample,{...nominal,count,depth:800,angle:55});
    const ids=copy.model.records.flatMap(r=>[r.id,...r.openings.map(o=>o.id)]);
    assert.equal(ids.length,new Set(ids).size);
    assert.ok(copy.model.records.every(r=>['slab','wall'].includes(r.type) && [r.w,r.d,r.h].every(v=>v>=.01)));
    assert.equal(cutList(copy).trim().split('\n').length,1+count);
  }
});

test('Pilar details fit both original sheets, and the façade has its own preview',()=>{
  const h=read('portal/index.html');
  const boxes=[...h.matchAll(/data-box="([\d ]+)"/g)];
  assert.equal(boxes.length,6);
  for (const [,q] of boxes) {
    const [x,y,w,d]=q.split(' ').map(Number);
    assert.ok(x>=0&&y>=0&&w>0&&d>0&&x+w<=2000&&y+d<=1764);
  }
  assert.ok(h.includes('src="media/pavilion-pines.webp"'));
  assert.ok(fs.statSync(path.join(root,'portal/media/pavilion-pines.webp')).size<550000);
  for(const lang of ['en','es'])assert.ok(h.includes('data-src-'+lang+'="media/lamina-pilar-'+lang+'.webp"'));
});
