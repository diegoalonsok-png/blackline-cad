// Build a static snapshot using the same editorial rules as the public galleries.
// Run from a trusted checkout. The adapters read tracked assets only. No network.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createContext, runInContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const read = path => readFileSync(path, 'utf8');
const paths = new Set(execFileSync('git',['ls-files','-z'],{encoding:'utf8',maxBuffer:8e6}).split('\0'));
const json = path => JSON.parse(read(path));

// Only serialize the small subset of geometric primitives used by the Blocks viewer.
function svgNode(tag) {
  const children=[],attrs={};
  assert(['svg','polygon','ellipse','path'].includes(tag));
  return {
    append:child=>children.push(child),
    setAttribute(key,value){
      if (['role','aria-label','stroke-linejoin'].includes(key))return;
      assert(/^(viewBox|d|points|stroke|fill|stroke-width|cx|cy|rx|ry|opacity)$/.test(key));
      value=String(value);
      assert(/^[a-z0-9#. ,+-]+$/i.test(value));
      attrs[key]=value.startsWith('#')?value:value.replace(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi,n=>String(+Number(n).toFixed(5)));
    },
    markup(id){
      const name=tag==='svg'?'symbol':tag;
      if(id)attrs.id=id;
      const props=Object.entries(attrs).map(([k,v])=>' '+k+'="'+v+'"').join('');
      return '<'+name+props+(children.length?'>'+children.map(x=>x.markup()).join('')+'</'+name+'>':'/>');
    },
    children
  };
}
const symbols=[];
async function gallery(site) {
  const source = read(site+'/index.html').match(/"use strict";[\s\S]*?(?=<\/script>)/)[0];
  const context = createContext({
    document:{ createElementNS:(_,tag)=>svgNode(tag),getElementById:()=>({addEventListener(){}}),querySelectorAll:()=>[] },
    location:{search:'',origin:'https://blackline-cad.org'},
    setTimeout:()=>0,clearTimeout(){},atob,URL,URLSearchParams,
    fetch:async path=>{
      const file=path.slice(1);
      if(!paths.has(file) || !file.endsWith('.json')) return {ok:false,status:404};
      return {ok:true,json:async()=>json(file)};
    }
  });
  const evaluate=(code,filename=site)=>runInContext(code,context,{filename,timeout:5000});
  evaluate('this.window=this; window.parent=window');
  // Stop before registering navigation handlers. Never request dynamic or external assets.
  const end=source.lastIndexOf(site==='plans'?"$('authors').onchange=":"$('lang').onclick=");
  assert(end>0, 'Check the '+site+' gallery adapter');
  evaluate(source.slice(0,end)+'\nrender=()=>{};');
  if(site==='blocks'){
    for (const src of evaluate('LIBRARY_SCRIPTS')) {
      const path=src.slice(1).split('?')[0];
      assert(paths.has(path),path);
      evaluate(read(path),path);
    }
    evaluate('libraryScripts=async()=>{};polyCatalogue=async()=>[];');
  }
  await evaluate('load()');
  const errors=evaluate(site==='plans'?'errors':'failed');
  assert(!errors.filter(x=>x!=='Published owner CAD').length,String(errors));
  if(site==='blocks'){
    for(const x of evaluate("all.filter(x=>!x.pro&&!planCategories.has(x.cat)&&['mesh','native'].includes(x.kind))")){
      assert(/^[a-z0-9_-]+$/i.test(x.id));
      const svg=evaluate(x.kind==='mesh'?'meshPreview':'nativePreview')(x);
      if(svg.children.length) {
        x.preview='#'+x.id;
        symbols.push(svg.markup(x.id));
      }
    }
  }
  return evaluate(site==='plans'?
    'all.filter(x=>!x.block&&!hidden.has(x.id)).map(x=>({...x,work:workFor(x),labels:cats[x.cat]}))':
    'all.filter(x=>!x.pro&&!planCategories.has(x.cat)&&eligiblePreview(x)).map(x=>({...x,labels:labels[x.cat]}))');
}
const plans=await gallery('plans'),blocks=await gallery('blocks');
const types=new Map(json('assets/arq-tipologias/v1/index.json').map(t=>[t.code,t]));
const clean=s=>s?.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
function manual(path){
  const rows=new Map();
  for(const [,category,row] of read(path).matchAll(/<tr data-cat="([^"]+)">([\s\S]*?)<\/tr>/g)){
    const [id,es,en,key,description]=[...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(m=>clean(m[1].split('<span')[0]));
    if(!id||!description)throw Error('Incomplete manual entry');
    const aliases=[...new Set([es,en,key].join(',').split(',').map(x=>x.trim()).filter(Boolean))];
    rows.set(id,{id,category,aliases,description});
  }
  return rows;
}
const examples=new Map(JSON.parse(read('manual-comandos.html').match(/const data=(\[.*?\]);let category/)[1])
  .filter(x=>x.example&&x.example!==x.cmd).map(x=>[x.cmd,clean(x.example)]));
const en=manual('cad-command-reference.html');
const commands=[...manual('manual-comandos.html').values()].map(({id,category,aliases,description})=>{
  const item=en.get(id);
  assert(item,'Missing translation for '+id);
  return {id,es:description,en:item.description,aliases,example:examples.get(id),labels:[category,item.category]};
});
function preview(x) {
  if(x.preview?.startsWith('#'))return x.preview;
  if(x.preview?.startsWith('/')&&paths.has(x.preview.slice(1)))return x.preview;
}
const data={
  plans:plans.map(x=>{
    const t=types.get(x.id);
    const path='assets/arq-catalogue/v1/'+x.id+'.json';
    const rooms=x.kind==='native'&&x.cat==='house'&&paths.has(path)?json(path).rooms:[];
    const count=k=>rooms?.filter(r=>r.kind===k).length||undefined;
    return {id:x.id,es:x.name,en:x.en,cat:x.cat,view:x.drawing||'floor',kind:x.kind,
      area:x.area?+x.area.toFixed(2):undefined,beds:x.dorms??count("bedroom"),baths:t?.baths??count("bathroom"),scheme:x.scheme||undefined,
      author:x.work?.authors.join(' · ')||x.author||undefined,
      tags:[...(x.work?.aliases||[]),x.work?.es,x.work?.en,x.work?.place,x.period,x.work?.styleEs,x.work?.styleEn].filter(Boolean).join(' ')||undefined,
      formats:Object.keys(x.files||{}),image:preview(x)};
  }),
  blocks:blocks.map(x=>({id:x.id,es:x.name,en:x.en!==x.name?x.en:undefined,cat:x.cat,
    dim:x.dimension,formats:x.formats,w:x.w,d:x.d,h:x.h,image:preview(x)})),
  commands
};
assert(data.plans.length>900&&data.blocks.length>1200&&commands.length>=280);
const output='// Generated from the public galleries and manuals by build-cad-index.mjs.\nwindow.BlacklineCadData={\n'+
  Object.entries(data).map(([k,rows])=>k+':[\n'+rows.map(x=>JSON.stringify(x)).join(',\n')+'\n]').join(',\n')+'\n};\n';
const files={'search/cad-data.js':output,'search/cad-preview.svg':'<svg xmlns="http://www.w3.org/2000/svg">\n'+symbols.join('\n')+'\n</svg>\n'};
for (const [path,contents] of Object.entries(files)){
  if(process.argv.includes('--check'))assert(read(path)===contents,'Rebuild '+path);
  else writeFileSync(path,contents);
}
console.log(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.length])),symbols.length+' vector previews');
