'use strict';
// Página de Blackline OS: carga el sistema en WebAssembly, guarda los archivos en IndexedDB y le pasa teclado, ratón y dedos.
(async () => {
  const $ = id => document.getElementById(id), canvas = $('c'), box = $('s'), keys = $('k'), file = $('f'), shot = $('p'), notice = $('e');
  const enc = new TextEncoder(), dec = new TextDecoder(), ctx = canvas.getContext('2d', { alpha: false });
  let x, db = null, w = 0, h = 0, k = 1, queued = false;
  const es = (() => { const q = new URLSearchParams(location.search).get('lang'); if (q) return q === 'es'; try { return localStorage.getItem('blackline-os-lang') === 'es'; } catch (e) { return false; } })(), t = (a, b) => es ? a : b; document.documentElement.lang = es ? 'es' : 'en'; // inglés, salvo que la persona haya elegido español
  const words = document.createElement('p'), bar = document.createElement('i'); { const mark = notice.querySelector('svg'), track = document.createElement('b'); track.append(bar); notice.textContent = ''; if (mark) notice.append(mark); notice.append(track, words); }
  const say = m => { words.textContent = m; };
  const fail = why => { notice.hidden = false; notice.textContent = ''; const p = document.createElement('p'), b = document.createElement('button'), a = document.createElement('a'); p.textContent = why; b.textContent = t('Reintentar', 'Try again'); b.onclick = () => location.reload(); a.href = 'https://blackline-cad.org/os/' + (es ? 'es/' : ''); a.textContent = t('Ver Blackline OS y sus descargas', 'See Blackline OS and its downloads'); const d = document.createElement('div'); d.append(p, b, a); notice.append(d); };
  say(t('Iniciando Blackline OS…', 'Starting Blackline OS…'));
  if (typeof WebAssembly !== 'object') return fail(t('Este navegador es demasiado antiguo: no admite WebAssembly. Actualizalo o usá otro.', 'This browser is too old: it does not support WebAssembly. Update it or use another one.'));
  const store = mode => db.transaction('files', mode).objectStore('files');
  const bytes = (p, n) => new Uint8Array(x.memory.buffer, p, n).slice();
  const give = b => { const p = x.blos_alloc(b.length); new Uint8Array(x.memory.buffer, p, b.length).set(b); return [p, b.length]; };
  const env = {
    js_now: () => Date.now(),
    js_store: (p, n, b, m) => { const k = dec.decode(bytes(p, n)), v = bytes(b, m); if (db) store('readwrite').put(v, k); if (k === '/data/config.json') try { localStorage.setItem('blackline-os-lang', JSON.parse(dec.decode(v)).lang); } catch (e) {} mirror(k, v); },
    js_remove: (p, n) => { if (db) store('readwrite').delete(dec.decode(bytes(p, n))); },
    js_download: (p, n, b, m) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes(b, m)], { type: 'application/octet-stream' })); a.download = dec.decode(bytes(p, n)); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); },
    js_buy: en => { location.assign((location.protocol === 'https:' ? '' : 'https://blackline-cad.org') + '/os/?lang=' + (en ? 'en' : 'es') + '#pro'); },
    js_folder: () => { link(); },
    js_photo: () => { shot.value = ''; shot.click(); },
    js_launch: (k, en) => { if (k > 9) { if (window.BlacklineEquipo) window.BlacklineEquipo(k); else if (k === 11) location.reload(); } else if (k === 2) away('https://blackline-cad.org/?mode=workspace'); else cinema(en, k === 1 ? 'musica' : ''); },
    js_visit: (p, n, en) => { const u = dec.decode(bytes(p, n)); if (u.startsWith('blackline:')) seek(u.slice(10), en); else if (u.startsWith('https://')) away(u); },
    js_import: () => { file.value = ''; file.click(); }
  };
  // Blackline Video se abre encima del escritorio; al volver, el escritorio sigue como estaba.
  const away = u => { const w = open(u, '_blank', 'noopener'); void w; };
  // Blackline Search dentro del escritorio, con una barra para volver.
  const seek = (q, en) => { const site = 'https://blackline-cad.org/search/'; if ($('wasm') || location.protocol === 'file:') return away(site); if (film) return; film = document.createElement('div'); film.style.cssText = 'position:fixed;inset:0;z-index:5;background:#08090a;display:grid;grid-template-rows:auto 1fr'; const b = document.createElement('button'), i = document.createElement('iframe'); b.textContent = en ? '← Desktop' : '← Escritorio'; b.style.cssText = 'justify-self:start;margin:6px 10px;padding:7px 12px;background:none;border:1px solid #34383d;border-radius:7px;color:#f7f6f2;font:14px Roboto,system-ui,sans-serif;cursor:pointer'; b.onclick = () => { film.remove(); film = null; keys.focus({ preventScroll: true }); }; i.style.cssText = 'width:100%;height:100%;border:0'; i.title = 'Blackline Search'; i.src = '/search/'; i.onload = () => { i.onload = null; if (!q) return; try { const d = i.contentDocument, f = d.getElementById('q'); f.value = q; f.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(() => d.getElementById('form').requestSubmit(), 250); } catch (e) {} }; film.append(b, i); document.body.append(film); };
  let film = null; const cinema = (en, ver) => { const q = '?lang=' + (en ? 'en' : 'es') + (ver ? '&ver=' + ver : ''); if ($('wasm') || location.protocol === 'file:') { open('https://blackline-cad.org/os/app/video/' + q, '_blank', 'noopener'); return; } if (film) return; film = document.createElement('iframe'); film.title = 'Blackline Video'; film.allow = 'fullscreen; autoplay'; film.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:5;background:#08090a'; film.src = 'video/' + q; document.body.append(film); film.onload = () => film?.contentWindow.focus(); };
  addEventListener('message', e => { if (film && e.source === film.contentWindow && e.data === 'blackline-video-cerrar') { film.remove(); film = null; keys.focus({ preventScroll: true }); draw(); } });
  // Copia automática en una carpeta del equipo (en los navegadores que lo permiten). Sólo escribe: nunca borra ni lee de ahí.
  let folder = null, chain = Promise.resolve(); const inFrame = (() => { try { return self !== top; } catch (e) { return true; } })(), canLink = 'showDirectoryPicker' in window && !inFrame;
  const memo = (mode, f) => new Promise((ok, no) => { const r = indexedDB.open('blackline-os-carpeta', 1); r.onupgradeneeded = () => r.result.createObjectStore('x'); r.onerror = () => no(r.error); r.onsuccess = () => { const d = r.result, q = f(d.transaction('x', mode).objectStore('x')); q.onsuccess = () => { ok(q.result); d.close(); }; q.onerror = () => { no(q.error); d.close(); }; }; });
  const state = (n, name) => { x.blos_folder(n, ...give(enc.encode(name || ''))); draw(); };
  const tell = m => { x.blos_say(...give(enc.encode(m))); draw(); };
  const mine = k => /^\/data\/(notas\/|modulos-datos\/|licencia\.txt$)/.test(k);
  const mirror = (k, v) => { if (!folder || !folder.on || !mine(k)) return; const h = folder.h; chain = chain.then(async () => { if (!folder || !folder.on || folder.h !== h) return; const parts = k.slice(6).split('/'), name = parts.pop(); let d = h; for (const p of parts) d = await d.getDirectoryHandle(p, { create: true }); const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(v); await w.close(); }).catch(() => { if (folder && folder.on) { folder.on = false; state(3, h.name); tell(t('No se pudo escribir en la carpeta. Tus archivos siguen acá.', 'Could not write to the folder. Your files are still here.')); } }); };
  const all = () => new Promise(ok => { if (!db) return ok(); const r = store('readonly').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); mirror(c.key, c.value); c.continue(); }; r.onerror = ok; });
  const link = async () => {
    if (folder && folder.on) { folder = null; await memo('readwrite', s => s.delete('h')).catch(() => {}); return state(1); }
    try { if (folder) { if (await folder.h.requestPermission({ mode: 'readwrite' }) !== 'granted') return; } else folder = { h: await showDirectoryPicker({ mode: 'readwrite', id: 'blackline-os' }) }; } catch (e) { if (e.name !== 'AbortError') tell(t('El navegador no permitió usar esa carpeta', 'The browser did not allow that folder')); return; }
    folder.on = true; await memo('readwrite', s => s.put(folder.h, 'h')).catch(() => {}); await all(); await chain; if (folder && folder.on) { state(2, folder.h.name); tell(t('Todo quedó copiado en la carpeta', 'Everything was copied to the folder')); } };
  try { db = await new Promise((ok, no) => { const r = indexedDB.open('blackline-os', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch (e) { db = null; }
  try {
    const inline = $('wasm'); let m;
    if (inline) m = await WebAssembly.instantiate(Uint8Array.from(atob(inline.textContent.trim()), c => c.charCodeAt(0)), { env });
    else { const r = await fetch('blos.wasm?v=1660e20a0573'); if (!r.ok) throw new Error(r.status);
      const parts = []; let n = 0; if (r.body) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; bar.style.width = Math.min(96, n / 1.9e4) + '%'; say(`${t('Cargando el sistema', 'Loading the system')}: ${(n / 1e6).toFixed(1)} MB`); } } else parts.push(await r.arrayBuffer());
      m = await WebAssembly.instantiate(await new Blob(parts).arrayBuffer(), { env }); }
    x = m.instance.exports;
  } catch (e) { return fail(t('No se pudo cargar el sistema. Revisá la conexión: sólo hace falta la primera vez. Tus archivos no se tocaron.', 'The system could not be loaded. Check the connection: it is only needed the first time. Your files were not touched.')); }
  bar.style.width = '100%'; say(t('Abriendo tus archivos…', 'Opening your files…'));
  if (db) await new Promise(ok => { const r = store('readonly').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); x.blos_file(...give(enc.encode(c.key)), ...give(new Uint8Array(c.value))); c.continue(); }; r.onerror = ok; });
  const size = () => { const r = box.getBoundingClientRect(); k = Math.min(devicePixelRatio || 1, Math.sqrt(8e6 / Math.max(1, r.width * r.height))); return [Math.max(240, Math.round(r.width * k)), Math.max(240, Math.round(r.height * k))]; };
  const paint = () => { queued = false; x.blos_host(window.BlacklineEquipo ? 1 : 0); const p = x.blos_draw(); if (p) ctx.putImageData(new ImageData(new Uint8ClampedArray(x.memory.buffer, p, w * h * 4), w, h), 0, 0); const cerrado = !!x.blos_locked(); if (cerrado !== paint.cerrado) { paint.cerrado = cerrado; dispatchEvent(new CustomEvent('blackline-bloqueo', { detail: cerrado })); } };
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  const fine = matchMedia('(pointer: fine)').matches, touch = !fine || matchMedia('(any-pointer: coarse)').matches && !matchMedia('(hover: hover)').matches;
  const ua = navigator.userAgent, device = [/iPhone|iPad|Android|Mac OS X|Windows|CrOS|Linux/.exec(ua)?.[0].replace(' OS X', ''), `${navigator.hardwareConcurrency || 1} CPU`].filter(Boolean).join(' · ');
  [w, h] = size(); canvas.width = w; canvas.height = h;
  x.blos_start(w, h, touch ? 1 : 0, es ? 0 : 1, -new Date().getTimezoneOffset(), ...give(enc.encode(device)));
  if (canLink) { state(1); memo('readonly', s => s.get('h')).then(async h => { if (!h) return; folder = { h, on: await h.queryPermission({ mode: 'readwrite' }) === 'granted' }; state(folder.on ? 2 : 3, h.name); if (folder.on) all(); }).catch(() => {}); }
  const room = () => navigator.storage?.estimate?.().then(e => { x.blos_quota(e.usage || 0, e.quota || 0); }).catch(() => {}); room(); setInterval(room, 60000);
  notice.classList.add('go'); setTimeout(() => { notice.hidden = true; notice.classList.remove('go'); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320); draw(); setInterval(draw, 20000); setInterval(() => { if (x.blos_ticking() && !document.hidden) draw(); }, 1000); navigator.getBattery?.().then(b => { const s = () => { x.blos_battery(Math.round(b.level * 100), b.charging ? 1 : 0); draw(); }; b.addEventListener('levelchange', s); b.addEventListener('chargingchange', s); s(); }).catch(() => {});
  new ResizeObserver(() => { const [a, b] = size(); if (a === w && b === h) return; w = a; h = b; canvas.width = w; canvas.height = h; x.blos_resize(w, h); paint(); }).observe(box);
  const at = e => { const r = canvas.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * w / r.width), Math.round((e.clientY - r.top) * h / r.height)]; };
  const point = kind => e => { if (kind && e.button) return; e.preventDefault(); if (kind === 1) canvas.setPointerCapture?.(e.pointerId); if (x.blos_pointer(kind, ...at(e), e.pointerType === 'mouse' ? 0 : 1)) draw(); if (kind === 2 && e.pointerType === 'mouse') keys.focus({ preventScroll: true }); };
  canvas.addEventListener('pointerdown', point(1)); canvas.addEventListener('pointermove', point(0)); canvas.addEventListener('pointerup', point(2)); canvas.addEventListener('pointerleave', () => { if (x.blos_pointer(0, -9999, -9999, 0)) draw(); }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (x.blos_pointer(3, 0, e.deltaY > 0 ? -1 : 1, 0)) draw(); }, { passive: false });
  // El texto entra por un campo oculto para que funcionen las teclas muertas, los acentos y pegar.
  const flush = () => { for (const c of keys.value.replace(/\r/g, '')) x.blos_key(c === '\n' ? -1 : c.codePointAt(0)); keys.value = ''; draw(); };
  keys.addEventListener('input', e => { if (!e.isComposing) flush(); }); keys.addEventListener('compositionend', flush);
  const control = { Enter: -1, Backspace: -2, Escape: -3, Tab: -4, ArrowUp: -5, ArrowDown: -6, ArrowLeft: -7, ArrowRight: -8 };
  addEventListener('keydown', e => { if (e.ctrlKey && e.altKey && !e.isComposing && (e.code === 'KeyL' || e.key === 'Escape')) { e.preventDefault(); x.blos_key(e.code === 'KeyL' ? -9 : -10); return draw(); } if (e.isComposing || e.ctrlKey || e.metaKey) return; if (control[e.key]) { e.preventDefault(); x.blos_key(control[e.key]); draw(); } else if (document.activeElement !== keys) keys.focus({ preventScroll: true }); });
  if (fine) keys.focus({ preventScroll: true });
  file.addEventListener('change', async () => { for (const f of file.files) x.blos_import(...give(enc.encode(f.name)), ...give(new Uint8Array(await f.arrayBuffer()))); draw(); });
  // Imagen de fondo: el navegador abre cualquier formato que conozca (también el de iPhone), y se guarda como JPG de tamaño razonable.
  shot.addEventListener('change', async () => { const f = shot.files[0]; if (!f) return; const u = URL.createObjectURL(f); try { const i = new Image(); i.src = u; await i.decode(); const q = Math.min(1, 2560 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * q)); c.height = Math.max(1, Math.round(i.naturalHeight * q)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)); x.blos_import(...give(enc.encode('fondo.img')), ...give(new Uint8Array(await b.arrayBuffer()))); draw(); } catch (e) { tell(t('Este navegador no puede abrir esa imagen', 'This browser cannot open that image')); } finally { URL.revokeObjectURL(u); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !$('wasm')) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
