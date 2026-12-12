"use strict";
const fs=require("node:fs"),path=require("node:path");
function suite(html,parserSource){
 const cut=(a,b)=>{let i=html.indexOf(a),j=html.indexOf(b,i+1);if(i<0||j<0)throw Error(a);return html.slice(i,j)};
 const fn=n=>{let i=html.indexOf("function "+n+"(");if(i<0)throw Error(n);return html.slice(i,html.indexOf("\n}",i)+2)};
 const src=[cut("function transformEntity(","function cadMirrorExact("),cut("function cadMirrorExact(","function doTransform(t,p)"),...["cadOpeningMirrorGeometry","cadMirrorGenericBlockGeometry","blockChildren","blockInsertionEntities","cadNonUniformInsertion","blockInstanceGeometry","blDynDimensions","blDynBounds"].map(fn),cut("function buildDXFText(","function exportDXF(")].join("\n");
 const state={unit:"m",file:"mirror-test",layers:[{id:"0",name:"0",color:"#ffffff",visible:true,width:.18}],blocks:{door:{name:"door",entities:[{type:"line",a:{x:0,y:0},b:{x:1,y:0},layer:"0"},{type:"arc",c:{x:0,y:0},r:1,a0:0,a1:Math.PI/2,layer:"0"}]}},entities:[]};
 const init=`const P=(x,y)=>({x,y}),clone=x=>JSON.parse(JSON.stringify(x)),TAU=2*Math.PI,arcSweep=(a,b)=>((b-a)%TAU+TAU)%TAU||TAU,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),layerFor=e=>state.layers[0],dxfNum=x=>String(Number(x)),fontToDXFStyle=()=> 'STANDARD',cadIsMText=()=>false,cadIsGradient=()=>false,flattenCADEntities=es=>es.flatMap(e=>e.type==='blockRef'?blockChildren(e):[e]),dimensionPrimitives=()=>[],cadHatchPatternPrimitives=()=>[];const window={};`;
 const api=new Function("state",init+src+"\nreturn {cadMirrorExact,blockChildren,buildDXFText,cadMirrorPlan}")(state);
 const original={id:1,type:"blockRef",blockName:"door",p:{x:3,y:4},rotation:30,scale:1,layer:"0"};const a={x:0,y:0},b={x:0,y:1};const mirrored={...api.cadMirrorExact(original,a,b),id:2};const old=api.blockChildren(original),now=api.blockChildren(mirrored);
 const dxf=api.buildDXFText([original,mirrored],"mirror",state.layers);const root={};new Function("globalThis","performance",parserSource)(root,{now:()=>Date.now()});const parsed=root.CAD2DDxfParser.parse(dxf,{},{textHeight:.2});
 const check=(v,label)=>{if(!v)throw Error(label)},near=(x,y)=>Math.abs(x-y)<1e-8,point=(p,q)=>near(p.x,q.x)&&near(p.y,q.y);
 check(parsed.entities.length===2&&parsed.entities.every(e=>e.type==="blockRef"),"two native INSERTs");
 check(parsed.unitCode===6,"meters retained");check(parsed.warnings.length===0,"unexpected warnings "+parsed.warnings);
 const first=parsed.entities[0],second=parsed.entities[1];check(point(first.p,original.p)&&point(second.p,mirrored.p),"insertion positions");
 state.blocks=parsed.blocks;const reread=api.blockChildren(second);const line=now.find(e=>e.type==="line"),reline=reread.find(e=>e.type==="line");check(line&&reline&&point(line.a,reline.a)&&point(line.b,reline.b),"reflected line geometry");const arc=now.find(e=>e.type==="arc"),rearc=reread.find(e=>e.type==="arc");const ep=(e,t)=>({x:e.c.x+e.r*Math.cos(t),y:e.c.y+e.r*Math.sin(t)});check(arc&&rearc&&near(arc.r,rearc.r)&&point(ep(arc,arc.a0),ep(rearc,rearc.a0))&&point(ep(arc,arc.a1),ep(rearc,rearc.a1)),"reflected arc geometry");
 check(point(now[0].a,{x:-old[0].a.x,y:old[0].a.y})&&point(now[0].b,{x:-old[0].b.x,y:old[0].b.y}),"world reflection");
 return {checks:7,bytes:dxf.length,warnings:parsed.warnings,blocks:Object.keys(parsed.blocks)};
}
console.log(suite(fs.readFileSync(path.join(__dirname,"../index.html"),"utf8"),fs.readFileSync(path.join(__dirname,"../cad-dxf-parser.js"),"utf8")));
