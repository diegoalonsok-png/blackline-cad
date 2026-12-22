import {readDesign} from './pavilion.mjs?v=2';

// Each film starts only while visible. An explicit pause survives scrolling.
const es = () => document.documentElement.lang === 'es';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const studio = document.querySelector('#studio');
const menu = document.querySelector('.page-menu');
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) menu.open = false;
});

function filmControls(frame) {
  const video = frame.querySelector('video');
  const bar = frame.querySelector('.transport');
  const toggle = bar.querySelector('.toggle');
  const expand = bar.querySelector('.expand');
  const chapters = [...bar.querySelectorAll('[data-start]')];
  const starts = chapters.map(button => Number(button.dataset.start));
  let visible = false, manual = null, requested = false, failed = false;

  function label() {
    frame.classList.toggle('playing', !video.paused);
    const play = es() ? 'Reproducir' : 'Play';
    const pause = es() ? 'Pausar' : 'Pause';
    const title = frame.querySelector('figcaption').textContent;
    toggle.setAttribute('aria-label', (video.paused ? play : pause) + ' · ' + title);
    expand.setAttribute('aria-label', es() ? 'Pantalla completa' : 'Full screen');
    video.setAttribute('aria-label', title);
  }
  function progress() {
    const t = video.currentTime;
    chapters.forEach((button, i) => {
      const end = starts[i + 1] || video.duration;
      const ratio = end ? Math.max(0, Math.min(1, (t - starts[i]) / (end - starts[i]))) : 0;
      button.style.setProperty('--progress', ratio);
      button.setAttribute('aria-current', String(t >= starts[i] && (!end || t < end)));
    });
  }
  function sync() {
    const auto = !motion.matches && !navigator.connection?.saveData;
    const inView = visible || document.fullscreenElement === video || video.webkitDisplayingFullscreen;
    const want = !failed && inView && !studio.open && !document.hidden && (manual ?? auto);
    if (!want) {
      requested = false;
      video.pause();
    } else if (!requested) {
      requested = true;
      video.play().catch(error => {
        if (error.name !== 'AbortError') {
          requested = false;
          label();
        }
      });
    }
  }
  function togglePlayback() {
    manual = video.paused;
    requested = false;
    visible = true;
    sync();
  }
  function fallback() {
    failed = true;
    video.controls = false;
    bar.hidden = true;
    frame.querySelector('.fallback').hidden = false;
  }
  if (!video.canPlayType('video/mp4') || video.error) return fallback();
  video.muted = true;
  video.controls = false;
  bar.hidden = false;
  toggle.addEventListener('click', togglePlayback);
  video.addEventListener('click', () => { if (!video.controls) togglePlayback(); });
  let pendingStart = null;
  function seek() {
    if (pendingStart !== null && video.readyState >= 1) {
      video.currentTime = pendingStart;
      pendingStart = null;
    }
  }
  video.addEventListener('loadedmetadata',seek);
  chapters.forEach((button,i) => button.addEventListener('click', () => {
    pendingStart = starts[i];
    seek();
    manual = true;
    visible = true;
    requested = false;
    sync();
  }));
  if (!video.requestFullscreen && !video.webkitEnterFullscreen) expand.hidden = true;
  expand.addEventListener('click', async () => {
    try {
      video.controls = true;
      if (video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      video.controls = false;
      frame.querySelector('.fallback').hidden = false;
    }
  });
  const fullscreen = () => {
    video.controls = document.fullscreenElement === video || !!video.webkitDisplayingFullscreen;
  };
  document.addEventListener('fullscreenchange', fullscreen);
  video.addEventListener('webkitendfullscreen', fullscreen);
  video.addEventListener('error', fallback);
  video.addEventListener('play', () => {
    if (video.controls) manual = true;
    label();
  });
  video.addEventListener('pause', () => {
    if (video.controls && !document.hidden) manual = false;
    requested = false;
    label();
  });
  video.addEventListener('timeupdate', progress);
  document.addEventListener('portal-language', label);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('portal-studio', sync);
  motion.addEventListener?.('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      sync();
    }, {threshold: [0, .25]}).observe(frame);
  }
  label();
  progress();
}

document.querySelectorAll('.film').forEach(filmControls);

let setup;
const syncFilms = () => document.dispatchEvent(new Event('portal-studio'));
async function openStudy(design) {
  if (!studio.open) studio.showModal();
  syncFilms();
  const status = studio.querySelector('#loadStatus');
  status.textContent = es() ? 'Cargando el pabellón…' : 'Loading pavilion…';
  try {
    setup ??= import('./studio.js?v=2').then(module => module.start(studio));
    const update = await setup;
    status.textContent = '';
    if (studio.open) update(design);
  } catch {
    setup = null;
    status.textContent = es() ? 'No se pudo cargar el ejemplo. Volvé a abrirlo o usá el enlace al editor.' :
      'The sample could not load. Reopen it or use the editor link.';
  }
}
if (studio.showModal) {
  document.querySelectorAll('[data-edit]').forEach(link => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openStudy();
    });
  });
  const sharedDesign = () => {
    const design = readDesign(location.hash);
    if (design) openStudy(design);
    else if (studio.open) studio.close();
  };
  studio.addEventListener('close', () => {
    syncFilms();
    if (readDesign(location.hash)) history.replaceState(history.state,'',location.pathname + location.search);
  });
  window.addEventListener('hashchange',sharedDesign);
  sharedDesign();
}

// The hero opens the sample house in the 3D editor with the editor's one-file transfer.
// Only a random, one-use key crosses the URL; the editor keeps the sample apart from the user's saved model.
document.querySelectorAll('[data-open-house]').forEach(link => {
  if (typeof BroadcastChannel !== 'function' || !globalThis.crypto?.randomUUID) return;
  const source = link.getAttribute('href');
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const id = crypto.randomUUID();
    const file = fetch(source).then(r => {
      if (!r.ok) throw new Error('House missing');
      return r.blob();
    });
    const channel = new BroadcastChannel('blackline-convert-file-v1');
    const expire = setTimeout(() => channel.close(), 60000);
    channel.onmessage = async ({data:m}) => {
      if (m?.type !== 'request' || m.id !== id || typeof m.request !== 'string') return;
      try {
        channel.postMessage({type:'file',id,request:m.request,dim:'3d',name:'Blackline-Casa-dos-plantas.3djson',blob:await file});
      } finally {
        clearTimeout(expire);
        channel.close();
      }
    };
    link.href = '/?example=pabellon&convertFile=' + id;
    setTimeout(() => { link.href = source; }, 0);
  });
});
