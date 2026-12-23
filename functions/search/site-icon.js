// Ícono de un sitio que la persona agrega a sus accesos. Se pide una sola vez, al agregarlo; después vive en su navegador.
const no=s=>new Response(null,{status:s,headers:{"Cache-Control":"no-store"}});
const ok=u=>u.protocol==="https:"&&!u.port&&!u.username&&/^(?=.{4,190}$)(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]{1,}$/.test(u.hostname)&&!/\.(?:local|internal|localhost|home|lan|test|arpa)$/.test(u.hostname);
const UA={"User-Agent":"Mozilla/5.0 (compatible; BlacklineSearch/2.0; +https://blackline-cad.org/search/)"};
async function get(u,accept,signal){for(let i=0;i<5;i++){if(!ok(u))return null;const r=await fetch(u,{redirect:"manual",signal,headers:{...UA,Accept:accept}});if(r.status>=300&&r.status<400&&r.headers.get("Location")){u=new URL(r.headers.get("Location"),u);continue}return r.ok?{r,u}:null}return null}
async function head(r,max){const d=r.body.getReader(),t=new TextDecoder();let n=0,s="";for(;;){const {done,value}=await d.read();if(done)break;s+=t.decode(value,{stream:true});if((n+=value.length)>max||/<\/head>/i.test(s)){await d.cancel();break}}return s}
export function icons(html,base){
 const out=[];for(const [tag] of html.matchAll(/<link\b[^>]*>/gi)){const a=k=>new RegExp("\\b"+k+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))","i").exec(tag)?.slice(1).find(x=>x!=null)||"",rel=a("rel").toLowerCase();if(!/\bicon\b|apple-touch-icon/.test(rel)||/mask/.test(rel))continue;
  const href=a("href").replace(/&amp;/g,"&");if(!href||/^data:/i.test(href)||/svg/i.test(a("type"))||/\.svg(?:$|\?)/i.test(href))continue;let u;try{u=new URL(href,base)}catch{continue}
  const size=parseInt(a("sizes"))||(/apple/.test(rel)?180:32);out.push([size>256?100:size+(/apple/.test(rel)?20:0),u])}
 return out.sort((a,b)=>b[0]-a[0]).map(x=>x[1]);
}
export async function onRequestPost({request}){
 if(request.headers.get("Origin")!==new URL(request.url).origin||request.headers.get("Sec-Fetch-Site")!=="same-origin")return no(403);
 let u;try{const b=JSON.parse((await request.text()).slice(0,500));u=new URL("https://"+String(b.host).toLowerCase()+"/")}catch{return no(400)}if(!ok(u))return no(400);
 const signal=AbortSignal.timeout(7000);let list=[];
 try{const p=await get(u,"text/html",signal);if(p){u=p.u;list=icons(await head(p.r,300000),p.u)}}catch{}
 for(const x of [...list.slice(0,3),new URL("/apple-touch-icon.png",u),new URL("/favicon.ico",u)])try{
  const g=await get(x,"image/png,image/*",signal),type=g?.r.headers.get("Content-Type")||"";if(!g||!/^image\/(?!svg)/.test(type))continue;const b=await g.r.arrayBuffer();if(b.byteLength<70||b.byteLength>600000)continue;
  return new Response(b,{headers:{"Content-Type":type,"Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff"}});
 }catch{}
 return no(404);
}
