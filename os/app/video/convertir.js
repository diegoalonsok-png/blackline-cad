'use strict';
// Lee en el propio equipo lo que el navegador no sabe abrir (AVI, WMV, FLV, OGV, DVD, sonido AC3 o DTS…). Trabaja por tramos cortos: la película empieza enseguida.
// El conversor se baja una sola vez y queda guardado.
const BASE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.13.0/dist/umd/';
let core = null, log = '', chain = Promise.resolve(); const seen = new Set();
const start = async () => {
  if (core) return; importScripts(BASE + 'ffmpeg-core.js'); const url = BASE + 'ffmpeg-core.wasm', box = self.caches ? await caches.open('blackline-video-conversor').catch(() => null) : null; let r = box && await box.match(url);
  if (!r) { r = await fetch(url); if (!r.ok) throw new Error('red'); const total = +r.headers.get('content-length') || 0, parts = []; let got = 0; const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; postMessage({ load: got, total }); } r = new Response(new Blob(parts)); if (box) await box.put(url, r.clone()).catch(() => {}); }
  const wasm = await r.arrayBuffer(), net = self.fetch; self.fetch = (u, o) => String(u?.url || u).endsWith('.wasm') ? Promise.resolve(new Response(wasm.slice(0), { headers: { 'content-type': 'application/wasm' } })) : net(u, o);
  const c = await self.createFFmpegCore({ mainScriptUrlOrBlob: BASE + 'ffmpeg-core.js#' + btoa(JSON.stringify({ wasmURL: url })) }); self.fetch = net; c.setLogger(({ message }) => { log += message + '\n'; if (log.length > 40000) log = log.slice(-30000); }); core = c;
};
const run = (...a) => { log = ''; core.exec(...a); const r = core.ret; core.reset?.(); return r; };
const path = d => { const p = '/f' + d.file; if (!seen.has(p)) { core.FS.mkdir(p); core.FS.mount(core.FS.filesystems.WORKERFS, { files: [new File([d.blob], 'x')] }, p); seen.add(p); } return p + '/x'; };
const take = n => { const b = core.FS.readFile(n); core.FS.unlink(n); return b; };
const work = async d => {
  await start(); const src = path(d);
  if (d.what === 'info') { run('-hide_banner', '-i', src); const t = /Duration: (\d+):(\d+):([\d.]+)/.exec(log), l = log.split('\n').filter(x => /Stream #\d+:\d+/.test(x)), v = l.find(x => / Video: /.test(x) && !/attached pic/.test(x)); if (!l.length) throw new Error('formato'); const s = v && /, (\d{2,5})x(\d{2,5})/.exec(v), q = v && /SAR (\d+):(\d+)/.exec(v), f = v && /([\d.]+) fps/.exec(v); const lang = x => /Stream #\d+:\d+(?:\[[^\]]*\])?\((\w+)\)/.exec(x)?.[1] || '';
    return { dur: t ? t[1] * 3600 + t[2] * 60 + +t[3] : 0, w: s ? +s[1] : 0, h: s ? +s[2] : 0, sar: q && +q[2] ? q[1] / q[2] : 1, fps: f ? +f[1] : 25, laced: !!v && /top first|bottom first|top coded|bottom coded/.test(v), audio: l.filter(x => / Audio: /.test(x)).map(lang), subs: l.filter(x => / Subtitle: (subrip|ass|ssa|mov_text|webvtt|text)/.test(x)).map(lang) }; }
  if (d.what === 'subs') { if (run('-hide_banner', '-y', '-i', src, '-map', `0:s:${d.n}`, '-c:s', 'srt', '/s.srt')) throw new Error('formato'); return take('/s.srt'); }
  const out = '/t.mkv', v = d.video ? ['-map', '0:v:0', '-vf', `${d.laced ? 'yadif=deint=interlaced,' : ''}scale=${d.w}:${d.h},setsar=1`, '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-crf', '21', '-g', '48', '-pix_fmt', 'yuv420p'] : ['-vn'], a = d.audio ? ['-map', `0:a:${d.track || 0}?`, '-c:a', 'pcm_s16le', '-ac', '2', '-ar', '48000'] : ['-an'];
  const ret = run('-hide_banner', '-y', '-ss', String(d.at), '-t', String(d.len), '-i', src, ...v, ...a, '-sn', '-dn', out); if (ret) throw new Error('formato'); return take(out);
};
self.onmessage = ({ data: d }) => { chain = chain.then(async () => { try { const r = await work(d); postMessage({ id: d.id, ok: r }, r.buffer ? [r.buffer] : []); } catch (e) { const m = String(e?.message || e); postMessage({ id: d.id, error: /memory|Aborted|bounds|allocation/i.test(m) ? 'memoria' : /red|import|Failed to fetch|NetworkError/i.test(m) ? 'red' : 'formato' }); } }); };
