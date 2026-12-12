// Only public application shell; never query data, API responses, or external pages.
const CACHE="blackline-search-shell-v1";
const SHELL=["/search/","/search/search.css?v=search-pwa-1","/search/search.js?v=search-pwa-1","/search/manifest.webmanifest","/assets/icons/icon-192.png","/assets/icons/icon-512.png","/assets/icons/icon-maskable-512.png"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("blackline-search-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||req.headers.has("authorization")||req.headers.has("range")||req.cache==="no-store")return;
 const nav=req.mode==="navigate"&&(url.pathname==="/search/"||url.pathname==="/search/index.html")&&[...url.searchParams.keys()].every(key=>/^utm_/.test(key));
 const key=nav?"/search/":url.pathname+url.search;
 if(!SHELL.includes(key))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);
 try{const response=await fetch(nav?"/search/":req,{cache:"no-cache",credentials:"omit",referrerPolicy:"no-referrer"});if(response.ok&&response.type==="basic"&&!/\b(private|no-store)\b/i.test(response.headers.get("Cache-Control")||""))await cache.put(key,response.clone());return response;}
 catch{const cached=await cache.match(key);return cached||Response.error();}
 })());
});
