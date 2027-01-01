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
  assert.equal(films.length,36); // 32 tours, the DWG/DXF Viewer, DWG-to-sheets, photo-to-DWG and Mind house tutorials.
  const viewer=html.match(/<figure class="film" data-film="viewer">\s*<video ([^>]+)>/);assert.ok(viewer,'Viewer tutorial included');
  for(const attribute of ['src="media/viewer-en.mp4"','data-src-es="media/viewer-es.mp4"','poster="media/viewer-en.webp"','data-poster-es="media/viewer-es.webp"','aria-describedby="viewer-info"'])assert.ok(viewer[1].replace(/\?v=[\w-]+/g,'').includes(attribute),attribute);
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
test('Every film card has the controls its script needs',()=>{const h=require('node:fs').readFileSync(require('node:path').join(__dirname,'../portal/index.html'),'utf8'),F=[...h.matchAll(/<figure class="[^"]*\bfilm\b[^"]*"[\s\S]*?<\/figure>/g)].map(m=>m[0]);assert.ok(F.length>=30);for(const f of F)for(const c of ['toggle','expand','transport','fallback'])assert.match(f,new RegExp('class="[^"]*\\b'+c+'\\b'),c+' · '+f.slice(0,90))});
