/* Fecha de última modificación de cada página pública: en sus datos estructurados (dateModified) y en su sitemap (lastmod).
   A las páginas sin versión en otro idioma les agrega su propio hreflang.
   La fecha cambia sólo cuando cambia el contenido: se guarda una huella por página en scripts/data/page-dates.json.
   Lo llaman los generadores de páginas; tras editar una a mano: node scripts/page-dates.mjs   (--check sólo comprueba) */
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {bare,stamp} from './page-meta.mjs';
const R=new URL('../',import.meta.url),S='https://blackline-cad.org/',DB=new URL('scripts/data/page-dates.json',R),read=f=>readFileSync(new URL(f,R),'utf8'),check=process.argv.includes('--check'),today=new Date().toISOString().slice(0,10);
const old=existsSync(DB)?JSON.parse(readFileSync(DB,'utf8')):{},next={},changed=[];
const put=(f,t)=>{if(read(f)===t)return;changed.push(f);if(!check)writeFileSync(new URL(f,R),t)};
const maps=readdirSync(R).filter(f=>/^sitemap.*\.xml$/.test(f)),seen=new Set();
const fileOf=u=>{const p=u.slice(S.length);return !p||p.endsWith('/')?p+'index.html':p+'.html'};
const gitDate=f=>{try{return execFileSync('git',['log','-1','--format=%cs','--',f],{cwd:R,encoding:'utf8'}).trim()}catch{return ''}};
for(const m of maps){const xml=read(m);put(m,xml.replace(/<loc>([^<]+)<\/loc>(\s*<lastmod>([^<]*)<\/lastmod>)?/g,(_,loc,__,was)=>{const f=fileOf(loc);
 if(!seen.has(f)){seen.add(f);const h=read(f),k=createHash('sha256').update(bare(h)).digest('hex').slice(0,12),o=old[f];
  /* La primera vez, la fecha sale del historial de git. */
  const d=o?(o[0]===k?o[1]:today):[gitDate(f)||today,was||''].sort().at(-1).slice(0,10);next[f]=[k,d];put(f,stamp(h,loc,d))}
 return `<loc>${loc}</loc><lastmod>${next[f][1]}</lastmod>`}))}
if(check){if(changed.length){console.error('Fechas sin actualizar: node scripts/page-dates.mjs\n'+changed.slice(0,12).join('\n'));process.exit(1)}}
else{writeFileSync(DB,'{\n'+Object.keys(next).sort().map(f=>JSON.stringify(f)+':'+JSON.stringify(next[f])).join(',\n')+'\n}\n');console.log(seen.size,'páginas con fecha;',changed.length,'archivos actualizados')}
