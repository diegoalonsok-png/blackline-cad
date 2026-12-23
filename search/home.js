// Portada del buscador: accesos con ícono y borrado de datos. Todo queda en este navegador; nada se envía ni se cuenta.
(()=>{
"use strict";
const TILES="blackline-search-tiles",AUTO="blackline-search-auto-clear",LANG="blackline-search-lang",NS="http://www.w3.org/2000/svg";
const read=k=>{try{return localStorage.getItem(k)}catch{return null}},keep=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch{return false}};
// Dibujos propios para lo de Blackline.
const OWN={cad:["CAD2D3D","/?mode=workspace","M4 19 19 4M4 19h15V4M8.500 19v-2.500M12.500 19v-2.500M19 14.500h-2.500M19 10.500h-2.500"],plans:["Plans","/plans/","M4 4h16v16H4zM4 11h7V4M11 15v5M15 11h5"],blocks:["Blocks","/blocks/","M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12 4 7.500"],axo:["Axo","/axo/","M3 12l9-5 9 5-9 5zM7 9.800V6l5-2.800L17 6v3.800M3 12v4l9 5 9-5v-4"],convert:["Convert","/convert/","M4 8h13l-3.500-3.500M20 16H7l3.500 3.500"]};
const ES={plans:"Plantas",blocks:"Bloques",convert:"Convertir"};
const first=()=>Object.keys(OWN).map(own=>({own}));
const valid=t=>t&&(OWN[t.own]?{own:t.own}:/^https?:\/\/[^\s]+$/.test(t.u||"")&&typeof t.n==="string"?{u:t.u.slice(0,600),n:t.n.slice(0,40),i:/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(t.i||"")?t.i:""}:null);
let tiles=first(),all=false,edit=-1,timer=0;
try{const v=JSON.parse(read(TILES)||"null");if(Array.isArray(v))tiles=v.map(valid).filter(Boolean).slice(0,40)}catch{}
const save=()=>keep(TILES,JSON.stringify(tiles));
function glyph(d){const s=document.createElementNS(NS,"svg"),p=document.createElementNS(NS,"path");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");p.setAttribute("d",d);s.append(p);return s}
// La política de la página no admite imágenes en línea: el ícono guardado se dibuja en un lienzo.
function icon(t){
 if(t.own)return glyph(OWN[t.own][2]);
 const mark=el("b",(t.n.match(/[\p{L}\p{N}]/u)||["·"])[0].toUpperCase());
 if(t.i){const c=el("canvas"),raw=atob(t.i.slice(22));c.width=c.height=96;createImageBitmap(new Blob([Uint8Array.from(raw,x=>x.charCodeAt(0))],{type:"image/png"})).then(b=>c.getContext("2d").drawImage(b,0,0,96,96)).catch(()=>c.replaceWith(mark));return c}
 return mark;
}
function paint(){
 const box=$("tiles"),many=innerWidth<620?8:10,list=all?tiles:tiles.slice(0,many);if(!box)return;box.replaceChildren();
 for(const t of list){
  const i=tiles.indexOf(t),name=t.own?tr(OWN[t.own][0],ES[t.own]||OWN[t.own][0]):t.n,cell=el("div"),a=el("a"),disc=el("span"),more=el("button","⋯");
  a.href=t.own?OWN[t.own][1]:t.u;a.referrerPolicy="no-referrer";a.rel="noopener noreferrer";if(!t.own)a.target="_blank";disc.className="tile-icon";disc.append(icon(t));a.append(disc,el("span",name));
  more.type="button";more.setAttribute("aria-label",tr("Edit ","Editar ")+name);more.onclick=()=>open(i);cell.append(a,more);box.append(cell);
 }
 const act=(label,d,fn)=>{const cell=el("div"),b=el("button"),disc=el("span");b.type="button";b.className="tile-act";disc.className="tile-icon";disc.append(glyph(d));b.append(disc,el("span",label));b.onclick=fn;cell.append(b);box.append(cell)};
 act(tr("Add shortcut","Agregar acceso"),"M12 5v14M5 12h14",()=>open(-1));
 if(tiles.length>many)act(all?tr("Show less","Mostrar menos"):tr("Show all","Mostrar todos"),all?"M6 15l6-6 6 6":"M6 9l6 6 6-6",()=>{all=!all;paint()});
}
/** «mercado libre» → https://mercadolibre.com/ ; lo que ya es una dirección queda como está. */
function address(v){
 let s=String(v||"").trim();if(!s)return null;if(!/^https?:\/\//i.test(s)){if(!/\./.test(s))s=fold(s).replace(/[^a-z0-9-]/g,"")+".com";s="https://"+s}
 try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&u.hostname.includes(".")&&!u.username?u:null}catch{return null}
}
async function fetchIcon(u){
 if($("localOnly").checked)return "";
 try{const r=await fetch("/search/site-icon",{method:"POST",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify({host:u.hostname})});if(!r.ok)return "";
  const b=await createImageBitmap(await r.blob()),c=el("canvas");c.width=c.height=96;const x=c.getContext("2d");x.imageSmoothingQuality="high";const k=Math.min(96/b.width,96/b.height),w=b.width*k,h=b.height*k;x.drawImage(b,(96-w)/2,(96-h)/2,w,h);const d=c.toDataURL("image/png");return d.length<60000?d:""}catch{return ""}
}
function open(i){
 edit=i;const t=tiles[i],own=!!t?.own;$("tileTitle").textContent=t?tr("Edit shortcut","Editar acceso"):tr("Add shortcut","Agregar acceso");
 $("tileUrl").value=t&&!own?t.u:"";$("tileName").value=t&&!own?t.n:"";$("tileFields").hidden=own;$("tileSave").hidden=own;$("tileUrl").required=!own;$("tileRemove").hidden=!t;$("tileFirst").hidden=!t||i===0;$("tileNote").textContent="";$("tileDialog").showModal();if(!own)$("tileUrl").focus();
}
$("tileForm").onsubmit=async e=>{
 e.preventDefault();const u=address($("tileUrl").value);if(!u){$("tileNote").textContent=tr("Write a site name or its address, for example wikipedia.org.","Escribí el nombre de un sitio o su dirección, por ejemplo wikipedia.org.");return}
 if(edit<0&&tiles.length>=40){$("tileNote").textContent=tr("There is room for 40 shortcuts. Remove one first.","Entran 40 accesos. Quitá uno primero.");return}
 const typed=$("tileUrl").value.trim(),host=u.hostname.replace(/^www\./,""),n=$("tileName").value.trim()||(/[./]/.test(typed)?host.split(".")[0]:typed);
 const old=tiles[edit],t={u:u.href,n:(n.charAt(0).toUpperCase()+n.slice(1)).slice(0,40),i:old&&!old.own&&new URL(old.u).hostname===u.hostname?old.i:""};
 if(edit<0)tiles.push(t);else tiles[edit]=t;$("tileDialog").close();if(tiles.length>10&&edit<0)all=true;save();paint();
 if(!t.i){t.i=await fetchIcon(u);if(t.i&&tiles.includes(t)){save();paint()}}
};
$("tileRemove").onclick=()=>{tiles.splice(edit,1);save();$("tileDialog").close();paint()};
$("tileFirst").onclick=()=>{tiles.unshift(...tiles.splice(edit,1));save();$("tileDialog").close();paint()};
$("tileCancel").onclick=()=>$("tileDialog").close();
// Borrado: lo de esta búsqueda o todo lo que el buscador guarda en este navegador. Los dibujos y la licencia de CAD2D3D no se tocan.
const parts=["wipeLook","wipeLang","wipeTiles"];
$("erase").onclick=()=>{$("wipeNow1").checked=true;for(const p of parts)$(p).checked=false;$("wipeAuto").value=read(AUTO)||"0";$("wipe").showModal()};
$("wipeNow1").onchange=()=>{for(const p of parts)$(p).checked=false};$("wipeAll").onchange=()=>{for(const p of parts)$(p).checked=true};
for(const p of parts)$(p).onchange=()=>{const n=parts.filter(x=>$(x).checked).length;$("wipeAll").checked=n===parts.length;$("wipeNow1").checked=n===0};
$("wipeCancel").onclick=()=>$("wipe").close();
$("wipeAuto").onchange=()=>{const v=$("wipeAuto").value;keep(AUTO,v==="0"?null:v);arm()};
$("wipeGo").onclick=()=>{
 erase();if($("wipeLook").checked)$("resetColor").onclick();if($("wipeTiles").checked){keep(TILES,null);tiles=first();all=false}if($("wipeLang").checked){keep(LANG,null);setLanguage("en")}
 paint();$("wipe").close();$("status").textContent=tr("Cleared.","Borrado.");$("q").focus();
};
function arm(){clearTimeout(timer);const m=+(read(AUTO)||0);if([5,15,30].includes(m))timer=setTimeout(()=>{erase();$("status").textContent=tr("Cleared after "+m+" minutes without use.","Borrado tras "+m+" minutos sin uso.")},m*60000)}
for(const k of ["pointerdown","keydown"])document.addEventListener(k,arm,{passive:true});arm();
window.BlacklineHome={paint,address};paint();
})();
