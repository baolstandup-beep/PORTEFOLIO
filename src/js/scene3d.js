// Scène 3D de fond : les réalisations flottent sur une spirale que la caméra traverse au défilement.
// Chargée seulement si WebGL est disponible et que le mouvement n'est pas réduit (voir main.js).
import * as THREE from './vendor/three.module.min.js';

const PAPER = 0xece7dd;
const SHARD_COLORS = [0x6d1f2e, 0xd8cdf6, 0xfbf3b5, 0xfde0cf, 0xe2d2a0, 0x151515];
const STEP = 1.35; // distance entre deux affiches le long de la spirale

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));

// Ombre douce sous chaque affiche : dégradé radial dessiné une fois.
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(40,30,10,0.55)');
  grad.addColorStop(1, 'rgba(40,30,10,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Liste des visuels déjà présents dans la page (archive et projets phares), sans doublon.
function collectImages(limit) {
  const seen = new Set();
  const list = [];
  for (const img of document.querySelectorAll('.polaroid img, .works img')) {
    const src = img.getAttribute('src');
    if (!src || seen.has(src)) continue;
    seen.add(src);
    list.push(src);
    if (list.length >= limit) break;
  }
  return list;
}

export function initScene3D({ intro }) {
  const small = innerWidth < 700;
  const sources = collectImages(small ? 14 : 26);
  if (!sources.length) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'scene3d';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const fogFar = small ? 17 : 22;
  scene.fog = new THREE.Fog(PAPER, 5, fogFar);
  const camera = new THREE.PerspectiveCamera(small ? 62 : 50, 1, 0.1, 60);

  const loader = new THREE.TextureLoader();
  const shadow = shadowTexture();
  const frameMat = new THREE.MeshBasicMaterial({ color: 0xfdfcf8 });
  const plane = new THREE.PlaneGeometry(1, 1);
  const posters = [];
  const depth = sources.length * STEP;

  sources.forEach((src, i) => {
    const group = new THREE.Group();
    const angle = i * 2.39996; // angle d'or : répartition régulière sans alignement
    const radius = (small ? 1.7 : 2.6) + (i % 3) * 0.45;
    group.position.set(Math.cos(angle) * radius * 1.25, Math.sin(angle) * radius * 0.75, -i * STEP);
    group.rotation.set(0, -group.position.x * 0.09, ((i * 37) % 17 - 8) * 0.012);

    const frame = new THREE.Mesh(plane, frameMat);
    const art = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    art.position.z = 0.004;
    const drop = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false, opacity: 0.8 }));
    drop.position.set(0.06, -0.09, -0.02);
    group.add(drop, frame, art);
    scene.add(group);

    const setSize = (w, h) => {
      const s = 1.35;
      const aspect = w / h;
      const [aw, ah] = aspect >= 1 ? [s, s / aspect] : [s * aspect, s];
      art.scale.set(aw, ah, 1);
      frame.scale.set(aw + 0.08, ah + 0.14, 1);
      frame.position.y = -0.03;
      drop.scale.set(aw * 1.5, ah * 1.5, 1);
    };
    setSize(1, 1.2);
    loader.load(src, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      art.material.map = texture;
      art.material.needsUpdate = true;
      setSize(texture.image.width, texture.image.height);
    });
    posters.push({ group, art, base: group.position.clone(), seed: i * 1.7 });
  });

  // Éclats de papier coloré qui tournent lentement entre les affiches.
  const shards = [];
  const shardGeo = new THREE.PlaneGeometry(0.22, 0.14);
  for (let i = 0; i < (small ? 22 : 44); i++) {
    const mat = new THREE.MeshBasicMaterial({ color: SHARD_COLORS[i % SHARD_COLORS.length], side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(shardGeo, mat);
    const a = i * 1.13;
    const r = 0.8 + ((i * 53) % 29) / 6;
    mesh.position.set(Math.cos(a) * r, Math.sin(a * 1.3) * r * 0.6, -((i * 71) % 97) / 97 * depth);
    mesh.scale.setScalar(0.5 + ((i * 13) % 7) / 6);
    scene.add(mesh);
    shards.push({ mesh, spin: 0.2 + (i % 5) * 0.08, phase: i });
  }

  // Pointeur : légère parallaxe de la caméra.
  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', e => {
    pointer.x = e.clientX / innerWidth - 0.5;
    pointer.y = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const introProgress = () => {
    if (!intro) return 1;
    const r = intro.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  };

  const cam = { z: 5, x: 0, y: 0, opacity: 1 };
  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); requestAnimationFrame(frame); }
  });

  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const p = introProgress();
    const after = intro ? clamp((scrollY - (intro.offsetTop + intro.offsetHeight - innerHeight)) / (document.documentElement.scrollHeight - innerHeight)) : scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);

    // Pendant l'intro, la caméra traverse toute la spirale ; ensuite elle continue de dériver lentement.
    const travel = intro && p < 1 ? p * (depth - 3) : (depth - 3) * (0.25 + after * 0.6) + Math.sin(t * 0.07) * 1.5;
    cam.z = damp(cam.z, 5 - travel, 3.2, dt);
    cam.x = damp(cam.x, pointer.x * 0.9 + Math.sin(t * 0.21) * 0.25, 2.4, dt);
    cam.y = damp(cam.y, -pointer.y * 0.6 + Math.cos(t * 0.17) * 0.18, 2.4, dt);
    camera.position.set(cam.x, cam.y, cam.z);
    camera.rotation.set(cam.y * 0.04, -cam.x * 0.05, Math.sin(t * 0.11) * 0.035 + (intro ? p * 0.35 : 0));

    // Le fond s'efface derrière le contenu une fois l'intro passée, pour garder le texte lisible.
    const ambient = !(intro && p < 0.9);
    cam.opacity = damp(cam.opacity, ambient ? 0.2 : 1, 2.5, dt);
    canvas.style.opacity = cam.opacity.toFixed(3);
    scene.fog.far = damp(scene.fog.far, ambient ? 13 : fogFar, 2, dt);

    for (const poster of posters) {
      const { group, art, base, seed } = poster;
      group.position.y = base.y + Math.sin(t * 0.6 + seed) * 0.06;
      group.rotation.x = Math.sin(t * 0.4 + seed) * 0.05;
      if (art.material.map && art.material.opacity < 1) art.material.opacity = Math.min(1, art.material.opacity + dt * 1.5);
      // Une affiche passée derrière la caméra repart au fond : le voyage ne s'arrête jamais.
      if (group.position.z > cam.z + 2) group.position.z -= depth;
      else if (group.position.z < cam.z - depth + 2) group.position.z += depth;
    }
    for (const { mesh, spin, phase } of shards) {
      mesh.rotation.x += dt * spin;
      mesh.rotation.y += dt * spin * 0.7;
      mesh.position.y += Math.sin(t * 0.5 + phase) * dt * 0.05;
      if (mesh.position.z > cam.z + 2) mesh.position.z -= depth;
      else if (mesh.position.z < cam.z - depth + 2) mesh.position.z += depth;
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  document.documentElement.classList.add('has-3d');
  requestAnimationFrame(frame);
}
