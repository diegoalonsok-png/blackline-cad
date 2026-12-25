// Pantalla de inicio: una tarjeta por programa y, si hay, el aviso de versión nueva.
async function draw() {
  const { apps, es, startCad, version, ready } = await window.blacklineSuite.list(), t = (en, sp) => es ? sp : en, box = document.getElementById('apps');
  document.documentElement.lang = es ? 'es' : 'en'; document.querySelector('h1').textContent = t('Blackline programs', 'Programas Blackline'); box.replaceChildren();
  for (const a of apps) {
    const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('img'), s = document.createElement('span'), n = document.createElement('b'), d = document.createElement('span');
    b.type = 'button'; i.src = a.icon; i.alt = ''; n.textContent = a.name; d.textContent = es ? a.es : a.en; s.append(n, d); b.append(i, s); b.onclick = () => window.blacklineSuite.open(a.id); li.append(b); box.append(li);
  }
  const u = document.getElementById('news'); u.hidden = !ready; if (ready) { u.querySelector('span').textContent = t('Version ', 'Versión ') + ready.version + (ready.restart ? t(' is ready. It is installed when you close.', ' lista. Se instala al cerrar.') : t(' is available.', ' disponible.')); const b = u.querySelector('button'); b.textContent = ready.restart ? t('Restart now', 'Reiniciar ahora') : t('Download', 'Descargar'); b.onclick = () => window.blacklineSuite.update(); }
  const c = document.getElementById('cad'); c.checked = startCad; c.nextElementSibling.textContent = t('Start directly in CAD2D3D BIM', 'Iniciar directamente en CAD2D3D BIM'); c.onchange = () => window.blacklineSuite.startCad(c.checked);
  document.getElementById('version').textContent = version;
}
window.blacklineSuite.onChange(draw); draw();
