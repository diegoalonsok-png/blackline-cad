// Portada: un edificio BIM de ocho niveles que se dibuja en líneas, de la planta al modelo.
// Geometría propia, generada aquí; no usa imágenes ni modelos externos.
const canvas = document.querySelector('#heroDrawing');
const tour = document.querySelector('#heroTour');
if (canvas && canvas.getContext) start();

function start() {
  const g = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const es = () => document.documentElement.lang === 'es';
  const W = 24, D = 14, H = 3, LEVELS = 8, CORE = [9, 4.5, 15, 9.5];
  const seg = [];
  // fase: 0 planta, 1 estructura, 2 fachada, 3 núcleo y cubierta
  const add = (phase, a, b, weight = 1, order = 0) => seg.push({phase, a, b, weight, order});
  const box = (phase, x0, y0, x1, y1, z, weight, order) => {
    add(phase, [x0, y0, z], [x1, y0, z], weight, order); add(phase, [x1, y0, z], [x1, y1, z], weight, order);
    add(phase, [x1, y1, z], [x0, y1, z], weight, order); add(phase, [x0, y1, z], [x0, y0, z], weight, order);
  };
  // 1. planta tipo: perímetro, tabiques, núcleo y ejes
  box(0, 0, 0, W, D, 0, 1.4, 0);
  for (const x of [6, 12, 18]) add(0, [x, 0, 0], [x, 4.5, 0], .8, .3), add(0, [x, 9.5, 0], [x, D, 0], .8, .3);
  add(0, [0, 4.5, 0], [CORE[0], 4.5, 0], .8, .4); add(0, [CORE[2], 4.5, 0], [W, 4.5, 0], .8, .4);
  add(0, [0, 9.5, 0], [CORE[0], 9.5, 0], .8, .4); add(0, [CORE[2], 9.5, 0], [W, 9.5, 0], .8, .4);
  box(0, ...CORE, 0, 1.1, .5);
  for (let x = 0; x <= W; x += 6) add(0, [x, -1.6, 0], [x, D + 1.6, 0], .35, .7);
  for (const y of [0, 7, 14]) add(0, [-1.6, y, 0], [W + 1.6, y, 0], .35, .7);
  // 2. estructura: columnas y losas de cada nivel
  for (let x = 0; x <= W; x += 6) for (const y of [0, 7, 14]) add(1, [x, y, 0], [x, y, LEVELS * H], 1, x / W * .3);
  for (let k = 1; k <= LEVELS; k++) box(1, 0, 0, W, D, k * H, 1.2, k / LEVELS), box(1, 0, 0, W, D, k * H - .3, .5, k / LEVELS);
  // 3. fachada: carpinterías en las caras largas y balcones al frente
  for (let k = 0; k < LEVELS; k++) {
    const z0 = k * H, z1 = z0 + H - .3, o = k / LEVELS;
    for (let x = 1.5; x < W; x += 1.5) add(2, [x, 0, z0], [x, 0, z1], .45, o), add(2, [x, D, z0], [x, D, z1], .45, o);
    if (k > 0) for (let b = 0; b < 4; b++) {
      const x0 = b * 6 + 1, x1 = x0 + 4, z = z0;
      add(2, [x0, 0, z], [x0, -1.5, z], .8, o); add(2, [x0, -1.5, z], [x1, -1.5, z], .8, o); add(2, [x1, -1.5, z], [x1, 0, z], .8, o);
      add(2, [x0, -1.5, z + 1.1], [x1, -1.5, z + 1.1], .5, o); add(2, [x0, -1.5, z], [x0, -1.5, z + 1.1], .5, o); add(2, [x1, -1.5, z], [x1, -1.5, z + 1.1], .5, o);
    }
  }
  // 4. núcleo de circulación, sala de máquinas y pretil
  const top = LEVELS * H;
  for (const [x, y] of [[CORE[0], CORE[1]], [CORE[2], CORE[1]], [CORE[2], CORE[3]], [CORE[0], CORE[3]]]) add(3, [x, y, top], [x, y, top + 3.4], 1, 0);
  box(3, ...CORE, top + 3.4, 1.1, .2);
  box(3, -.2, -.2, W + .2, D + .2, top + 1.1, .9, .5);
  for (const [x, y] of [[-.2, -.2], [W + .2, -.2], [W + .2, D + .2], [-.2, D + .2]]) add(3, [x, y, top], [x, y, top + 1.1], .9, .5);

  const DUR = 16, starts = [0, 3.4, 7, 10], ends = [3.4, 7, 10, 12.2];
  const steps = () => es() ?
    [['Planta', 'Una planta tipo dibujada en CAD 2D', '#features'], ['Estructura', 'Columnas y losas de ocho niveles', '#bim'],
     ['Fachada', 'Carpinterías y balcones del frente', '#tools-3d'], ['Modelo BIM', 'El edificio completo, listo para IFC4', '#bim-delivery']] :
    [['Floor plan', 'A typical floor drawn in 2D CAD', '#features'], ['Structure', 'Columns and slabs on eight levels', '#bim'],
     ['Façade', 'Window frames and front balconies', '#tools-3d'], ['BIM model', 'The whole building, ready for IFC4', '#bim-delivery']];
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  let t0 = performance.now(), paused = reduce, frozen = reduce ? DUR - .01 : 0, visible = true, stepShown = -1;
  const state = () => paused ? frozen : ((performance.now() - t0) / 1000) % DUR;

  function project(p, az, w, h, s) {
    const cx = p[0] - W / 2, cy = p[1] - D / 2, z = p[2] - LEVELS * H * .45;
    const x = cx * Math.cos(az) - cy * Math.sin(az), y = cx * Math.sin(az) + cy * Math.cos(az);
    const el = .52, depth = y * Math.cos(el) + z * Math.sin(el);
    const k = 1 / (1 + depth * .006);
    return [w / 2 + x * s * k, h * .55 - (z * Math.cos(el) - y * Math.sin(el)) * s * k];
  }
  function frame() {
    if (!visible) return requestAnimationFrame(frame);
    const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const t = state(), s = Math.min(w / 44, h / 45);
    const az = -.62 + Math.sin(t / DUR * Math.PI * 2) * .18 + (t > 10 ? (t - 10) * .05 : 0);
    const ink = getComputedStyle(canvas).color;
    g.clearRect(0, 0, w, h); g.strokeStyle = ink; g.lineCap = 'round';
    const rise = ease((t - starts[1]) / (ends[1] - starts[1]));
    const fade = t > DUR - 1 ? 1 - ease(t - (DUR - 1)) : 1;
    for (const l of seg) {
      const local = (t - starts[l.phase]) / (ends[l.phase] - starts[l.phase]) - l.order * .55;
      const p = ease(local * 1.8);
      if (p <= 0) continue;
      let a = l.a, b = l.b;
      if (l.phase === 1) { a = [a[0], a[1], a[2] * rise]; b = [b[0], b[1], b[2] * rise]; }
      const A = project(a, az, w, h, s), B = project(b, az, w, h, s);
      g.globalAlpha = Math.min(1, .25 + .75 * l.weight) * fade * (l.phase === 0 && t > ends[1] ? .55 : 1);
      g.lineWidth = Math.max(.6, l.weight * dpr * .9);
      g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(A[0] + (B[0] - A[0]) * p, A[1] + (B[1] - A[1]) * p); g.stroke();
    }
    g.globalAlpha = 1;
    const i = t < starts[1] ? 0 : t < starts[2] ? 1 : t < starts[3] ? 2 : 3;
    if (tour && i !== stepShown) {
      stepShown = i;
      const [title, note, href] = steps()[i];
      tour.querySelector('.tour-count').textContent = String(i + 1).padStart(2, '0') + ' / 04';
      const link = tour.querySelector('.tour-title');
      link.textContent = title; link.href = href;
      tour.querySelector('.tour-note').textContent = note;
    }
    const meter = document.querySelector('#heroMeter');
    if (meter) meter.textContent = (es() ? 'DE LA PLANTA AL MODELO · ' : 'FROM PLAN TO MODEL · ') + Math.round(Math.min(1, t / ends[3]) * 100) + '%';
    requestAnimationFrame(frame);
  }
  const toggle = tour?.querySelector('.tour-toggle');
  const label = () => {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', es() ? (paused ? 'Reanudar el recorrido' : 'Pausar el recorrido') : (paused ? 'Resume the tour' : 'Pause the tour'));
    tour.classList.toggle('paused', paused);
  };
  toggle?.addEventListener('click', () => {
    if (paused) { t0 = performance.now() - frozen * 1000; paused = false; } else { frozen = state(); paused = true; }
    label();
  });
  new MutationObserver(() => { stepShown = -1; label(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  label();
  requestAnimationFrame(frame);
}
