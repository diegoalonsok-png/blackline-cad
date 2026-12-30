/* Optional sheet appearance: exact Styles colour sets, mapped to actual viewer roles.
 * These are SVG presentation values only. Model entities, DXF/DWG bytes and layer colours stay untouched. */
export const SETS=Object.freeze([["#86a9d4","#fce5d9","#b1d0f1","#ffc69d","#3a5fae"],["#4f6b52","#f1efe4","#cfe0d4","#e6b56a","#26352a"],["#b5532f","#fbeee3","#e9d3c0","#8fa67a","#4a2115"],["#7a6aa8","#f3eef8","#d9cfec","#f2b8a8","#3a2f5c"],["#0f6b6b","#eef6f4","#bfe0dc","#f0a868","#0c3a3d"],["#d98a94","#fdf1ee","#f6d5d3","#a9c3a4","#5b2730"],["#3c4046","#f4f4f2","#dfe3e6","#f6b443","#15171a"],["#c79a5b","#faf4e8","#e8dcc3","#7f9fb8","#4a3518"]].map(Object.freeze));
export const ROLES=Object.freeze([['ink','Drawing lines and text','Líneas y texto del dibujo'],['paper','Presentation paper','Papel de presentación'],['accent','Dimension strokes','Trazos de cotas'],['hatch','Existing hatch fill','Relleno de sombreados existentes'],['area','Measured area fill','Relleno de áreas medidas'],['border','Sheet rules','Líneas del rótulo']].map(Object.freeze));
const mix=(c,d,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-t)+parseInt(d.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function fromSet(i){const q=SETS[i];if(!q)return null;return {ink:q[0],paper:q[1],accent:q[3],hatch:q[2],area:mix('#ffffff',q[3],.3),border:mix('#ffffff',q[4],.22)}}
export const DEFAULT_PALETTE=Object.freeze({ink:'#0f6b6b',paper:'#eef6f4',accent:'#f0a868',hatch:'#bfe0dc',area:'#fbe5d2',border:'#cdcfda'});
export function validPalette(p){return !!p&&ROLES.every(([k])=>/^#[0-9a-f]{6}$/i.test(p[k]||''))}
const lum=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
export function applyPaper(svg,p){if(!validPalette(p))return svg;let result=svg.replace(/(<svg[^>]*>)(<rect[^>]*fill=)"#fff"/,'$1$2"'+p.paper+'"').replace('<g fill="none" stroke="#111">','<g fill="none" stroke="'+p.border+'">');
 // Dark sheet looks must keep the entire ISO title block and source warning legible;
 // cream notes retain their explicit independent fills.
 if(lum(p.paper)<.24){const ink=contrast(p.ink,p.paper)>=4.5?p.ink:'#ffffff';
  result=result.replace(/(<rect x="[\d.-]+" y="[\d.-]+" width="[\d.-]+" height="[\d.-]+" fill=)"#fff"\/>/g,'$1"'+p.paper+'"/>')
  .replace(/(<g font-family="[^"]+" fill=)"#111">(?=<text)/,'$1"'+ink+'">')
  .replace(/(<text data-partial-source="true"[^>]*fill=)"#9c481c"/,'$1"#ffcf9b"');
 }
 return result
}
