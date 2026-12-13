// Operates on the live gallery. Never add items to its editorial selection.
(function(){
"use strict";
const type=document.currentScript.dataset.gallery,plans=type==="plans";
const field=document.getElementById("search"),file=document.getElementById("similarFile");
const status=document.getElementById("similarStatus"),reset=document.getElementById("removeSimilar");
const es=()=>document.documentElement.lang==="es";
let photo=null,ticket=0,source=null,count=0,engine=null,previous="",matches=null;
function prepare(query,items){
 if(!query.trim()||!window.BlacklineCadSearch){previous="";matches=null;return}
 if(source!==items||count!==items.length){
   source=items;count=items.length;previous="";
   const index={plans:[],blocks:[],commands:[]};
   index[type]=items.map(x=>({
     id:x.id,es:x.name,en:x.en,cat:x.cat,author:x.author,scheme:x.scheme,kind:x.kind,
     tags:x.tags,view:x.drawing||"floor",dim:x.dimension,area:x.area,beds:x.dorms,baths:x.baths,
     formats:plans?Object.keys(x.files||{}):(x.formats||[])
   }));
   engine=window.BlacklineCadSearch.create(index);
 }
 if(previous!==query){
   const result=engine.search(query,type);
   matches=new Map(result.rows.map((r,i)=>[r.item.id,i]));
   previous=query;
 }
}
function order(rows){
 if(!photo)return rows;
 const hits=window.BlacklineVisual.rank(photo.hash,{[type]:rows.map(x=>({id:x.id,image:true}))},window.BlacklineVisualData,type);
 const index=new Map(rows.map(x=>[x.id,x]));
 return hits.slice(0,36).map(x=>index.get(x.item.id));
}
function refresh(){field.dispatchEvent(new Event("input"))}
function clear(){
 ticket++;photo=null;status.replaceChildren();reset.hidden=true;file.value="";
}
document.getElementById("findSimilar").onclick=()=>file.click();
file.onchange=async()=>{
 const input=file.files[0];if(!input)return;
 clear();const n=ticket;
 status.textContent=es()?"Comparando formas…":"Comparing shapes…";
 try{
   const result=await window.BlacklineReference.inspect(input);
   if(n!==ticket)return;
   photo=result;
   status.replaceChildren(result.canvas,document.createTextNode(es()?"Similares por forma · en este dispositivo":"Similar shapes · on this device"));
   reset.hidden=false;
 }catch(e){if(n!==ticket)return;status.textContent=window.BlacklineReference.message(e,es())}
 refresh();
};
reset.onclick=()=>{clear();refresh();field.focus()};
window.addEventListener("pagehide",clear);
window.BlacklineGallery={prepare,includes:id=>matches?.has(id)||false,order,isVisual:()=>!!photo};
if(field.value)refresh();
})();
