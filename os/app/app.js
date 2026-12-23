'use strict';
// Página de Blackline OS: carga el sistema en WebAssembly, guarda los archivos en IndexedDB y le pasa teclado, ratón y dedos.
(async () => {
  const $ = id => document.getElementById(id), canvas = $('c'), box = $('s'), keys = $('k'), file = $('f'), notice = $('e');
  const enc = new TextEncoder(), dec = new TextDecoder(), ctx = canvas.getContext('2d', { alpha: false });
  let x, db = null, w = 0, h = 0, k = 1, queued = false;
  const es = /^es/i.test(navigator.language), t = (a, b) => es ? a : b; if (!es) document.documentElement.lang = 'en';
  const say = m => { notice.textContent = m; };
  const fail = why => { notice.hidden = false; say(''); const p = document.createElement('p'), b = document.createElement('button'), a = document.createElement('a'); p.textContent = why; b.textContent = t('Reintentar', 'Try again'); b.onclick = () => location.reload(); a.href = 'https://blackline-cad.org/os/' + (es ? '' : 'en/'); a.textContent = t('Ver Blackline OS y sus descargas', 'See Blackline OS and its downloads'); const d = document.createElement('div'); d.append(p, b, a); notice.append(d); };
  say(t('Iniciando Blackline OS…', 'Starting Blackline OS…'));
  if (typeof WebAssembly !== 'object') return fail(t('Este navegador es demasiado antiguo: no admite WebAssembly. Actualizalo o usá otro.', 'This browser is too old: it does not support WebAssembly. Update it or use another one.'));
  const store = mode => db.transaction('files', mode).objectStore('files');
  const bytes = (p, n) => new Uint8Array(x.memory.buffer, p, n).slice();
  const give = b => { const p = x.blos_alloc(b.length); new Uint8Array(x.memory.buffer, p, b.length).set(b); return [p, b.length]; };
  const env = {
    js_now: () => Date.now(),
    js_store: (p, n, b, m) => { if (db) store('readwrite').put(bytes(b, m), dec.decode(bytes(p, n))); },
    js_remove: (p, n) => { if (db) store('readwrite').delete(dec.decode(bytes(p, n))); },
    js_download: (p, n, b, m) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes(b, m)], { type: 'application/octet-stream' })); a.download = dec.decode(bytes(p, n)); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); },
    js_buy: en => { location.assign((location.protocol === 'https:' ? '' : 'https://blackline-cad.org') + '/os/?lang=' + (en ? 'en' : 'es') + '#pro'); },
    js_import: () => { file.value = ''; file.click(); }
  };
  try { db = await new Promise((ok, no) => { const r = indexedDB.open('blackline-os', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch (e) { db = null; }
  try {
    const inline = $('wasm'); let m;
    if (inline) m = await WebAssembly.instantiate(Uint8Array.from(atob(inline.textContent.trim()), c => c.charCodeAt(0)), { env });
    else { const r = await fetch('blos.wasm'); if (!r.ok) throw new Error(r.status);
      const parts = []; let n = 0; if (r.body) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say(`${t('Cargando el sistema', 'Loading the system')}: ${(n / 1e6).toFixed(1)} MB`); } } else parts.push(await r.arrayBuffer());
      m = await WebAssembly.instantiate(await new Blob(parts).arrayBuffer(), { env }); }
    x = m.instance.exports;
  } catch (e) { return fail(t('No se pudo cargar el sistema. Revisá la conexión: sólo hace falta la primera vez. Tus archivos no se tocaron.', 'The system could not be loaded. Check the connection: it is only needed the first time. Your files were not touched.')); }
  say(t('Abriendo tus archivos…', 'Opening your files…'));
  if (db) await new Promise(ok => { const r = store('readonly').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); x.blos_file(...give(enc.encode(c.key)), ...give(new Uint8Array(c.value))); c.continue(); }; r.onerror = ok; });
  const size = () => { const r = box.getBoundingClientRect(); k = Math.min(devicePixelRatio || 1, Math.sqrt(8e6 / Math.max(1, r.width * r.height))); return [Math.max(240, Math.round(r.width * k)), Math.max(240, Math.round(r.height * k))]; };
  const paint = () => { queued = false; const p = x.blos_draw(); if (p) ctx.putImageData(new ImageData(new Uint8ClampedArray(x.memory.buffer, p, w * h * 4), w, h), 0, 0); };
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  const fine = matchMedia('(pointer: fine)').matches, touch = !fine || matchMedia('(any-pointer: coarse)').matches && !matchMedia('(hover: hover)').matches;
  const ua = navigator.userAgent, device = [/iPhone|iPad|Android|Mac OS X|Windows|CrOS|Linux/.exec(ua)?.[0].replace(' OS X', ''), `${navigator.hardwareConcurrency || 1} CPU`].filter(Boolean).join(' · ');
  [w, h] = size(); canvas.width = w; canvas.height = h;
  x.blos_start(w, h, touch ? 1 : 0, /^es/i.test(navigator.language) ? 0 : 1, -new Date().getTimezoneOffset(), ...give(enc.encode(device)));
  notice.hidden = true; draw(); setInterval(draw, 20000);
  new ResizeObserver(() => { const [a, b] = size(); if (a === w && b === h) return; w = a; h = b; canvas.width = w; canvas.height = h; x.blos_resize(w, h); paint(); }).observe(box);
  const at = e => { const r = canvas.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * w / r.width), Math.round((e.clientY - r.top) * h / r.height)]; };
  const point = kind => e => { if (kind && e.button) return; e.preventDefault(); if (kind === 1) canvas.setPointerCapture?.(e.pointerId); if (x.blos_pointer(kind, ...at(e), e.pointerType === 'mouse' ? 0 : 1)) draw(); if (kind === 2 && e.pointerType === 'mouse') keys.focus({ preventScroll: true }); };
  canvas.addEventListener('pointerdown', point(1)); canvas.addEventListener('pointermove', point(0)); canvas.addEventListener('pointerup', point(2)); canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (x.blos_pointer(3, 0, e.deltaY > 0 ? -1 : 1, 0)) draw(); }, { passive: false });
  // El texto entra por un campo oculto para que funcionen las teclas muertas, los acentos y pegar.
  const flush = () => { for (const c of keys.value.replace(/\r/g, '')) x.blos_key(c === '\n' ? -1 : c.codePointAt(0)); keys.value = ''; draw(); };
  keys.addEventListener('input', e => { if (!e.isComposing) flush(); }); keys.addEventListener('compositionend', flush);
  const control = { Enter: -1, Backspace: -2, Escape: -3, Tab: -4, ArrowUp: -5, ArrowDown: -6, ArrowLeft: -7, ArrowRight: -8 };
  addEventListener('keydown', e => { if (e.isComposing || e.ctrlKey || e.metaKey) return; if (control[e.key]) { e.preventDefault(); x.blos_key(control[e.key]); draw(); } else if (document.activeElement !== keys) keys.focus({ preventScroll: true }); });
  if (fine) keys.focus({ preventScroll: true });
  file.addEventListener('change', async () => { for (const f of file.files) x.blos_import(...give(enc.encode(f.name)), ...give(new Uint8Array(await f.arrayBuffer()))); draw(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !$('wasm')) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
