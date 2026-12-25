/* Tipos de vista 3D de la lámina de Axo: axonométricas, oblicuas y cónicas.
 * Run: node --test tests/axo-projections.test.mjs */
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {PROJ,projOf} from '../axo/sheets.mjs';
const R=Math.PI/180;
/* Punto en el papel: vista ortogonal más el corrimiento de la profundidad, como lo arma frame() en draw.js. */
const paper=(p,[x,y,z])=>{const a=p.az*R,e=p.el*R,X=x*Math.cos(a)+y*Math.sin(a),Y=-x*Math.sin(a)*Math.sin(e)+y*Math.cos(a)*Math.sin(e)+z*Math.cos(e),Z=x*Math.sin(a)*Math.cos(e)-y*Math.cos(a)*Math.cos(e)+z*Math.sin(e),[u,v]=p.shear||[0,0];return [X+u*Z,Y+v*Z]};
const len=(k,v)=>Math.hypot(...paper(projOf(k)[3],v)),near=(a,b)=>assert.ok(Math.abs(a-b)<.003,a+' '+b);
test('isometric shortens the three axes alike; dimetric two of them',()=>{const i=[[1,0,0],[0,1,0],[0,0,1]].map(v=>len('iso',v));near(i[0],i[1]);near(i[1],i[2]);const d=[[1,0,0],[0,0,1]].map(v=>len('dim',v));near(d[0],d[1]);assert.ok(Math.abs(d[0]-len('dim',[0,1,0]))>.3)});
test('cavalier keeps true length on every axis and recedes up to the right; cabinet halves the depth',()=>{for(const v of [[1,0,0],[0,1,0],[0,0,1]])near(len('cav',v),1);const q=paper(projOf('cav')[3],[0,1,0]);assert.ok(q[0]>0&&q[1]>0);near(len('cab',[0,1,0]),.5)});
test('military keeps the plan undistorted and heights vertical',()=>{for(const v of [[1,0,0],[0,1,0],[0,0,1]])near(len('mil',v),1);const h=paper(projOf('mil')[3],[0,0,1]);near(h[0],0);near(h[1],1)});
test('perspectives with one and two vanishing points keep the picture plane vertical',()=>{for(const k of ['p1','p2','eye'])assert.equal(projOf(k)[3].el,0);assert.ok(projOf('p3')[3].el>0);assert.equal(projOf('nope')[0],'tri');assert.equal(new Set(PROJ.map(p=>p[0])).size,PROJ.length)});
test('the camera of the viewer is restored after drawing a sheet',()=>{const s=fs.readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');assert.match(s,/shear:keep\.shear,dist:keep\.dist,rise:keep\.rise/)});
