import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Axo lleva la misma rueda de mover y girar del CAD 3D, al lado del cubo',async()=>{
  const {BALL_SVG,orbitBall}=await import('../orbit-ball.mjs');
  // El mismo dibujo del CAD 3D: anillo azul, rojo y verde y la cruz de flechas al centro.
  const lab=read('cad3d-lab.js');
  for(const d of ['M14 29 A25 25 0 0 1 45 13','M49 15 A25 25 0 0 1 58 43','M54 49 A25 25 0 0 1 27 59','M36 19v34M19 36h34']){assert.ok(BALL_SVG.includes(d),d);assert.ok(lab.includes(d),d)}
  // El anillo gira, el centro desplaza, la rueda acerca y las flechas giran.
  const on={},calls=[],ball={classList:{add(){}},dataset:{},addEventListener:(n,f)=>on[n]=f,getBoundingClientRect:()=>({left:0,top:0,width:74,height:74}),setPointerCapture(){}};
  orbitBall(ball,{orbit:(x,y)=>calls.push(['orbit',x,y]),pan:(x,y)=>calls.push(['pan',x,y]),zoom:f=>calls.push(['zoom',+f.toFixed(3)])});
  const ev=o=>({button:0,pointerId:1,preventDefault(){},stopPropagation(){},...o});
  on.pointerdown(ev({clientX:70,clientY:37}));on.pointermove(ev({clientX:80,clientY:40}));on.pointerup(ev({}));
  on.pointerdown(ev({clientX:37,clientY:37}));on.pointermove(ev({clientX:30,clientY:30}));on.pointerup(ev({}));
  on.wheel(ev({deltaY:-100,deltaMode:0}));on.keydown(ev({key:'ArrowLeft'}));
  assert.deepEqual(calls,[['orbit',10,3],['pan',-7,-7],['zoom',1.105],['orbit',-12,0]]);
  const nav=read('axo/nav.js'),css=read('axo/axo.css');
  assert.match(nav,/import \{orbitBall\} from '\.\.\/orbit-ball\.mjs\?v=1'/);
  assert.match(nav,/box\.replaceChildren\(svg,ball,sel,row\)/);
  assert.match(nav,/goal\.az=stage\.az-=dx\*\.35;goal\.el=stage\.el=Math\.max\(0,Math\.min\(90,stage\.el\+dy\*\.3\)\)/);
  assert.match(css,/#views>#orbit\{grid-column:2;grid-row:1;align-self:center\}/);
  assert.match(read('axo/app.js'),/nav\.js\?v=7/);
});

test('un botón y la orden «centrar» llevan las plantas al medio del terreno, y se deshace',()=>{
  const ed=read('axo/edit.js'),nav=read('axo/nav.js'),app=read('axo/app.js');
  assert.match(ed,/def\('centre center','centrar','centre'/);
  // Corre todo lo dibujado lo mismo, en planta, sin tocar la altura, y ofrece deshacer.
  assert.match(ed,/const dx=-\(lo\[0\]\+hi\[0\]\)\/2,dy=-\(lo\[1\]\+hi\[1\]\)\/2/);
  assert.match(ed,/put\(l\.map\(q=>cleanPiece\(\{\.\.\.q,x:\(q\.x\|\|0\)\+dx,y:\(q\.y\|\|0\)\+dy\}\)\)\);say\(t\('Centred on the site\.','Centrado en el terreno\.'\),\{undo:true\}\)/);
  assert.match(nav,/\['middle','Centre the plans on the site','Centrar las plantas en el terreno'\]/);
  assert.match(nav,/middle\(\)\{A\.centre\?\.\(\)\}/);
  assert.match(app,/centre:\(\)=>window\.AXO\?\.ed\.cmd\('centrar'\)\?\.f\(\[\],\[\]\)/);
});
