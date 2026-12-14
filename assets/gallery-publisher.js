(() => {
  'use strict';
  // One manual placement, in normal flow, only on the designated page(s).
  const publisher = 'ca-pub-3749469018894262';
  const url = new URL(location.href);
  if (url.origin !== 'https://blackline-cad.org') return;
  const page = /^\/(blocks|plans)\/(?:index\.html)?$/.exec(url.pathname);
  if (!page) return;
  const slot = {blocks: '3318951298', plans: '4943024156'}[page[1]];
  // Follow the existing Convert restriction while this site's European message is pending.
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
  if (!zone || /^(Europe|Arctic|GMT|UTC|Etc)\b|^Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe)|^Asia\/(Nicosia|Famagusta)|^Africa\/Ceuta|^Indian\/(Reunion|Mayotte)|^America\/(Martinique|Guadeloupe|Cayenne)/.test(zone)) return;
  const band = document.getElementById('publisher-band');
  if (!band || band.dataset.started || window.top !== window.self || matchMedia('(max-width:319px)').matches) return;
  band.dataset.started = '1';
  const label = band.querySelector('.publisher-label');
  const translateLabel = () => {
    const en = document.documentElement.lang.startsWith('en');
    label.lang = en ? 'en' : 'es';
    label.textContent = en ? 'Advertisement' : 'Publicidad';
  };
  translateLabel();
  new MutationObserver(translateLabel).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
  script.onload = () => {
    if (!band.isConnected || matchMedia('(max-width:319px)').matches) return;
    const unit = document.createElement('ins');
    unit.className = 'adsbygoogle publisher-slot';
    unit.dataset.adClient = publisher;
    unit.dataset.adSlot = slot;
    band.append(unit);
    band.hidden = false;
    // Count the single unit we requested, never an injected or hidden duplicate.
    const measure = () => {
      if (unit.dataset.adStatus === 'unfilled') {
        band.hidden = true;
        watch.disconnect();
        sizes?.disconnect();
      }
      const visible = unit.dataset.adStatus === 'filled' && unit.offsetWidth > 0 && unit.offsetHeight > 0;
      band.dataset.occupied = visible ? 'yes' : 'no';
    };
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    const watch = new MutationObserver(measure);
    watch.observe(unit, {attributes:true, attributeFilter:['data-ad-status','style','class']});
    sizes?.observe(unit);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
    catch { band.hidden = true; watch.disconnect(); sizes?.disconnect(); }
  };
  script.onerror = () => { band.hidden = true; };
  document.head.append(script);
})();
