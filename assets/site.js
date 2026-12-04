// Page du projet : formulaire d'options et lien « Pingu partout » (bookmarklet).
(function () {
  'use strict';
  const form = document.getElementById('reglages');
  if (form) {
    const f = form.elements;
    f.mots.addEventListener('input', () => { f.motsOut.value = f.mots.value; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!window.PinguKPS) return;
      window.PinguKPS.start({
        demo: f.mode.value === 'demo',
        config: { enemies: Number(f.mots.value), maxHp: { facile: 5, dur: 1 }[f.difficulte.value] || 3, music: f.musique.checked, player: f.pseudo.value.trim() },
      });
    });
  }

  // Livre d'or (niveau 2) et console (niveau 3) : rien n'est envoyé, la page répond toute seule.
  document.querySelectorAll('form.mini').forEach((m) => {
    const e = m.elements;
    if (e.r && e.rOut) e.r.addEventListener('input', () => { e.rOut.value = e.r.value; });
    m.addEventListener('submit', (ev) => { ev.preventDefault(); if (e.msg) e.msg.value = m.dataset.thanks || 'Merci !'; });
  });

  // Le bookmarklet pointe vers le chargeur de ce site : il marche dès que le projet est en ligne.
  const a = document.getElementById('bookmarklet');
  if (a) {
    const src = new URL('pingu/pingu.js', location.href).href;
    a.href = "javascript:(function(d){if(window.PinguKPS&&PinguKPS.start)return PinguKPS.start();var s=d.createElement('script');" +
      "s.src='" + src + "';s.setAttribute('data-autostart','');d.body.appendChild(s)})(document)";
    a.addEventListener('click', (e) => { e.preventDefault(); if (window.PinguKPS) window.PinguKPS.start(); });
    if (location.protocol === 'file:') document.getElementById('bookmarklet-note').textContent = '(marche une fois le projet en ligne)';
  }
})();
