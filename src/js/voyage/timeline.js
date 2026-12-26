// Calcul pur du voyage : « u » est l'avancée du défilement en chapitres (1.5 = moitié du 2e chapitre).
// Chaque chapitre commence par un arrêt devant l'objet, puis la caméra part vers le suivant.
export const DWELL = 0.4;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = t => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;

// Position de la caméra entre deux arrêts : entière pendant l'arrêt, sans jamais dépasser le dernier.
export function cameraStop(u, count) {
  const last = count - 1;
  const x = clamp(u, 0, last);
  const index = Math.floor(x);
  return index >= last ? last : index + smooth((x - index - DWELL) / (1 - DWELL));
}

// Vie d'un objet : « show » va de 0 (il arrive) à 1 (la caméra repart), « exit » de 0 à 1 quand elle le dépasse.
export function objectLife(u, i) {
  return { show: clamp((u - (i - 0.45)) / 0.95), exit: smooth((u - i - DWELL) / 0.45) };
}

// Opacité du texte : pleine pendant l'arrêt, nulle pendant le trajet. Le premier et le dernier restent à leur bord.
export function textOpacity(u, i, count) {
  const enter = i === 0 ? 1 : smooth((u - (i - 0.22)) / 0.2);
  const leave = i === count - 1 ? 1 : 1 - smooth((u - i - 0.36) / 0.2);
  return Math.min(enter, leave);
}
