// Le studio : lumière, caméra et rendu du voyage. Chargé par main.js seulement si l'appareil le permet.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, mix, cameraStop, objectLife, textOpacity } from './timeline.js';
import { makeLetters, makePouch, makeCards, makeBrochure, makeShelter, makeGallery } from './objects.js';

const BLACK = 0x0c0b0c;
const GAP = 11;          // distance entre deux arrêts
const DISTANCE = 7;      // recul de la caméra devant un objet
const FOV = 35;
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

// Reflets de studio : trois boîtes à lumière dans une pièce noire.
function studioReflections(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x070607);
  const softbox = (x, y, z, w, h, power) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.material.color.setScalar(power);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  softbox(0, 6, 2, 7, 4, 7);
  softbox(-7, 1.5, 2, 2, 7, 5);
  softbox(7, 1, 3, 1.4, 7, 4);
  softbox(0, 1, 8, 5, 1.2, 1.6);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  return texture;
}

export function initVoyage({ section, onLost }) {
  const canvas = section.querySelector('.voyage__canvas');
  const chapters = [...section.querySelectorAll('.chapter')];
  const panels = chapters.map(chapter => chapter.querySelector('.chapter__text'));
  const count = chapters.length;
  const small = innerWidth < 760;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BLACK);
  scene.fog = new THREE.Fog(BLACK, 8.5, 17);
  scene.environment = studioReflections(renderer);
  scene.environmentIntensity = 0.95;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);

  const loader = new THREE.TextureLoader();
  const prepare = texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  };
  const load = name => prepare(loader.load(`/assets/3d/${name}.webp`, texture => renderer.initTexture(texture)));
  const loadUrl = (url, done) => loader.load(url, texture => done(prepare(texture)));

  const gallerySources = [...document.querySelectorAll('.works img')]
    .map(img => img.getAttribute('src').replace(/-1280\.webp$/, '-640.webp')).slice(6, small ? 22 : 30);
  const stops = [
    makeLetters(), makePouch(load), makeCards(load), makeBrochure(load), makeShelter(load),
    makeGallery(gallerySources, loadUrl, small ? 1.35 : 3.15)
  ].slice(0, count);
  stops.forEach((stop, i) => { stop.group.position.z = -i * GAP; scene.add(stop.group); });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, GAP * count + 40), new THREE.MeshStandardMaterial({ color: 0x121012, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1.55, -GAP * count / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new THREE.SpotLight(0xfff6ee, 150, 18, 0.62, 0.9, 2);
  key.castShadow = !small;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  const rim = new THREE.SpotLight(0xffffff, 70, 14, 0.5, 1, 2);
  const fill = new THREE.DirectionalLight(0xffffff, 0.75); // lumière douce de face, sans ombre
  scene.add(key, key.target, rim, rim.target, fill, fill.target);

  // Cadrage : objet à côté du texte sur grand écran, au-dessus du texte sur téléphone.
  const view = { x: 0, y: 0, portrait: false, scales: [] };
  const resize = () => {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const viewHeight = 2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const viewWidth = viewHeight * camera.aspect;
    view.portrait = matchMedia('(max-width: 899px) and (orientation: portrait)').matches;
    const low = height < 500; // téléphone couché : on laisse la place de l'en-tête
    view.x = view.portrait ? 0 : Math.min(viewWidth * 0.235, 2);
    view.y = view.portrait ? 0.7 : low ? -0.1 : 0;
    const room = view.portrait ? viewWidth * 0.86 : viewWidth * 0.46;
    view.scales = stops.map((stop, i) => {
      if (i === 0) return Math.min(low ? 0.8 : 1.3, viewWidth * (view.portrait ? 0.88 : 0.82) / stop.width);
      if (!stop.width) return 1;
      return Math.min(view.portrait ? 0.74 : low ? 0.82 : 1, room / stop.width);
    });
  };

  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };
  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX / innerWidth - 0.5;
    pointer.y = event.clientY / innerHeight - 0.5;
  }, { passive: true });

  const scrollTarget = () => {
    const rect = section.getBoundingClientRect();
    return clamp(-rect.top / (rect.height / count), 0, count);
  };

  let u = scrollTarget();
  let time = 0, intro = u > 0.3 ? 1 : 0, last = 0, frameId = 0, onScreen = true, lost = false;
  const samples = [];

  function render(now) {
    frameId = 0;
    if (lost) return;
    const elapsed = last ? now - last : 16;
    last = now;
    const dt = Math.min(elapsed / 1000, 0.05);
    time += dt;
    intro = Math.min(1, intro + Math.min(elapsed, 400) / 1500);
    const target = scrollTarget();
    // Un grand saut (lien, rechargement) est appliqué d'un coup : on ne retraverse pas tout le voyage.
    u = Math.abs(target - u) > 1.5 ? target : damp(u, target, 9, dt);
    smoothPointer.x = damp(smoothPointer.x, pointer.x, 4, dt);
    smoothPointer.y = damp(smoothPointer.y, pointer.y, 4, dt);

    const stop = cameraStop(u, count);
    const inside = clamp(u - (count - 1)) * 4.5; // dernier chapitre : on avance dans la galerie
    camera.position.set(smoothPointer.x * 0.35, 0.12 - smoothPointer.y * 0.2, DISTANCE - stop * GAP - inside);
    camera.rotation.set(0, -smoothPointer.x * 0.03, 0);

    stops.forEach((item, i) => {
      const near = Math.abs(stop - i) < 1.35;
      item.group.visible = near;
      if (!near) return;
      const life = objectLife(u, i);
      const side = i % 2 ? 1 : -1;
      const scale = view.scales[i];
      item.group.scale.setScalar(scale);
      if (i === 0) item.group.position.set(0, view.portrait ? 0.75 : 0.62, 0);
      else if (item.width) item.group.position.set(
        side * view.x + (view.portrait ? 0 : side * life.exit * 1.6),
        view.y + (view.portrait ? life.exit * 3.2 : 0) - (view.portrait || view.y ? 0 : (1 - scale) * 1.5), -i * GAP);
      item.update({ ...life, time, intro, px: smoothPointer.x, py: smoothPointer.y });
    });
    if (stop > count - 3.2) stops[count - 1].start?.();

    const z = -stop * GAP - inside;
    const lit = Math.round(stop), side = lit % 2 ? 1 : -1;
    const x = lit === 0 || !stops[lit]?.width ? 0 : side * view.x;
    key.target.position.set(damp(key.target.position.x, x, 5, dt), view.y * 0.6, z);
    key.position.set(key.target.position.x - 2.6, 5.4, z + 5.2);
    rim.target.position.set(key.target.position.x, 1.1, z);
    rim.position.set(key.target.position.x + 3.6, 3.2, z - 3.4);
    fill.target.position.set(key.target.position.x, 0, z);
    fill.position.set(1.2, 1.4, z + 8);

    panels.forEach((panel, i) => {
      const opacity = textOpacity(u, i, count);
      panel.style.opacity = opacity.toFixed(3);
      panel.style.transform = `translate3d(0, ${((1 - opacity) * (u > i ? -28 : 28)).toFixed(1)}px, 0)`;
    });

    renderer.render(scene, camera);

    // Appareil lent : on baisse la définition plutôt que la fluidité.
    if (elapsed < 200) samples.push(elapsed);
    if (samples.length === 50) {
      const average = samples.reduce((a, b) => a + b) / 50;
      samples.length = 0;
      if (average > 27 && ratio > 0.9) { ratio = Math.max(0.9, ratio * 0.8); renderer.setPixelRatio(ratio); resize(); }
    }
    schedule();
  }
  function schedule() {
    if (!frameId && onScreen && !document.hidden && !lost) frameId = requestAnimationFrame(render);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  // Rien n'est calculé quand le voyage est hors de l'écran ou l'onglet masqué.
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; last = 0; schedule(); }).observe(section);
  document.addEventListener('visibilitychange', () => { last = 0; schedule(); });
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    panels.forEach(panel => { panel.style.opacity = ''; panel.style.transform = ''; });
    onLost();
  });
  schedule();
}
