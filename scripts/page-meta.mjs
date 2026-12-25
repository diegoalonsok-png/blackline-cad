/* Fecha e idioma de una página, sin tocar su contenido. Lo usan scripts/page-dates.mjs y su prueba. */
const S='https://blackline-cad.org/';
const TYPES='WebPage|CollectionPage|TechArticle|SoftwareApplication|WebApplication|WebSite|FAQPage|HowTo',LD=/(<script type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g,OWN='<script type="application/ld+json" data-page>';
/** La página sin lo que agrega este programa. */
export const bare=h=>h.replace(/<link rel="alternate" hreflang="[^"]+" href="[^"]+" data-page>/g,'').replace(/<script type="application\/ld\+json" data-page>[\s\S]*?<\/script>/,'').replace(/,\s*"dateModified":\s*"[\d-]+"/g,'');
const top=d=>Array.isArray(d)?d:d['@graph']||[d];
export function stamp(html,url,date){let h=bare(html),done=false;
 h=h.replace(LD,(all,a,j,z)=>{if(done)return all;const m=j.match(new RegExp(`"@type":\\s*"(?:${TYPES})"`));if(!m)return all;const n=j.slice(0,m.index)+m[0]+`,"dateModified":"${date}"`+j.slice(m.index+m[0].length);if(!top(JSON.parse(n)).some(x=>x.dateModified))return all;done=true;return a+n+z});
 if(!done){const g=(r,d='')=>(h.match(r)||[,d])[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"').trim(),ld={'@context':'https://schema.org','@type':'WebPage',name:g(/<title>([\s\S]*?)<\/title>/),description:g(/<meta name="description" content="([^"]*)"/),url,inLanguage:g(/<html[^>]*\blang="([^"]+)"/,'en'),dateModified:date,isPartOf:{'@type':'WebSite',name:'CAD2D3D by Blackline',url:S}};h=h.replace(/<\/head>/i,x=>OWN+JSON.stringify(ld).replace(/</g,'\\u003c')+'</script>'+x)}
 if(!/<link[^>]*hreflang=/i.test(h)){const l=(h.match(/<html[^>]*\blang="([^"]+)"/)||[,'en'])[1];h=h.replace(/<link rel="canonical"[^>]*>/,c=>c+[l,'x-default'].map(x=>`<link rel="alternate" hreflang="${x}" href="${url}" data-page>`).join(''))}
 return h}
