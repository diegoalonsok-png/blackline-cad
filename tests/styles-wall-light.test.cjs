'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('window area art projects only real vertical receiver; opaque mask blocks light and angle changes shape',async()=>{
 const {makeWindowWallLight,wallLightDirection}=await import('../styles/window-wall-light.mjs');
 const q={x:0,y:0,z:.5,h:1.5,w:2,u:[0,1],n:[1,0],room:{spans:[{x0:0,x1:4,y0:-2,y1:6}]}},blocker={c:1},W={k:'wall'},source=[blocker],snapshot=JSON.stringify(source);
 const opt={local:p=>p,rot:(x,y)=>[x,y],faces:(p,f)=>f([[1,.5,.8],[1,1.5,.8],[1,1.5,1.7],[1,.5,1.7]],[-1,0,0]),height:3},receiver=[[2,0,0],[2,4,0],[2,4,3],[2,0,3]],screen=p=>[p[1],p[2]];
 const ray=wallLightDirection(q);assert(Math.abs(ray.ray[0]-ray.ray[1])<1e-9);assert(ray.horizontal);
 const lit=makeWindowWallLight([q],source,opt,{angle:45,power:.85}),art=lit(receiver,[-1,0,0],W,screen);assert.match(art,/data-window-wall-light="true"/);assert.match(art,/data-wall-light-angle="45"/);assert.match(art,/data-window-wall-occluder="true"/);assert.match(art,/mask="url\(#window-wall-light-1\)"/);assert.match(art,/fill-opacity="0.85"/);
 assert.equal(lit(receiver,[0,0,1],W,screen),'');assert.equal(lit(receiver,[-1,0,0],{k:'furniture'},screen),'');
 const plain=makeWindowWallLight([q],[],opt,{angle:45,power:.85})(receiver,[-1,0,0],W,screen);assert.doesNotMatch(plain,/data-window-wall-occluder/);
 const zero=makeWindowWallLight([q],[],opt,{angle:0,power:.85})(receiver,[-1,0,0],W,screen);assert.notEqual(zero.match(/data-window-wall-light-face="true" points="([^"]+)"/)?.[1],plain.match(/data-window-wall-light-face="true" points="([^"]+)"/)?.[1]);
 assert.equal(makeWindowWallLight([q],source,opt,{power:0})(receiver,[-1,0,0],W,screen),'');assert.equal(JSON.stringify(source),snapshot);
});
