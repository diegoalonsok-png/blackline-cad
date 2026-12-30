import test from 'node:test';
import assert from 'node:assert/strict';
import {roomWallAreas} from '../axo/room-wall-areas.mjs';
import {build} from '../axo/model.mjs';
import {readHouse,roomQuantityRows,houseDataTables,toCSV} from '../axo/ficha.mjs';
const near=(a,b,t=.02)=>assert.ok(Math.abs(a-b)<=t,a+' != '+b);
const w=(x,y,len,r,h=2.8,op=[],z=0)=>({x,y,w:len,t:.2,r,h,z,op});
const rect=[w(0,0,4.2,0,2.8,[{at:0,w:1,h:2.1,sill:0},{at:.5,w:.5,h:1,sill:1}]),w(0,3.2,4.2,0),w(-2.1,1.6,3.4,90),w(2.1,1.6,3.4,90)];
test('room wall quantity uses faces and union of hosted openings, no duplicate or virtual closing wall',()=>{
 const r={id:1},R=[r];R.at=(x,y)=>x>-2&&x<2&&y>.1&&y<3.1?r:null;
 let a=roomWallAreas(R,rect).get(1);near(a.length,14);near(a.gross,39.2);near(a.net,36.85);near(a.height,2.8);near(a.skirting,13);
 a=roomWallAreas(R,[...rect,rect[0]]).get(1);near(a.gross,39.2);near(a.net,36.85);near(a.skirting,13);
 a=roomWallAreas(R,rect.slice(0,3)).get(1);near(a.length,11,.06);assert(a.gross<39.2);
 a=roomWallAreas(R,[{...rect[0],op:[{at:0,w:1}]}]).get(1);assert(a.gross>0);assert.equal(a.net,null);assert.equal(a.skirting,null);
});
test('real model room quantities use separate physical levels, exact area/height/volume and opening wall area',()=>{
 const extra=rect.flatMap(q=>[0,3.2].map(z=>({o:'wall',x:q.x,y:q.y,r:q.r,z,p:{w:q.w,t:q.t,h:z?3:2.8},op:z?[]:q.op.slice(0,1)})));
 const spec={type:'blank',extra},D=readHouse(build(spec),spec),rows=roomQuantityRows(D);
 assert.equal(D.levels.length,2);assert.equal(rows.length,2);near(rows[0].area,12,.12);near(rows[1].area,12,.12);
 near(rows[0].height,2.8);near(rows[1].height,3);near(rows[0].volume,33.6,.4);near(rows[1].volume,36,.4);
 near(rows[0].wallGross,39.2,.35);near(rows[1].wallGross,42,.35);near(rows[0].wallNet,37.1,.35);near(rows[1].wallNet,42,.35);near(rows[0].skirting,13,.35);near(rows[1].skirting,14,.35);
 assert.notEqual(rows[0].id,rows[1].id);const t=(en,es)=>es,num=(n,d=2)=>n.toFixed(d).replace('.',',');
 const tables=houseDataTables(D,t,num);const roomTable=tables.find(q=>q.rows[0].includes('Volumen m³'));assert.equal(roomTable.rows[1][5],num(rows[0].volume,2));assert.match(roomTable.rows[1][5],/,\d{2}$/);const total=tables[0].rows.find(r=>r[0]==='Volumen interior');assert.equal(total[1],num(D.volume,2)+' m³');assert.match(JSON.stringify(tables),/Muros netos m²/);assert.match(toCSV(D,t,num),/Muros brutos m²/);assert.match(toCSV(D,t,num),/Zócalo ml/);
});
test('actual L plan wall quantity is distinct from bounding rectangle, no invented virtual wall',()=>{
 // Closed physical L, 6 x 5 outside with 3 x 2 notch.
 const polygon=[[0,0],[6,0],[6,3],[3,3],[3,5],[0,5]],W=polygon.map((a,i)=>{const b=polygon[(i+1)%polygon.length];return w((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI)});
 const r={id:1},R=[r];R.at=(x,y)=>x>.1&&x<5.9&&y>.1&&y<4.9&&(x<2.9||y<2.9)?r:null;const A=roomWallAreas(R,W).get(1);
 near(A.length,21.2,.32);assert(A.gross>50);near(A.net,A.gross);near(A.skirting,A.length);
});
