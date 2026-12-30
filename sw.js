/* Blackline CAD · service worker: permite instalar la app y abrirla sin conexión.
 * Estrategia «red primero»: siempre se usa la versión publicada más nueva; la copia guardada
 * solo se usa si no hay conexión. Nunca guarda llamadas a la API, pagos ni analítica. */
const CACHE='blackline-cad-v31';
const SCOPE=new URL(self.registration.scope).pathname;
const CORE=['./','./index.html','./manifest.webmanifest','./assets/icons/icon-192.png','./assets/icons/icon-512.png'];
self.addEventListener('install',ev=>{ev.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',ev=>{ev.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('blackline-cad-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',ev=>{
 const req=ev.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('range')||req.headers.has('authorization')||req.cache==='no-store')return;   // API, Stripe, Google: siempre por red
 // Los juegos se abren también sin conexión: la última copia vista queda guardada (la partida en línea, no).
 if(/^\/games\/(?!room)/.test(url.pathname)||url.pathname==='/assets/three-cad3d-r160.module.js'&&/\/games\//.test(req.referrer)){const key=url.pathname+url.search.replace(/^\?(?:game|lang)=.*$/,'');ev.respondWith(fetch(req).then(res=>{if(res.ok&&res.type==='basic'){const copy=res.clone();ev.waitUntil(caches.open('blackline-games').then(c=>c.put(key,copy)).catch(()=>{}))}return res}).catch(async e=>{const c=await caches.open('blackline-games'),r=await c.match(key)||await c.match(url.pathname,{ignoreSearch:true});if(r)return r;throw e}));return}
 // Mind instalada en el equipo: su página abre también sin conexión, con la copia que guardó al instalarse.
 if(/^\/(?:mind|lib)\//.test(url.pathname)&&!/\/motor\/Qwen/.test(url.pathname)){ev.respondWith(caches.has('blackline-mind-local').then(own=>!own?fetch(req):fetch(req).then(res=>{if(res.ok&&res.type==='basic'){const copy=res.clone();ev.waitUntil(caches.open('blackline-mind-local').then(c=>c.put(url.pathname+url.search.replace(/[?&]lang=\w+/,''),copy)).catch(()=>{}))}return res}).catch(async e=>{const c=await caches.open('blackline-mind-local'),r=await c.match(url.pathname+url.search)||await c.match(url.pathname,{ignoreSearch:true});if(r)return r;throw e})));return}
 // User-uploaded assets and account/API endpoints must never use shared app cache,
 // including images or other resources with a normally cacheable extension.
 if(/\/assets\/user-cad\/v1(?:\/|$)/i.test(url.pathname)||/\/(?:api|auth|billing)(?:\/|$)/i.test(url.pathname))return;
 // Architecture library is fetched on demand; do not persist its files in the app cache.
 if(/\/assets\/3d-object-library\/v1\/(?!catalog\.json$)[^/]+\.json$/i.test(url.pathname)){ev.respondWith(fetch(req,{cache:'no-store'}));return;}
 if(/\/assets\/(?:arq-catalogue\/v1|architecture-references)\//i.test(url.pathname))return;
 // Library geometry must never enter the service-worker cache. Metadata and thumbnails are separate.
 if(/\/assets\/block-library\/v1\/(?!catalog\.json$)/i.test(url.pathname)||/\/assets\/(?:architecture-demand-v1|blackline-dk-demand-v1)\/(?!catalog\.json$)[^/]+\.json$/i.test(url.pathname)||/\/assets\/cad2d-olimpiadas3-\d+\.js$/i.test(url.pathname)){
  ev.respondWith(fetch(req,{cache:'no-store'}));return;
 }
 if(/\.(dxf|dwg)$/i.test(url.pathname)&&url.pathname.includes('/examples/'))return;
 // The converter must never run with a stale or mixed JS/WASM runtime.
 if(/\/(?:cad3d-lab\.js|cad3d-solid-ops\.js|cad3d-mesh-tools\.js|cad3d-croquis-studio\.js|cad3d-entourage\.js|cad-dwg-(?:batch|local-worker)\.js|cad-calcopy-(?:worker|assist)\.js|cad-pdf-import\.js|cad-calco-vision\.mjs|cad2d-arq-generators\.js|architecture\/(?:solver-worker\.js|blackline-engine\.js|solver\.py)|cad-(?:arq-pro|aberturas|block-browser|local-vector-packs|dxf-parser)\.js|dwg-wasm\/pkg\/[^/]+)$/.test(url.pathname)){
  ev.respondWith(fetch(req,{cache:'reload'}));return;
 }
 const relative=url.pathname.startsWith(SCOPE)?url.pathname.slice(SCOPE.length):null;
 if(relative===null)return;
 const appEntry=req.mode==='navigate'&&(relative===''||relative==='index.html');
 // Only cache public static resources and the app shell, never arbitrary same-origin endpoints.
 const uiAsset=/\/(?:blackline-modern|workspace-upgrade|cad-quickbar)\.(?:css|js)$/.test(url.pathname)||url.pathname==='/assets/ambientes/franja.js'||url.pathname==='/cad-ambientes.js';
 const staticAsset=/\.(?:js|css|png|jpe?g|webp|svg|ico|woff2?|webmanifest)$/i.test(relative);
 if(!appEntry&&!staticAsset)return;
 ev.respondWith(fetch(req,(appEntry||uiAsset)?{cache:'reload'}:undefined).then(res=>{
  if(res&&res.ok&&res.status===200&&res.type==='basic'&&!/\b(?:no-store|private)\b/i.test(res.headers.get('Cache-Control')||'')){const copy=res.clone();ev.waitUntil(caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{}))}
  return res;
 }).catch(()=>caches.open(CACHE).then(async c=>(await c.match(req))||(appEntry?await c.match(new URL('index.html',self.registration.scope).href):null)||Response.error())));
});
