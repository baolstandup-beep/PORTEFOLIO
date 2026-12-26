// Mouvement « premium cinétique » : titres qui s'écrivent mot par mot,
// cartes qui s'inclinent en 3D sous le pointeur. Rien ne s'active si le mouvement est réduit.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

// Inclinaison 3D sous le pointeur, avec retour amorti.
function initTilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const selector = '.feature a, .card, .quotes figure, .work__open, .fact';
  document.addEventListener('pointermove', event => {
    const el = event.target.closest(selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (event.clientX - r.left) / r.width - 0.5;
    const y = (event.clientY - r.top) / r.height - 0.5;
    const strength = 7;
    el.classList.add('is-tilting');
    el.style.setProperty('--tx', `${(-y * strength).toFixed(2)}deg`);
    el.style.setProperty('--ty', `${(x * strength).toFixed(2)}deg`);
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
  initTilt();
}
