/* Avisa a IndexNow las páginas cambiadas que están en los sitemaps. Uso: node scripts/indexnow.mjs mind/index.html … */
import {readFileSync,readdirSync} from 'node:fs';const S='https://blackline-cad.org',K='f0355ecd588f478183e74d1718a30bc2',R=new URL('../',import.meta.url);
const known=new Set(readdirSync(R).filter(f=>/^sitemap.*\.xml$/.test(f)).flatMap(f=>[...readFileSync(new URL(f,R),'utf8').matchAll(/<loc>([^<]+)/g)].map(m=>m[1].replace(/&amp;/g,'&'))));
const urls=[...new Set(process.argv.slice(2).map(f=>S+'/'+f.replace(/(?:^|(?<=\/))index\.html$/,'').replace(/\.html$/,'')))].filter(u=>known.has(u)).slice(0,1000);if(!urls.length){console.log('Nothing to tell.');process.exit(0)}
const r=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify({host:'blackline-cad.org',key:K,keyLocation:S+'/'+K+'.txt',urlList:urls})});console.log(r.status,urls.length,'pages');if(r.status>=500)process.exit(1);
