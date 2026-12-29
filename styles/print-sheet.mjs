/* Isolate the print copy of a sheet from the still-mounted screen SVG.
   A hidden screen gradient/mask with the same ID can resolve in print instead
   of the printed definition, leaving apparently wireframe objects. */
export function printSVG(source,prefix='styles-print-'){
 const ids=new Map();for(const m of source.matchAll(/(?:^|\s)id=(["'])([^"']+)\1/g))ids.set(m[2],prefix+m[2]);
 return source.replace(/(\s)id=(["'])([^"']+)\2/g,(_,w,q,id)=>w+'id='+q+(ids.get(id)||id)+q)
  .replace(/url\(\s*(["']?)#([^\s)"']+)\1\s*\)/g,(_,q,id)=>'url('+q+'#'+(ids.get(id)||id)+q+')')
  .replace(/(\s(?:xlink:)?href=)(["'])#([^"']+)\2/g,(_,key,q,id)=>key+q+'#'+(ids.get(id)||id)+q);
}
export function stylesPrintMarkup({svg,W,H}){
 if(!svg||!Number.isFinite(W)||!Number.isFinite(H)||W<=0||H<=0)throw Error('invalid sheet');
 return printSVG(svg)+'<style>@page{size:'+W+'mm '+H+'mm;margin:0}@media screen{#print{display:none}}@media print{html,body{margin:0!important;padding:0!important;width:'+W+'mm;height:'+H+'mm}#print{display:block!important;margin:0!important;padding:0!important;width:'+W+'mm;height:'+H+'mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}#print>svg{display:block!important;width:'+W+'mm!important;height:'+H+'mm!important;max-width:none!important;max-height:none!important}#print *{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style>';
}
