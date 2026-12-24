import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {autoSheets,trialEnd,PAID} from '../axo/pro.mjs';
const now=Date.UTC(2027,5,1),box=t=>{const m=new Map(t?[['cad2d-guest-first-use-v1',String(t)]]:[]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}},on=(plan,ends)=>async()=>({ok:true,json:async()=>({plan,trialEndsAt:ends})}),o={now,host:'blackline-cad.org'},old=now-120*864e5;
test('everything is open for 90 days, then automatic sections need a plan',async()=>{
 assert.equal(await autoSheets({...o,store:box(),ask:on('free')}),true);assert.equal(await autoSheets({...o,store:box(now-89*864e5),ask:on('free')}),true);
 assert.equal(await autoSheets({...o,store:box(old),ask:on('free')}),false);assert.equal(await autoSheets({...o,store:box(old),ask:on('pro')}),true);assert.equal(await autoSheets({...o,store:box(old),ask:on('studio')}),true);
 assert.equal(await autoSheets({...o,store:box(old),ask:on('trial',new Date(now-1e3).toISOString())}),false);
 assert.equal(await autoSheets({...o,store:box(old),ask:async()=>{throw Error('offline')}}),true);assert.equal(trialEnd(box(old),now),old+90*864e5);assert.deepEqual([...PAID],['long','cross','data'])});
test('the CAD asks for the same feature, only in paid plans',()=>{const r=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),p=r('cad-plan.js');assert.match(p,/ free:\{(?:(?!auto-sheets).)*\n/);assert.equal(p.match(/'bim','auto-sheets'/g).length,2);assert.match(r('cad3d-lamina.js'),/async function sheet\(fixed\)\{if\(!allowed\(\)\)return null/)});
