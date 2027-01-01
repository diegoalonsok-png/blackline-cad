import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {readFileSync,existsSync} from 'node:fs';
const S=createRequire(import.meta.url)('../cad-sheets.js'),{pack,floorSheet,TAG}=await import('../axo/sheets.mjs'),read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('every format keeps its paper size, its margins and a title block inside the frame',()=>{const L=S.formats();assert.equal(L.length,47);assert.equal(new Set(L.map(f=>f.family+' '+f.name)).size,47);for(const f of L)for(const portrait of [undefined,true,false])for(const title of [undefined,'corner','strip','none','municipal']){const A=S.sheet({family:f.family,name:f.name,portrait,title}),F=A.frame;assert.ok(Math.abs(A.w*A.h-f.w*f.h)<1e-6,f.label);assert.ok(F.x>5&&F.y>5&&F.x+F.w<A.w-5&&F.y+F.h<A.h-5);if(A.block)assert.ok(A.block.x>=F.x-1e-6&&A.block.y>=F.y-1e-6&&A.block.x+A.block.w<=F.x+F.w+1e-6&&A.block.y+A.block.h<=F.y+F.h+1e-6,f.label);assert.ok(A.room.w>40&&A.room.h>40)}
 assert.deepEqual(['A4','A3','A2','A1','A0'].map(n=>S.find('iso',n)).map(f=>[Math.min(f.w,f.h),Math.max(f.w,f.h)]),[[210,297],[297,420],[420,594],[594,841],[841,1189]]);assert.equal(S.find('arch','D').w,914.4);assert.ok(Math.abs(S.find('ansi','D').w-863.6)<1e-9)});
test('a drawing is placed off the title block at a usual scale',()=>{for(const f of S.formats()){const A=S.sheet({family:f.family,name:f.name}),us=f.family==='ansi'||f.family==='arch',k=S.bestFor(A,14,10,us),p=S.spot(A,14000/k,10000/k);assert.ok(p,f.label);const x1=p.x+7000/k,y1=p.y+5000/k;if(A.block&&A.kind==='corner')assert.ok(x1<=A.block.x||y1<=A.block.y,f.label)}});
test('SVG and DXF carry the data, escaped',()=>{const A=S.sheet({family:'iso',name:'A3',lang:'es',fields:{project:'Casa <1> & patio',number:'A-1',title:'Planta ñ'}});assert.ok(S.svg(A).includes('Casa &lt;1&gt; &amp; patio'));const d=S.dxf(A,50);assert.match(d,/\$INSUNITS\r\n70\r\n4\r\n/);assert.ok(d.includes('21000')&&d.includes('14850')&&d.includes('\\U+00F1'))});
test('views are packed without overlap, off the title block',()=>{const A=S.sheet({family:'iso',name:'A3'}),L=[[110,60],[110,60],[110,40],[110,40],[120,70]].map(([w,h],i)=>({i,w,h})),P=pack(L,A,9);assert.equal(P.length,5);for(const p of P){assert.ok(p.x>=A.room.x-.01&&p.x+p.w<=A.room.x+A.room.w+.01&&p.y+p.h<=A.room.y+A.room.h+.01);assert.ok(p.x+p.w<=A.block.x||p.y+p.h<=A.block.y);for(const q of P)if(q!==p)assert.ok(p.x+p.w<=q.x+.01||q.x+q.w<=p.x+.01||p.y+p.h<=q.y+.01||q.y+q.h<=p.y+.01)}assert.equal(pack([{w:900,h:10}],A),null)});
test('the sheet on the floor of Axo is centred, labelled and can be recognised to change it',()=>{const A=S.sheet({family:'arch',name:'D'}),L=floorSheet(S,A,50,{min:[0,0,0],max:[10,6,3]},a=>a);assert.match(L[0].l,TAG);assert.equal(TAG.exec(L[0].l)[3],'50');assert.ok(L.every(q=>q.l===L[0].l&&q.l.length<=40))});
test('wired into the CAD, ArqAssist, the 3D section and Axo',()=>{const cad=read('index.html');assert.match(cad,/cad-sheets\.js\?v=/);assert.match(cad,/cad-laminas\.js\?v=/);assert.match(cad,/cadSwapLayoutSheet/);assert.match(read('cad-arq-guide.js'),/data-cmd="LAMINA"/);assert.match(read('cad-arq-pro.js'),/BlacklineLaminas\?\.parse/);assert.match(read('cad3d-vistas.js'),/data-paper/);assert.match(read('axo/index.html'),/id="sheet"/);for(const f of JSON.parse(read('assets/arq-sheets/v1/index.json')))assert.ok(existsSync(new URL('../assets/arq-sheets/v1/'+f.dxf,import.meta.url)))});
test('each viewport keeps its own scale and place, and the sheet can be arranged again',async()=>{const {viewports,nest}=await import('../axo/sheets.mjs');let n=0;const V=viewports({t:(a,b)=>a,el:()=>({}),K:S,compose:()=>n++,model:{bounds:{min:[0,0,0],max:[9,8,3]}},views:[],us:()=>false});V.sheet('iso A1');assert.equal(V.base(),0);assert.equal(V.at('plan0'),null);assert.equal(V.scale('plan0'),undefined);
 const q={id:'plan0',x:20,y:20,w:100,h:80};{const w=V.wrap(q,'<a/>\u0001<b/>');assert.ok(w.startsWith('<g data-vp-art="plan0"><a/><g data-vp-footer><b/></g>')&&!w.includes('\u0001'));assert.match(w,/data-vp-border="plan0"[^>]* x="20" y="20" width="100" height="80"/)}V.keep([q]);assert.deepEqual(V.at('plan0'),{x:20,y:20});V.sheet('iso A2');assert.equal(V.at('plan0'),null);
 const A=S.sheet({family:'iso',name:'A1'}),P=nest([{w:60,h:40}],A,9,[{x:A.room.x,y:A.room.y,w:100,h:80}]);assert.equal(P.length,2);assert.ok(P[1].x>=P[0].x+P[0].w||P[1].y>=P[0].y+P[0].h)});
test('elongated ISO and IRAM sizes, the municipal cover and the sheet typefaces',async()=>{
 const sz=(f,n)=>{const q=S.find(f,n);return [Math.min(q.w,q.h),Math.max(q.w,q.h)]};assert.deepEqual(sz('iso','A3x3'),[420,891]);assert.deepEqual(sz('iso','A4×5'),[297,1051]);assert.deepEqual(sz('iram','A0x2'),[1189,1682]);assert.equal(S.find('iso','A3x3').label,'DIN/ISO A3×3');assert.equal(S.key('A2×3'),'A2x3');
 const A=S.sheet({family:'iso',name:'A0x2',portrait:true});assert.ok(A.texts.some(t=>t.text==='AA'),'grid letters go on past Z');
 const M=S.sheet({family:'iram',name:'A2',title:'municipal',lang:'es',fields:{circ:'14',owner:'Juan'}});assert.equal(M.kind,'municipal');assert.equal(M.block.w,185);assert.ok(M.block.x+M.block.w<=M.frame.x+M.frame.w+1e-6&&M.block.y+M.block.h<=M.frame.y+M.frame.h+1e-6);for(const s of ['Croquis de ubicación','Espacio reservado para la repartición','Circ.','Parcela','Matrícula','Firma'])assert.ok(M.texts.some(t=>t.text===s),s);assert.equal(S.sheet({family:'iram',name:'A4',title:'municipal'}).kind,'corner');
 assert.ok(S.FONTS.length>=6&&S.FONTS.every(f=>!f.faces||f.faces.every(([u])=>existsSync(new URL('..'+u,import.meta.url)))));assert.match(S.font('osifont').css,/Osifont/);
 const svg=S.svg(M,'',{type:{font:'osifont',face:"@font-face{font-family:'Blackline Osifont';src:url(x)}"}});assert.match(svg,/data-bltype="osifont"><style>@font-face/);assert.match(svg,/\[data-bltype\] text,\[data-bltype\] tspan\{font-family:'Blackline Osifont'/);assert.ok(!S.svg(M).includes('<style>'));
 const d=S.dxf(M,1,{font:'osifont'});assert.match(d,/STYLE\r\n2\r\nBLACKLINE\r\n[\s\S]*osifont\.ttf/);assert.match(d,/7\r\nBLACKLINE\r\n/);
 const {TAG,TYPE,HEIGHTS}=await import('../axo/sheets.mjs');assert.ok(TAG.test('Sheet DIN/ISO A3×3 1:100'));assert.deepEqual(HEIGHTS.slice(0,5),[1.8,2.5,3.5,5,7]);assert.deepEqual(Object.keys(TYPE),['font','head','text','title','dim']);
 const ax=read('axo/sheets.mjs');assert.match(ax,/typeBar\(K,t,lang,el,\(\)=>compose\(\)\)/);assert.match(ax,/h=DIM;for\(const q of roomDims/);assert.match(ax,/zx=ox-4\*T0,h=DIM;/);assert.match(ax,/K\.dxf\(now\.S,1,\{font:TYPE\.font\}\)/);
 const cad=read('index.html');for(const n of ['A3x3','A0x2','LEGAL'])assert.match(cad,new RegExp('<select id="layoutPaper">[^]*?value="'+n+'"'));assert.match(cad,/A3x3:\[420,891\]/);
});

test('la lista de formatos ofrece cada lámina apaisada y vertical',()=>{
  const L=(a,b)=>b;
  assert.deepEqual(S.orients(['A4',210,297],L),[['A4@land','A4 apaisada · 297 × 210 mm'],['A4@port','A4 vertical · 210 × 297 mm']]);
  assert.deepEqual(S.orients(['A3x3',891,420],L).map(o=>o[1]),['A3×3 apaisada · 891 × 420 mm','A3×3 vertical · 420 × 891 mm']);
  assert.deepEqual(S.orients(['B',17*25.4,11*25.4,'17 × 11 in'],L).map(o=>o[1]),['B apaisada · 17 × 11 in','B vertical · 11 × 17 in']);
  const src=read('cad-sheets.js');assert.match(src,/F\[st\.family\]\.list\.flatMap\(q=>orients\(q,L\)\)/);assert.match(src,/const \[n,o\]=v\.split\('@'\);st\.name=n;if\(o\)st\.portrait=o==='port'/);
});

test('cada viewport de planta, alzado o corte de Axo puede llevar su propio estilo visual',()=>{
  const src=readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');
  assert.match(src,/const VLOOK=l=>l==='line'\|\|l==='colour'\|\|!!LOOKS\[l\]/);
  assert.match(src,/const pick=v=>\{[^\n]{0,160}const theme0=T0\(\),ink=IK\(v\),theme=v\.mep\?'':TH\(v\),/);
  assert.match(src,/\(\(\{v,s,x,y:y0,w,T,k\}\)=>\{const ink=IK\(v\),theme=TH\(v\)[,;]/);
  assert.match(src,/\(v=>\(\{v,id,s:trim\(v,pick\(v\)\)\}\)\)\(vl\(v,id\)\)/);
  assert.match(src,/Y\.dataset\.viewportLook=''/);
  assert.match(src,/t\('Visual style','Estilo visual'\)/);
  // Una vista con estilo propio no reutiliza la imagen de otra con otro estilo.
  assert.match(src,/key=v\.id\+\(v\.mep\?'~mep':''\)\+\(v\.el===0\?'-ink'\+\(v\.hierarchy!==false\):''\)\+\(plain\?'-line':''\)\+\(show\.shadow\?'':'-clean'\)\+\(theme\?'-'\+theme:''\)/);
});

test('una planta de la lámina puede llevar luces y sombras con el motor de la casa abierta',()=>{
  const src=readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');
  assert.match(src,/lit:id=>!!D\.vp\[id\]\?\.lit/);
  // La planta con luces usa la casa abierta: muros bajos, el sol por las ventanas de la casa entera y las luces de cada ambiente.
  assert.match(src,/if\(v\.vlit\)\{const L0=lk\|\|spec\.ink,o=openHouse\(shown\(model\),v\.az\|\|0,places\(\),PLAN\)/);
  assert.match(src,/lamps:lampsOf\(places\(\)\),glass:\.34,ray:\{az:sunSide\(model\),house:model\}/);
  assert.match(src,/\(v\.vlit\?'-lit'\+\(v\.vlook\|\|theme0\):''\)/);
  assert.match(src,/t\('Lights and shadows','Luces y sombras'\)/);
  assert.match(src,/import \{[^}]*lampsOf[^}]*sunSide[^}]*\} from '\.\/abierta\.mjs\?v=\d+'/);
});

test('la vista con luces lee el estilo de la lámina sin tropezar con el suyo',()=>{
  const src=readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');
  assert.match(src,/const pick=v=>\{[^\n]{0,160}const theme0=T0\(\),ink=IK\(v\),theme=v\.mep\?'':TH\(v\)/);
  assert.doesNotMatch(src,/const theme0=theme,/);
  // Con luces, los muros cortados y los nombres siguen dibujados en línea encima de la imagen.
  assert.match(src,/IK=v=>v\?\.vlit\?\(v\.vlook==='colour'\?'colour':'line'\):/);
});

test('la vista previa de la lámina se puede ampliar sin tocar el dibujo que se baja',()=>{
  // Un DOM mínimo: la vista, su SVG y la barra de zoom.
  const el=(tag)=>{const e={tag,children:[],style:{},dataset:{},attrs:{},listeners:{},parentNode:null,classList:{s:new Set(),add(...c){c.forEach(x=>this.s.add(x))},remove(c){this.s.delete(c)},toggle(c,on){on?this.s.add(c):this.s.delete(c)},contains(c){return this.s.has(c)}},
    append(...k){for(const c of k){c.parentNode=this;this.children.push(c)}},setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]??null},addEventListener(n,f){(this.listeners[n]||=[]).push(f)},dispatchEvent(){},closest(){return null}};return e};
  const saved={document:globalThis.document,getComputedStyle:globalThis.getComputedStyle,MutationObserver:globalThis.MutationObserver,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,CustomEvent:globalThis.CustomEvent};
  globalThis.document={getElementById:()=>null,createElement:el,head:el('head')};globalThis.getComputedStyle=()=>({position:'relative',paddingLeft:'0',paddingRight:'0',paddingTop:'0',paddingBottom:'0'});
  globalThis.MutationObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};globalThis.CustomEvent=class{};
  try{
    const svg=el('svg');svg.setAttribute('viewBox','0 0 841 594');svg.getBoundingClientRect=()=>({width:841,height:594,left:0,top:0});svg.getScreenCTM=()=>({a:1,d:1,e:0,f:0});
    const view=el('div');view.clientWidth=841;view.clientHeight=594;view.append(svg);view.querySelector=q=>q===':scope>svg'?svg:null;
    const Z=S.zoom(view,{lang:'es'});
    assert.ok(Z&&view.children.includes(Z.bar),'la barra queda en la vista');
    assert.equal(Z.zoom,1);
    Z.set(2);assert.equal(Z.zoom,2);
    assert.deepEqual(svg.getAttribute('viewBox').split(' ').map(Number),[210.25,148.5,420.5,297]);
    // Con la rueda sobre la esquina de arriba a la izquierda, esa esquina queda quieta.
    Z.set(1);Z.by(2,0,0);assert.deepEqual(svg.getAttribute('viewBox').split(' ').map(Number).slice(0,2),[0,0]);
    // Nunca se aleja más que la hoja entera, y Ajustar vuelve al original.
    Z.by(1/10);assert.equal(Z.zoom,1);assert.equal(svg.getAttribute('viewBox'),'0 0 841 594');
    // El enfoque parte de la hoja entera incluso después de otro zoom.
    Z.set(3);Z.fitBox({x:50,y:40,w:190,h:140},17);
    const [left,top,width,height]=svg.getAttribute('viewBox').split(' ').map(Number);
    assert.ok(Z.zoom>3&&left<50&&top<40&&left+width>240&&top+height>180);
    assert.ok(Math.abs(left+width/2-145)<.01&&Math.abs(top+height/2-110)<.01);
    Z.fitBox({x:830,y:580,w:10,h:12});
    assert.equal(Z.zoom,16);
    Z.set(1);assert.equal(svg.getAttribute('viewBox'),'0 0 841 594');
    // Otra hoja (otro formato) vuelve a verse entera.
    Z.set(3);const s2=el('svg');s2.setAttribute('viewBox','0 0 594 420');s2.getBoundingClientRect=()=>({width:594,height:420});view.querySelector=()=>s2;Z.apply();assert.equal(Z.zoom,1);assert.equal(s2.getAttribute('viewBox'),'0 0 594 420');
  }finally{Object.assign(globalThis,saved)}
  // Axo y el diálogo del CAD lo reciben del formulario común; Axo vuelve a poner los tiradores al cambiar el zoom.
  const src=readFileSync(new URL('../cad-sheets.js',import.meta.url),'utf8'),axo=readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8'),sty=readFileSync(new URL('../styles/app.mjs',import.meta.url),'utf8');
  assert.match(src,/const Z=zoom\(view,\{lang\}\);/);
  assert.match(src,/return \{state:st,build,view,paint,zoom:Z\}/);
  assert.match(axo,/f\.zoom\?\.apply\(\);[^\n]*VW\.show\(f\.view,P,S,k\)/);
  assert.match(axo,/view\.addEventListener\('blzoom',\(\)=>\{if\(S&&P\.length&&!groupDrag\)show\(view,P,S,k0\)\}\)/);
  assert.match(sty,/window\.BlacklineSheets\?\.zoom\(\$\('sheet'\)/);
});
