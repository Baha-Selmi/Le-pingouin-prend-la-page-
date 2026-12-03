/* ===== 03-view.js : la « caméra » = ce qui défile (la fenêtre ou un conteneur) =====
   Beaucoup de pages modernes ne font pas défiler la fenêtre mais une <div> en overflow: auto.
   Toutes les coordonnées du jeu sont exprimées dans le repère du contenu qui défile. */
(function () {
  'use strict';
  const P = window.PinguKPS;

  const V = (P.view = {
    el: null, sx: 0, sy: 0, vw: innerWidth, vh: innerHeight, ox: 0, oy: 0,

    // Trouve ce qui défile vraiment : la fenêtre, ou le plus grand conteneur défilant.
    detect() {
      this.el = null;
      const sel = P.cfg.scroller;
      if (sel) {
        const e = document.querySelector(sel);
        if (e) { this.el = e; this.update(); return; }
      }
      const de = document.documentElement, b = document.body, vh = innerHeight;
      if (Math.max(de.scrollHeight, b.scrollHeight) <= vh + 40) {
        let best = null, area = 0;
        for (const e of b.querySelectorAll('*')) {
          if (e.classList.contains('pingu-ui') || e.clientHeight < vh * 0.4 || e.scrollHeight <= e.clientHeight + 40) continue;
          const oy = getComputedStyle(e).overflowY;
          if (oy !== 'auto' && oy !== 'scroll') continue;
          const a = e.clientWidth * e.clientHeight;
          if (a > area) { area = a; best = e; }
        }
        this.el = best;
      }
      this.update();
    },

    // À appeler à chaque image : position du défilement et du conteneur à l'écran.
    update() {
      const e = this.el;
      if (!e) {
        this.sx = scrollX; this.sy = scrollY; this.vw = innerWidth; this.vh = innerHeight; this.ox = 0; this.oy = 0;
      } else {
        const r = e.getBoundingClientRect();
        this.ox = r.left + e.clientLeft; this.oy = r.top + e.clientTop;
        this.sx = e.scrollLeft; this.sy = e.scrollTop; this.vw = e.clientWidth; this.vh = e.clientHeight;
      }
    },

    root() { return this.el || document.body; },
    // écran (clientX/Y) → monde
    wx(cx) { return cx - this.ox + this.sx; },
    wy(cy) { return cy - this.oy + this.sy; },
    // monde → écran
    cx(x) { return x - this.sx + this.ox; },
    cy(y) { return y - this.sy + this.oy; },

    contentSize() {
      const e = this.el;
      if (e) return { w: Math.max(e.scrollWidth, e.clientWidth), h: Math.max(e.scrollHeight, e.clientHeight) };
      const de = document.documentElement, b = document.body;
      return { w: Math.max(de.scrollWidth, b ? b.scrollWidth : 0, innerWidth), h: Math.max(de.scrollHeight, b ? b.scrollHeight : 0, innerHeight) };
    },

    scrollTo(x, y) {
      const t = this.el || window;
      try { t.scrollTo({ left: x, top: y, behavior: 'instant' }); } catch (err) { t.scrollTo(x, y); }
      if (this.el) { this.sx = this.el.scrollLeft; this.sy = this.el.scrollTop; } else { this.sx = scrollX; this.sy = scrollY; }
    },
  });

  V.update();
})();
