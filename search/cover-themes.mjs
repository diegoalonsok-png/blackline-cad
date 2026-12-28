/* Search cover adaptations of the shared Mind palettes and wallpapers.
   Search keeps its own wordmark and functional layout; only the landing's
   presentation changes. All cover assets are same-origin and allowlisted. */
import {COVERS,image} from '../mind/covers.mjs?v=2';
const SYSTEM='system-ui,-apple-system,Segoe UI,sans-serif',MONO='ui-monospace,Consolas,monospace',SERIF='Georgia,"Times New Roman",serif',HEAVY='"Arial Black",Arial,sans-serif';
const layouts={
 blackline:{weight:850,tracking:'-.065em',radius:'12px',gap:'32px'},
 pro:{weight:750,tracking:'-.045em',radius:'12px',gap:'28px'},
 minimal:{weight:350,tracking:'.05em',radius:'4px',gap:'42px'},
 neon:{weight:800,tracking:'.04em',case:'uppercase',radius:'36px',gap:'36px'},
 pop:{font:HEAVY,weight:900,tracking:'-.065em',stack:true,radius:'28px',gap:'22px'},
 blueprint:{font:MONO,weight:650,tracking:'.025em',stack:true,radius:'6px',gap:'30px'},
 board:{font:SERIF,weight:500,tracking:'-.025em',radius:'4px',gap:'38px'},
 concrete:{font:HEAVY,weight:850,tracking:'-.045em',stack:true,radius:'2px',gap:'24px'},
 bauhaus:{font:HEAVY,weight:900,tracking:'-.07em',stack:true,radius:'0',gap:'24px'},
 terminal:{font:MONO,weight:600,tracking:'.04em',case:'uppercase',radius:'3px',gap:'36px'},
 axonometric:{weight:750,tracking:'.005em',stack:true,radius:'8px',gap:'26px'},
 capsules:{weight:750,tracking:'-.035em',radius:'999px',gap:'33px'},
 section:{font:MONO,weight:600,tracking:'.02em',stack:true,radius:'8px',gap:'28px'},
 city:{font:SERIF,weight:600,tracking:'-.04em',radius:'12px',gap:'34px'},
 aurora:{weight:450,tracking:'.02em',radius:'36px',gap:'40px'},
 planes:{weight:700,tracking:'.025em',case:'uppercase',radius:'4px',gap:'28px'},
 arches:{font:SERIF,weight:500,tracking:'-.03em',stack:true,radius:'28px',gap:'30px'},
 contrast:{weight:850,tracking:'-.025em',radius:'4px',gap:'24px'}
};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
const blend=(a,b,t)=>hex(rgb(a).map((v,i)=>v*(1-t)+rgb(b)[i]*t));
const lum=h=>{const [r,g,b]=rgb(h).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const readable=(bg,preferred)=>contrast(bg,preferred)>=4.5?preferred:contrast(bg,'#ffffff')>=contrast(bg,'#111315')?'#ffffff':'#111315';
export const searchCovers=COVERS.map(c=>{
 const [id,en,es,dark,bg,panel,card,border,fg,muted,accent,font,veil]=c,L=layouts[id]||(id.startsWith('pride')?{weight:800,tracking:'-.025em',radius:'28px',gap:'32px'}:{});
 return {id,en,es,dark:!!dark,bg,panel,card,border,fg:readable(bg,fg),muted:readable(bg,muted),accent:readable(bg,accent),button:accent,buttonInk:readable(accent,'#111315'),font:font||SYSTEM,titleFont:L.font||font||SYSTEM,weight:L.weight||700,tracking:L.tracking||'-.055em',stack:!!L.stack,titleCase:L.case||'none',radius:L.radius||'26px',gap:L.gap||'26px',wallpaper:image(id),thumb:image(id,true),veil:Math.max(.65,veil)};
});
export const coverById=id=>searchCovers.find(c=>c.id===id)||null;
/* A veil based on the actual background and visible foreground keeps
   worst-case dark/light parts of each image legible. The wallpaper remains
   visible, with all controls and result cards on their original surfaces. */
export function coverVeil(cover,bg=cover.bg,fg=cover.fg,muted=cover.muted){
 let a=cover.veil;
 for(;a<.90;a+=.025){const low=blend('#000000',bg,a),high=blend('#ffffff',bg,a);if([fg,muted].every(c=>contrast(low,c)>=4.5&&contrast(high,c)>=4.5))break}
 return bg+Math.round(Math.min(.9,a)*255).toString(16).padStart(2,'0');
}
export function coverPresentation(cover,base=cover.bg,fg=cover.fg,muted=cover.muted){
 return {'--cover-font':cover.font,'--cover-title-font':cover.titleFont,'--cover-title-weight':String(cover.weight),'--cover-title-tracking':cover.tracking,'--cover-title-part':cover.stack?'block':'inline','--cover-title-case':cover.titleCase,'--cover-radius':cover.radius,'--cover-gap':cover.gap,'--cover-accent':readable(base,cover.accent),'--cover-image':cover.wallpaper?`url("${cover.wallpaper}")`:'none','--cover-veil':coverVeil(cover,base,fg,muted)};
}
