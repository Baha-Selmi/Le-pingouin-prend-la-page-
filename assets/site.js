// Page du projet : formulaire de réglages et lien « Pingu partout » (bookmarklet).
(function () {
  'use strict';
  const form = document.getElementById('reglages');
  if (form) {
    const out = form.elements.motsOut;
    form.elements.mots.addEventListener('input', () => { out.value = form.elements.mots.value; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!window.PinguKPS) return;
      const f = form.elements;
      const hp = { facile: 5, normal: 3, panic: 1 }[f.difficulte.value] || 3;
      window.PinguKPS.start({
        tour: f.mode.value === 'tour',
        config: { enemies: Number(f.mots.value), maxHp: hp, music: f.musique.checked, player: f.pseudo.value.trim() },
      });
    });
  }

  // Le bookmarklet pointe vers le chargeur de ce site : il marche dès que le projet est en ligne.
  const a = document.getElementById('bookmarklet');
  if (a) {
    const src = new URL('pingu/pingu-loader.js', location.href).href;
    a.href = "javascript:(function(d){if(window.PinguKPS&&PinguKPS.start)return PinguKPS.start();var s=d.createElement('script');" +
      "s.src='" + src + "';s.setAttribute('data-autostart','');d.body.appendChild(s)})(document)";
    a.addEventListener('click', (e) => { e.preventDefault(); if (window.PinguKPS) window.PinguKPS.start(); });
    const note = document.getElementById('bookmarklet-note');
    if (note && location.protocol === 'file:') note.textContent = '(fonctionne une fois le projet en ligne, par exemple sur GitHub Pages)';
  }
})();
