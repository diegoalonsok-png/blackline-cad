'use strict';const test=require('node:test'),assert=require('node:assert/strict');
test('film lights use independent shared Styles shader inputs and inherit AXO without mutation',async()=>{
 const {filmEffects,filmLight}=await import('../axo/film-style.mjs');
 const values={sunOn:{value:1},sun:{value:{set:(...v)=>values.dir=v}},stylesSunPower:{value:0},stylesSunTint:{value:{set:(...v)=>values.tint=v}},lampN:{value:2},clear_:{value:.08},stylesDetail:{value:1}};
 const stage={u:values},sun={on:false,force:75},s=filmEffects(stage,sun);
 assert.equal(s.shadows,false);assert.equal(s.shadowStrength,75);assert.equal(s.roomLights,true);assert.equal(s.glass,true);assert.equal(s.enhanced,true);
 const pos={up:true,dir:[.5,.5,.707]};filmLight(stage,{...s,shadows:false,sunlight:true,sunStrength:85,sunColor:'#ffd080'},pos);
 assert.equal(values.sunOn.value,0);assert.equal(values.stylesSunPower.value,.85);assert.deepEqual(values.dir,pos.dir);assert.deepEqual(values.tint,[1,208/255,128/255]);
 filmLight(stage,{...s,shadows:true,sunlight:false},pos);assert.equal(values.sunOn.value,1);assert.equal(values.stylesSunPower.value,0);
 filmLight(stage,{...s,shadows:true,sunlight:true,sunStrength:200},{...pos,up:false});assert.equal(values.sunOn.value,0);assert.equal(values.stylesSunPower.value,0);assert.deepEqual(sun,{on:false,force:75});
});
