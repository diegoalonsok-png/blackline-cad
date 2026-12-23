'use strict';
// Blackline OS sin conexión: guarda el programa; los archivos de la persona están aparte, en IndexedDB.
const NAME = 'blackline-os-a8cd777f6e68', FILES = ['./', 'app.js?v=a8cd777f6e68', 'blos.wasm?v=a8cd777f6e68', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('blackline-os-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
