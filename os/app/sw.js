'use strict';
// Blackline OS sin conexión: guarda el programa; los archivos de la persona están aparte, en IndexedDB.
const NAME = 'blackline-os-00c53b2421aa', FILES = ['./', 'app.js?v=00c53b2421aa', 'blos.wasm?v=00c53b2421aa', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('blackline-os-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// El editor de video se guarda al usarlo por primera vez; después también abre sin conexión.
const VIDEO = 'blackline-video', film = async r => { const c = await caches.open(VIDEO), old = await c.match(r); if (old && new URL(r.url).search.includes('v=')) return old; try { const n = await fetch(r); if (n.ok) { for (const k of await c.keys()) if (new URL(k.url).pathname === new URL(r.url).pathname) await c.delete(k); await c.put(r, n.clone()); } return n; } catch (e) { return old || (await c.match(r, { ignoreSearch: true })) || Response.error(); } };
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; if (u.pathname.includes('/video/')) return e.respondWith(film(e.request)); e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
