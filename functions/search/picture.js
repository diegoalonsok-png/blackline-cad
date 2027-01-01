// Trae una foto de una fuente conocida para que el navegador de quien busca no se conecte con ella.
const OK=h=>/^(?:(?:upload|thumb)\.wikimedia\.org|covers\.openlibrary\.org|coverartarchive\.org|archive\.org|[\w-]+(?:\.[\w-]+)*\.archive\.org)$/.test(h);
const no=s=>new Response(null,{status:s,headers:{"Cache-Control":"no-store"}});
export async function onRequestGet({request}){
 if((request.headers.get("Sec-Fetch-Site")||"same-origin")!=="same-origin")return no(403);
 let u;try{u=new URL(new URL(request.url).searchParams.get("u"))}catch{return no(400)}
 try{for(let i=0;i<5;i++){
  if(u.protocol==="http:")u.protocol="https:";if(u.protocol!=="https:"||u.port||u.username||!(OK(u.hostname)||u.hostname==="commons.wikimedia.org"&&u.pathname.startsWith("/wiki/Special:FilePath/")))return no(400);
  const r=await fetch(u,{redirect:"manual",signal:AbortSignal.timeout(8000),headers:{Accept:"image/avif,image/webp,image/*","User-Agent":"BlacklineSearch/2.0 (https://blackline-cad.org/search/)"}});
  if(r.status>=300&&r.status<400&&r.headers.get("Location")){u=new URL(r.headers.get("Location"),u);continue}
  const type=r.headers.get("Content-Type")||"";if(!r.ok||!/^image\/(?:jpeg|png|webp|gif|avif)\b/.test(type)||Number(r.headers.get("Content-Length"))>8e6)return no(r.ok?415:502);
  return new Response(r.body,{headers:{"Content-Type":type,"Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"}});
 }}catch{}return no(502);
}
