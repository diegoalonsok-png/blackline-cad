import {readDesign} from './pavilion.mjs?v=2';

// Each film starts only while visible. An explicit pause survives scrolling.
const es = () => document.documentElement.lang === 'es';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const studio = document.querySelector('#studio');
const menu = document.querySelector('.page-menu');
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) menu.open = false;
});

// Program screenshots follow the page language.
const screens = [...document.querySelectorAll('img[data-src-es]')];
const localizeScreens = () => screens.forEach(img => { const src = es() ? img.dataset.srcEs : img.dataset.srcEn; if (img.getAttribute('src') !== src) img.src = src; });
localizeScreens();
new MutationObserver(localizeScreens).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});

function filmControls(frame) {
  const video = frame.querySelector('video');
  const bar = frame.querySelector('.transport');
  const toggle = bar.querySelector('.toggle');
  const expand = bar.querySelector('.expand');
  const chapters = [...bar.querySelectorAll('[data-start]')];
  let starts = [], pendingStart = null;
  // Screen recordings exist in both languages, with their own chapter times.
  const original = {src: video.getAttribute('src'), poster: video.getAttribute('poster')};
  function localize() {
    const local = es() && video.dataset.srcEs;
    const src = local ? video.dataset.srcEs : original.src;
    starts = chapters.map(button => Number(local && button.dataset.startEs || button.dataset.start));
    if (video.getAttribute('src') === src) return;
    video.poster = local ? video.dataset.posterEs : original.poster;
    frame.querySelector('.fallback').href = src;
    pendingStart = null;
    requested = false;
    video.src = src;
  }
  // Buffer just the short Viewer clip near the viewport, never all the tutorials.
  if (frame.dataset.film === 'viewer' && 'IntersectionObserver' in window &&
      !motion.matches && !navigator.connection?.saveData) {
    const warm = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      video.preload = 'auto';
      warm.disconnect();
    }, {rootMargin:'350px 0px'});
    warm.observe(frame);
  }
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
  localize();
  if (!video.canPlayType('video/mp4') || video.error) return fallback();
  video.muted = true;
  video.controls = false;
  bar.hidden = false;
  toggle.addEventListener('click', togglePlayback);
  video.addEventListener('click', () => { if (!video.controls) togglePlayback(); });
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
  document.addEventListener('portal-language', () => {
    localize();
    label();
    progress();
    sync();
  });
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
    setup ??= import('./studio.js?v=3').then(module => module.start(studio));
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
  // Older pavilion links still open the exact model they described.
  const linkedDesign = () => readDesign(location.hash.replace(/^#pinos=/,'#pabellon='));
  const sharedDesign = () => {
    const design = linkedDesign();
    if (design) openStudy(design);
    else if (studio.open) studio.close();
  };
  studio.addEventListener('close', () => {
    syncFilms();
    if (linkedDesign()) history.replaceState(history.state,'',location.pathname + location.search);
  });
  window.addEventListener('hashchange',sharedDesign);
  sharedDesign();
}


// Both sheets use the same 2000 by 1764 drawing coordinates. The blue outline
// locates the enlarged view without altering any annotations or dimensions.
const pilar = document.querySelector('#sheets-pilar');
if (pilar) {
  const detail = pilar.querySelector('#pilar-detail');
  const map = pilar.querySelector('.pilar-map img');
  const buttons = pilar.querySelectorAll('[data-box]');
  const captions = pilar.querySelectorAll('#pilar-caption > span');
  function sheetLanguage() {
    const source = es() ? map.dataset.srcEs : map.dataset.srcEn;
    map.alt = es() ? 'Casa Pilar, lámina completa a escala 1:100' : 'Pilar house, full drawing sheet at 1:100';
    for (const link of pilar.querySelectorAll('a')) link.setAttribute('href',source);
    detail.querySelector('image').setAttribute('href',source);
  }
  sheetLanguage();
  document.addEventListener('portal-language',sheetLanguage);
  buttons.forEach((button,index) => button.addEventListener('click',()=>{
    const box = button.dataset.box;
    detail.setAttribute('viewBox',box);
    for (const rect of pilar.querySelectorAll('rect')) {
      box.split(' ').forEach((value,i)=>rect.setAttribute(['x','y','width','height'][i],value));
    }
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    captions.forEach((note,i)=>note.hidden=i!==index);
  }));
  pilar.querySelector('.pilar-options').hidden=false;
}
