'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('cad3d-lab.js','utf8');
const fn=src.slice(src.indexOf('function cad3dStudioReadPass('),src.indexOf('function cad3dStudioCapture('));
for(const [w,h] of [[1,1],[3,2],[2,3],[7,9],[16,16]]){
 test('studio readback preserves every byte and reverses rows '+w+'x'+h,()=>{
  const input=Uint8Array.from({length:w*h*4},(_,i)=>(i*37+19)%256);
  const oldTarget={},state={target:oldTarget,disposed:0,alpha:.4};
  const renderer={getRenderTarget:()=>state.target,getClearAlpha:()=>state.alpha,getClearColor:()=>{},setRenderTarget:t=>state.target=t,setClearColor:(_,a)=>state.alpha=a,clear:()=>{},readRenderTargetPixels:(_t,_x,_y,_w,_h,raw)=>raw.set(input)};
  const T={Color:class{},WebGLRenderTarget:class{dispose(){state.disposed++;}}};
  const c={T,renderer};vm.createContext(c);vm.runInContext(fn,c);
  const actual=c.cad3dStudioReadPass(w,h,0,()=>{});
  const expected=[];for(let y=h-1;y>=0;y--)expected.push(...input.slice(y*w*4,(y+1)*w*4));
  assert.deepEqual(Array.from(actual),expected);assert.equal(state.target,oldTarget);assert.equal(state.alpha,.4);assert.equal(state.disposed,1);
  assert.throws(()=>c.cad3dStudioReadPass(w,h,0,()=>{throw Error('draw failure');}),/draw failure/);
  assert.equal(state.target,oldTarget);assert.equal(state.alpha,.4);assert.equal(state.disposed,2);
 });
}
