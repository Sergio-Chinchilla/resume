(() => {
const arrel = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const desa = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const estret = matchMedia('(max-width: 900px)');
let gravat = null;

// Idioma: tots els textos són a l'HTML; el CSS mostra el de <html lang>
const TITOLS = {
  ca: 'Sergio Chinchilla Córdoba, investigador i professor',
  es: 'Sergio Chinchilla Córdoba, investigador y profesor',
  en: 'Sergio Chinchilla Córdoba, researcher and lecturer',
};
const idioma = (l, guarda) => {
  arrel.lang = l; document.title = TITOLS[l];
  $$('[data-idioma]').forEach(b => b.setAttribute('aria-pressed', b.dataset.idioma === l));
  if (guarda) desa('idioma', l);
};
$$('[data-idioma]').forEach(b => b.addEventListener('click', () => idioma(b.dataset.idioma, true)));
idioma(arrel.lang);

// Tema: el nou s'obre en cercle des del botó
const tema = v => {
  arrel.dataset.tema = v; $('#tema').setAttribute('aria-pressed', v === 'clar');
  $('meta[name=theme-color]').content = v === 'clar' ? '#edf2f9' : '#071121';
  gravat?.posa({ fosc: v !== 'clar' });
};
$('#tema').addEventListener('click', () => {
  const v = arrel.dataset.tema === 'clar' ? 'fosc' : 'clar', b = $('#tema').getBoundingClientRect();
  desa('tema', v);
  if (reduit || !document.startViewTransition) return tema(v);
  arrel.style.setProperty('--ox', b.left + b.width / 2 + 'px'); arrel.style.setProperty('--oy', b.top + b.height / 2 + 'px');
  document.startViewTransition(() => tema(v)).ready.catch(() => {});
});
tema(arrel.dataset.tema);

// Dock: cada peça creix segons la distància al punter (--m va de 0 a 1)
const dock = $('.dock'), peces = $$('.peca').map(el => ({ el, m: 0, v: 0 }));
let dockX = null, dockViu = false, dockAbans = 0;
const mouDock = ara => {
  const dt = Math.min((ara - dockAbans) / 1000, .032); dockAbans = ara;
  const abast = estret.matches ? 90 : 150;
  const fi = peces.map(p => {
    if (dockX === null) return 0;
    const r = p.el.getBoundingClientRect(), d = Math.abs(dockX - r.left - r.width / 2) / abast;
    return d < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0;
  });
  dockViu = false;
  peces.forEach((p, i) => { // molla amb esmorteïment gairebé crític
    p.v += ((fi[i] - p.m) * 420 - p.v * 36) * dt; p.m += p.v * dt;
    if (Math.abs(fi[i] - p.m) < .002 && Math.abs(p.v) < .02) { p.m = fi[i]; p.v = 0; } else dockViu = true;
    p.el.style.setProperty('--m', Math.max(p.m, 0).toFixed(3));
  });
  if (dockViu) requestAnimationFrame(mouDock);
};
const posaDock = x => { if (reduit) return; dockX = x; if (!dockViu) { dockViu = true; dockAbans = performance.now(); requestAnimationFrame(mouDock); } };
dock.addEventListener('pointermove', e => { if (!estret.matches || e.target.closest('nav')) posaDock(e.clientX); });
dock.addEventListener('pointerdown', e => { if (e.target.closest('nav')) posaDock(e.clientX); });
for (const t of ['pointerleave', 'pointercancel']) dock.addEventListener(t, () => posaDock(null));
dock.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') posaDock(null); });
dock.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { const r = e.target.getBoundingClientRect(); posaDock(r.left + r.width / 2); } });
dock.addEventListener('focusout', () => posaDock(null));

// Targeta: s'inclina cap al punter
const targeta = $('.targeta');
if (!reduit && matchMedia('(hover: hover)').matches) {
  targeta.addEventListener('pointermove', e => {
    const r = targeta.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    targeta.style.transform = `perspective(900px) rotateX(${-y * 11}deg) rotateY(${x * 13}deg)`;
  });
  targeta.addEventListener('pointerleave', () => { targeta.style.transform = ''; });
}

// Llistes llargues: es veuen les primeres i un botó mostra la resta
const plega = (llista, max) => {
  const resta = [...llista.children].slice(max);
  if (!resta.length) return;
  const b = document.createElement('button'), n = llista.children.length;
  b.type = 'button'; b.className = 'mes';
  const posa = obert => {
    resta.forEach(li => li.classList.toggle('plegat', !obert));
    b.setAttribute('aria-expanded', obert);
    const textos = obert ? ['Mostra’n menys', 'Muestra menos', 'Show fewer'] : [`Mostra-les totes (${n})`, `Muéstralas todas (${n})`, `Show all (${n})`];
    b.innerHTML = ['ca', 'es', 'en'].map((l, i) => `<span class="t" lang="${l}">${textos[i]}</span>`).join('');
  };
  b.addEventListener('click', () => posa(b.getAttribute('aria-expanded') !== 'true'));
  posa(false); llista.after(b);
};
plega($('ol.publicacions'), 6);

// Secció activa: marca el menú i tria la forma de l'objecte
const seccions = $$('[data-forma]'), enllacos = $$('.menu a');
const activa = () => {
  const y = innerHeight * .28, final = scrollY > 50 && innerHeight + scrollY >= arrel.scrollHeight - 4;
  const s = final ? seccions.at(-1) : seccions.findLast(s => s.getBoundingClientRect().top < y) || seccions[0];
  enllacos.forEach(a => { if (a.hash === '#' + s.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  gravat?.posa({ forma: +s.dataset.forma });
};

// Objecte 3D. En pantalla ampla n'hi ha un de fix al costat; en mòbil, un de petit al costat de cada títol.
const objecte = $('.objecte');
const objectes = () => {
  const r = objecte.getBoundingClientRect();
  const gran = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.min(r.width, r.height) / 2 };
  if (!estret.matches) return [gran];
  return [{ ...gran, forma: 0 }, ...seccions.slice(1).map(s => {
    const h = s.querySelector('h2').getBoundingClientRect();
    return { x: h.right - 46, y: h.top + h.height / 2, r: 46, forma: +s.dataset.forma };
  })];
};
gravat = window.iniciaGravat?.($('#fons'), { objectes, agafa: objecte, reduit, fiText: () => estret.matches ? innerWidth + 200 : $('.portada').getBoundingClientRect().right }) || null;
arrel.classList.toggle('sense-gravat', !gravat);
if (gravat) {
  gravat.posa({ fosc: arrel.dataset.tema !== 'clar' });
  // «Clica'm!»: tècnica nova i valors a l'atzar, dins de marges que sempre queden bé
  let tecnica = 0;
  const entre = (a, b) => a + Math.random() * (b - a);
  $('.atzar').addEventListener('click', () => {
    tecnica = (tecnica + 1 + Math.floor(Math.random() * 3)) % 4;
    gravat.posa({ tecnica, densitat: entre(5, 95), gruix: entre(25, 85), color: entre(15, 110) });
    if (!reduit) gravat.empeny(entre(4, 8) * (Math.random() < .5 ? -1 : 1));
  });
  const pausa = $('.pausa'), atura = v => { pausa.setAttribute('aria-pressed', v); gravat.posa({ quiet: v }); };
  pausa.addEventListener('click', () => atura(pausa.getAttribute('aria-pressed') !== 'true'));
  atura(reduit);
}
addEventListener('scroll', activa, { passive: true });
addEventListener('resize', activa);
activa();
})();
