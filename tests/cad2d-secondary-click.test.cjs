'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
test('2D secondary-click dispatches once, preserves Enter, and exposes long-press options',()=>{
 const a=html.indexOf('function cad2dHandleSecondaryClick('),b=html.indexOf('// Ribbon and toolbar buttons',a);
 const events={},calls=[];let time=0;
 const state={tool:'line',selected:[],entities:[]};
 const ctx={canvas:{addEventListener:(k,cb)=>events[k]=cb},state,$:k=>k==='command'?{value:''}:{classList:{remove(){}}},world:x=>x,P:(x,y)=>({x,y}),cad2dLtscalePending:false,cad2dSavetimePending:false,cadBlockBaseJob:null,cadSelectionAnchor:null,openCadSnapOverrideMenu:()=>calls.push('snap'),openCadContextMenu:()=>calls.push('menu'),cadRightClickEnter:()=>calls.push('enter'),performance:{now:()=>time}};
 vm.runInNewContext(html.slice(a,b),ctx);
 const e={button:2,pointerId:1,clientX:10,clientY:10,offsetX:10,offsetY:10,preventDefault(){}};
 function click(duration,expected,mods={},move=0){calls.length=0;events.pointerdown({...e,...mods});events.contextmenu({...e,...mods});time+=duration;events.pointerup({...e,...mods,clientX:10+move});events.contextmenu({...e,...mods});assert.deepEqual(calls,expected);}
 click(50,['enter']);click(300,['menu']);click(50,['snap'],{shiftKey:true});click(50,[],{},10);state.tool='select';click(50,['menu']);
});
