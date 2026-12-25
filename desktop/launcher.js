// Pantalla de inicio: una tarjeta por programa.
(async () => {
  const { apps, es, startCad } = await window.blacklineSuite.list(), t = (en, sp) => es ? sp : en;
  document.documentElement.lang = es ? 'es' : 'en'; document.querySelector('h1').textContent = t('Blackline programs', 'Programas Blackline');
  for (const a of apps) {
    const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('img'), s = document.createElement('span'), n = document.createElement('b'), d = document.createElement('span');
    b.type = 'button'; i.src = 'icons/' + a.id + '.png'; i.alt = ''; n.textContent = a.name; d.textContent = es ? a.es : a.en; s.append(n, d); b.append(i, s); b.onclick = () => window.blacklineSuite.open(a.id); li.append(b); document.getElementById('apps').append(li);
  }
  const c = document.getElementById('cad'); c.checked = startCad; c.nextElementSibling.textContent = t('Start directly in CAD2D3D BIM', 'Iniciar directamente en CAD2D3D BIM'); c.onchange = () => window.blacklineSuite.startCad(c.checked);
})();
