// Les objets du voyage, modelés à partir des vrais visuels (textures : scripts/prepare-3d.py).
// Chaque fabrique renvoie { group, width, update({ show, exit, time, px, py }) } ; « width » sert à cadrer sur mobile.
import * as THREE from '../vendor/three.module.min.js';
import letterData from './letters.js';
import { clamp, mix, smooth } from './timeline.js';

const BORDEAUX = 0x7d1a30;
const SHADOW = mesh => { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r)
    .lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    .lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r)
    .lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Coordonnées de texture 0..1 pour une forme plate centrée.
function planarUv(geometry, w, h) {
  const p = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return geometry;
}

// ---------- 0. Lettres CABD ----------

function letterShapes({ path }) {
  const shape = new THREE.ShapePath();
  for (const [op, args] of path) {
    if (op === 'moveTo') shape.moveTo(...args[0]);
    else if (op === 'lineTo') shape.lineTo(...args[0]);
    else if (op === 'qCurveTo') {
      // TrueType : entre deux points de contrôle, le point d'ancrage implicite est leur milieu.
      const end = args[args.length - 1], controls = args.slice(0, -1);
      controls.forEach((c, i) => {
        const next = controls[i + 1];
        const to = next ? [(c[0] + next[0]) / 2, (c[1] + next[1]) / 2] : end;
        shape.quadraticCurveTo(c[0], c[1], to[0], to[1]);
      });
    }
  }
  return shape.toShapes(false);
}

export function makeLetters() {
  const group = new THREE.Group();
  const face = new THREE.MeshPhysicalMaterial({ color: 0xf1ede9, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const side = new THREE.MeshPhysicalMaterial({ color: BORDEAUX, roughness: 0.3, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const total = letterData.letters.reduce((sum, l) => sum + l.advance, 0);
  const scale = 5 / total;
  let cursor = 0;
  const letters = letterData.letters.map((letter, i) => {
    const geometry = new THREE.ExtrudeGeometry(letterShapes(letter), { depth: 190, bevelEnabled: true, bevelThickness: 10, bevelSize: 7, bevelSegments: 4, curveSegments: 18 });
    geometry.translate(-letter.advance / 2, -350, -95);
    geometry.scale(scale, scale, scale);
    const mesh = SHADOW(new THREE.Mesh(geometry, [face, side]));
    const x = (cursor + letter.advance / 2 - total / 2) * scale;
    cursor += letter.advance;
    group.add(mesh);
    return { mesh, x, dir: i < 2 ? -1 : 1, i };
  });
  return {
    group, width: 5,
    update({ exit, time, px, py, intro }) {
      for (const { mesh, x, dir, i } of letters) {
        const enter = smooth(intro * 1.7 - i * 0.18);
        const away = exit * exit;
        // Les lettres s'écartent comme un rideau et la caméra passe au milieu.
        mesh.position.set(x + dir * (away * 4.2 + exit * 0.5), (1 - enter) * -0.7 + Math.sin(time * 0.6 + i) * 0.025, exit * 1.2);
        mesh.rotation.set(py * 0.12, mix(-1.2, (1.5 - i) * -0.05 + Math.sin(time * 0.45 + i * 0.35) * 0.1, enter) + px * 0.32 + dir * exit * 1.1, 0);
      }
    }
  };
}

// ---------- 1. Sachet Café Touba KhelCom ----------

// Contour relevé sur la photo, en fraction du recadrage 900 × 1500 (y vers le bas).
const Y = 1666, X = 1000;
const LEFT = [[45, 109], [120, 102], [200, 100], [260, 92], [340, 94], [440, 90], [560, 88], [660, 78], [760, 68], [880, 61], [980, 60], [1060, 71], [1140, 75], [1200, 59], [1250, 52], [1330, 55], [1400, 65], [1480, 82], [1530, 114]];
const RIGHT = [[45, 827], [120, 828], [200, 829], [260, 831], [340, 838], [440, 846], [560, 852], [660, 857], [760, 858], [860, 854], [960, 855], [1020, 862], [1080, 869], [1160, 872], [1270, 876], [1320, 872], [1380, 864], [1440, 858], [1500, 842], [1530, 830]];
const TOP = [[0, 47], [0.2, 57], [0.27, 80], [0.31, 82], [0.4, 67], [0.6, 61], [0.68, 58], [0.75, 51], [1, 49]];
const BOTTOM = 1528;

function lookup(table, key) {
  for (let i = 1; i < table.length; i++) {
    const [a, va] = table[i - 1], [b, vb] = table[i];
    if (key <= b) return mix(va, vb, clamp((key - a) / (b - a)));
  }
  return table[table.length - 1][1];
}

function pouchHalf(front) {
  const NX = 44, NY = 64, unit = 2.95 / (BOTTOM - 47);
  const position = [], uv = [], index = [];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const s = i / NX, t = j / NY;
      const y = mix(lookup(TOP, s), BOTTOM, t);
      const x = mix(lookup(LEFT, y), lookup(RIGHT, y), s);
      // Volume : soudure plate en haut, ventre plein, bords arrondis.
      const belly = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * s - 1), 3.2)), 0.55);
      const height = smooth((t - 0.045) / 0.42) * (1 - 0.16 * smooth((t - 0.86) / 0.14));
      const z = (0.012 + 0.36 * height) * belly;
      position.push((x - 468) * unit, (788 - y) * unit, front ? z : -z);
      uv.push(x / X, 1 - y / Y);
    }
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    if (front) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function coffeeBeans(count) {
  const geometry = new THREE.SphereGeometry(1, 20, 14);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const groove = z > 0 ? 0.42 * Math.exp(-x * x * 60) * z : 0;
    p.setXYZ(i, x * 0.72, y, (z > 0 ? z * 0.42 : z * 0.62) - groove);
  }
  geometry.computeVertexNormals();
  const mesh = SHADOW(new THREE.InstancedMesh(geometry, new THREE.MeshPhysicalMaterial({ color: 0x3a1c0e, roughness: 0.42, clearcoat: 0.35 }), count));
  const m = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996, r = 0.75 + ((i * 37) % 23) / 23 * 1.05;
    m.position.set(Math.cos(a) * r, -1.47, Math.sin(a) * r * 0.7 + 0.25);
    m.rotation.set(-Math.PI / 2 + ((i * 13) % 7 - 3) * 0.12, ((i * 29) % 9 - 4) * 0.1, i * 1.7);
    m.scale.setScalar(0.075 + ((i * 7) % 5) * 0.005);
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  }
  return mesh;
}

export function makePouch(load) {
  const group = new THREE.Group(), bag = new THREE.Group();
  const film = { roughness: 0.42, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.35 };
  bag.add(
    SHADOW(new THREE.Mesh(pouchHalf(true), new THREE.MeshPhysicalMaterial({ ...film, map: load('khelcom') }))),
    SHADOW(new THREE.Mesh(pouchHalf(false), new THREE.MeshPhysicalMaterial({ ...film, color: 0x2c2018 })))
  );
  group.add(bag, coffeeBeans(34));
  return {
    group, width: 2.1,
    update({ show, time, px, py }) {
      bag.rotation.set(py * 0.08, mix(-1.05, 0.62, smooth(show)) + px * 0.3, Math.sin(time * 0.5) * 0.012);
      bag.position.y = 0.04 + Math.sin(time * 0.8) * 0.025;
    }
  };
}

// ---------- 2. Cartes Ndiaye Global Services ----------

export function makeCards(load) {
  const group = new THREE.Group();
  const W = 2.3, H = 1.488, D = 0.026;
  const face = planarUv(new THREE.ShapeGeometry(roundedRect(W, H, 0.05), 6), W, H);
  const body = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.05), { depth: D, bevelEnabled: false, curveSegments: 6 });
  const paper = new THREE.MeshPhysicalMaterial({ color: 0xdedede, map: load('ngs-carte'), roughness: 0.85 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x24399a, roughness: 0.5 });
  const cards = [[0.12, 0.42, 0.35, 0.1], [-0.18, -0.55, -0.25, -0.14], [0.25, -1.18, -1.05, 0.2]].map(([x, y, z, roll], i) => {
    const card = new THREE.Group();
    const front = SHADOW(new THREE.Mesh(face, paper));
    front.position.z = D + 0.001;
    card.add(SHADOW(new THREE.Mesh(body, edge)), front);
    group.add(card);
    return { card, x, y, z, roll, i };
  });
  return {
    group, width: 2.6,
    update({ show, time, px, py }) {
      const s = smooth(show);
      for (const { card, x, y, z, roll, i } of cards) {
        card.position.set(x, y + mix(1.1 * (i + 1), 0, s) + Math.sin(time * 0.7 + i * 1.6) * 0.035, z);
        card.rotation.set(mix(-0.9, -0.16, s) + py * 0.14, mix(-0.75, 0.3 - i * 0.12, s) + px * 0.32, roll * mix(2.2, 0.6, s));
      }
    }
  };
}

// ---------- 3. Brochure SETRANS ----------

export function makeBrochure(load) {
  const group = new THREE.Group(), book = new THREE.Group();
  const W = 1.42, H = 1.971, N = 24;
  const sheet = { roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.4 };
  // Une page qui part de la reliure (x = 0) et se courbe légèrement.
  const page = (name, back) => {
    const geometry = new THREE.PlaneGeometry(W, H, N, 1).translate(W / 2, 0, 0);
    const uv = geometry.attributes.uv;
    if (back) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const mesh = SHADOW(new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ ...sheet, map: load(name), side: back ? THREE.BackSide : THREE.FrontSide })));
    mesh.position.z = back ? -0.006 : 0.006;
    return mesh;
  };
  const bend = (mesh, amount) => {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, amount * Math.sin(Math.PI * p.getX(i) / W));
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  const cover = new THREE.Group(), base = new THREE.Group();
  cover.add(page('setrans-couverture', false), page('setrans-gauche', true));
  base.add(page('setrans-droite', false), page('setrans-dos', true));
  cover.position.z = 0.016;
  book.add(cover, base);
  group.add(book);
  let lastBend = -1;
  return {
    group, width: 2.9,
    update({ show, time, px, py }) {
      const open = smooth((show - 0.34) / 0.4);
      cover.rotation.y = -Math.PI * 0.9 * open;
      base.rotation.y = -0.06 * open;
      const curve = Math.sin(open * Math.PI) * 0.16 + open * 0.05;
      if (Math.abs(curve - lastBend) > 0.0005) {
        cover.children.forEach(m => bend(m, -curve));
        base.children.forEach(m => bend(m, curve * 0.5));
        lastBend = curve;
      }
      book.position.set(mix(-W / 2, 0, open), 0.02 + Math.sin(time * 0.7) * 0.025, 0);
      book.rotation.set(-0.1 + py * 0.1, mix(0.55, 0.04, smooth(show)) + px * 0.25, mix(0.09, 0.015, open));
    }
  };
}

// ---------- 4. Affiche Barcelone en abribus ----------

export function makeShelter(load) {
  const group = new THREE.Group(), stand = new THREE.Group();
  const W = 1.62, H = 2.315;
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x2b2b30, metalness: 0.7, roughness: 0.36, clearcoat: 0.5 });
  const frame = roundedRect(W + 0.3, H + 0.3, 0.1);
  const caisson = SHADOW(new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 10 }), metal));
  caisson.position.z = -0.23;
  // L'affiche est rétroéclairée : elle garde ses couleurs quelle que soit la lumière du studio.
  const texture = load('barcelone');
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texture, color: 0xffffff }));
  poster.position.z = 0.004;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, H + 0.1), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.06, transparent: true, opacity: 0.1, clearcoat: 1 }));
  glass.position.z = 0.02;
  const foot = SHADOW(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 0.17), metal));
  foot.position.set(0, -H / 2 - 0.34, -0.12);
  const plate = SHADOW(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.03, 0.42), metal));
  plate.position.set(0, -H / 2 - 0.555, -0.12);
  const glow = new THREE.PointLight(0xe8f2f6, 5, 5, 2);
  glow.position.set(0, -0.3, 1.1);
  stand.add(caisson, poster, glass, foot, plate, glow);
  stand.position.y = 0.19;
  group.add(stand);
  return {
    group, width: 2.0,
    update({ show, px }) { stand.rotation.y = mix(1.05, -0.2, smooth(show)) + px * 0.22; }
  };
}

// ---------- 5. Galerie : un couloir de réalisations ----------

export function makeGallery(sources, loadUrl, half) {
  const group = new THREE.Group();
  const back = new THREE.MeshStandardMaterial({ color: 0x1b191b, roughness: 0.6 });
  const items = sources.map((src, i) => {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) % 2, column = Math.floor(i / 4);
    const panel = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.04), back);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x151315 }));
    art.position.z = 0.022;
    panel.add(board, art);
    panel.position.set(side * half, row ? -0.72 : 0.92, 1.4 - column * 1.95 - row * 0.5);
    panel.rotation.y = -side * 1.12;
    const fit = (w, h) => {
      const k = 1.5 / Math.max(w, h);
      art.scale.set(w * k, h * k, 1);
      board.scale.set(w * k + 0.05, h * k + 0.05, 1);
    };
    fit(4, 5);
    group.add(panel);
    return { src, art, fit, panel, y: panel.position.y, i };
  });
  let started = false;
  return {
    group, width: 0,
    start() {
      if (started) return;
      started = true;
      for (const { src, art, fit } of items) loadUrl(src, texture => {
        art.material.map = texture;
        art.material.color.set(0xd2d2d2);
        art.material.needsUpdate = true;
        fit(texture.image.width, texture.image.height);
      });
    },
    update({ time }) { for (const { panel, y, i } of items) panel.position.y = y + Math.sin(time * 0.5 + i) * 0.02; }
  };
}
