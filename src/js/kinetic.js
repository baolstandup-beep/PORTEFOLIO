// Mouvement « premium cinétique » : titres qui s'écrivent mot par mot, intro pilotée par le défilement,
// cartes qui s'inclinent en 3D sous le pointeur. Rien ne s'active si le mouvement est réduit.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Découpe le texte d'un élément en mots animables, sans toucher aux balises internes (span.hand, em…).
function splitWords(el) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  let index = 0;
  const walk = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.ELEMENT_NODE) { walk(child); continue; }
      if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
      const frag = document.createDocumentFragment();
      for (const part of child.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(' '); continue; }
        const outer = document.createElement('span');
        outer.className = 'w';
        outer.setAttribute('aria-hidden', 'true');
        const inner = document.createElement('span');
        inner.className = 'w__i';
        inner.style.setProperty('--i', index++);
        inner.textContent = part;
        outer.append(inner);
        frag.append(outer);
      }
      child.replaceWith(frag);
    }
  };
  walk(el);
}

function initTitles() {
  const titles = document.querySelectorAll('.section__title, .clients__title, .archive__head h3');
  titles.forEach(splitWords);
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  titles.forEach(t => io.observe(t));
}

// Intro : chaque ligne apparaît puis s'efface selon l'avancée du défilement ; une étincelle bordeaux
// grossit jusqu'à couvrir l'écran et devient le papier de l'affiche qui suit.
function initIntro(intro) {
  if (!intro) return;
  const lines = [...intro.querySelectorAll('[data-phase]')];
  lines.forEach(splitWords);
  const ranges = lines.map(line => line.dataset.phase.split(',').map(Number));
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = intro.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    intro.style.setProperty('--p', p.toFixed(4));
    intro.style.setProperty('--wipe', clamp((p - 0.8) / 0.17).toFixed(4));
    lines.forEach((line, i) => {
      const [start, end] = ranges[i];
      line.classList.toggle('is-in', p >= start && p < end);
      line.classList.toggle('is-out', p >= end);
    });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

// Inclinaison 3D sous le pointeur, avec retour amorti.
function initTilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const selector = '.polaroid a, .paper-card, .sticky-notes figure, .work__open, .note, .polaroid-qr, .notepad, .summary';
  document.addEventListener('pointermove', event => {
    const el = event.target.closest(selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width - 0.5;
    const y = (event.clientY - r.top) / r.height - 0.5;
    const strength = el.matches('.notepad, .summary') ? 4 : 10;
    el.classList.add('is-tilting');
    el.style.setProperty('--tx', `${(-y * strength).toFixed(2)}deg`);
    el.style.setProperty('--ty', `${(x * strength).toFixed(2)}deg`);
    el.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
  }, { passive: true });
  document.addEventListener('pointerout', event => {
    const el = event.target.closest(selector);
    if (!el || el.contains(event.relatedTarget)) return;
    el.classList.remove('is-tilting');
    el.style.removeProperty('--tx');
    el.style.removeProperty('--ty');
  });
}

export function initKinetic() {
  if (reduced) return;
  initTitles();
  initIntro(document.querySelector('.intro3d'));
  initTilt();
}
