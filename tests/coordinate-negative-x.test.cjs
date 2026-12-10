'use strict';
// Una X absoluta negativa escrita en la línea de comandos (-4,-4 ⏎) debe conservar el signo.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');

const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function slice(from,to){
 const a=html.indexOf(from),b=html.indexOf(to,a);
 assert.ok(a>=0&&b>a,'no se encontró: '+from);
 return html.slice(a,b);
}
const normalize=slice('function cad2dNormalizeCommand(value){','// Additional bilingual command synonyms');
const parse=slice('function parseCoordinate(s){','/* Searchable registry');
const branch=slice('const commandInput=value,immediate=','// OFFSET accepts the number directly')+
 slice('let p=parseCoordinate(','// STRETCH: distance + Enter');

function typed(text,last){
 let placed=null;
 new Function('value','state','P','add','handlePoint',`
  const cad2dAliasLanguage='en',cadCustomAliases={},CAD2D_LANGUAGE_ALIASES={en:{},es:{}},CAD2D_TYPED_ALIASES={};
  const CAD_COMMAND_UNMATCHED={},cadDispatchImmediate=()=>CAD_COMMAND_UNMATCHED,schedule=()=>{};
  let cad2dLastCommand='';
  ${normalize}
  ${parse}
  (function(){const upper=cad2dNormalizeCommand(value);${branch}})();
 `)(text,{stage:last?[last]:[]},(x,y)=>({x,y}),(a,b)=>({x:a.x+b.x,y:a.y+b.y}),p=>{placed=p});
 return placed;
}

test('absolute coordinates keep the sign of a negative X',()=>{
 for(const [text,x,y] of [['-4,-4',-4,-4],['-2.5,1',-2.5,1],['-3;2',-3,2],['0,0',0,0],['4,-4',4,-4],['+1,2',1,2]])
  assert.deepEqual(typed(text),{x,y},text);
});
test('negative polar distance and relative coordinates stay correct',()=>{
 const p=typed('-5<0');assert.ok(Math.abs(p.x+5)<1e-9&&Math.abs(p.y)<1e-9);
 assert.deepEqual(typed('@-3,0',{x:1,y:2}),{x:-2,y:2});
});
