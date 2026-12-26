import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraStop, objectLife, textOpacity, DWELL } from '../src/js/voyage/timeline.js';

const COUNT = 6;

test("la caméra s'arrête devant chaque objet", () => {
  for (let i = 0; i < COUNT; i++) {
    assert.equal(cameraStop(i, COUNT), i);
    assert.equal(cameraStop(i + DWELL * 0.9, COUNT), i);
  }
});
test('la caméra ne recule jamais et ne sort pas du voyage', () => {
  let previous = -1;
  for (let u = -1; u < 8; u += 0.01) {
    const p = cameraStop(u, COUNT);
    assert.ok(p >= previous && p >= 0 && p <= COUNT - 1);
    previous = p;
  }
});
test("un objet est entier à son arrêt et parti avant le suivant", () => {
  assert.equal(objectLife(2, 2).exit, 0);
  assert.equal(objectLife(3, 2).exit, 1);
  assert.equal(objectLife(0, 2).show, 0);
});
test('jamais deux textes lisibles en même temps, toujours un à chaque arrêt', () => {
  for (let u = 0; u <= COUNT; u += 0.01) {
    const visible = Array.from({ length: COUNT }, (_, i) => textOpacity(u, i, COUNT)).filter(o => o > 0.01);
    assert.ok(visible.length <= 1, `u=${u}`);
  }
  for (let i = 0; i < COUNT; i++) assert.equal(textOpacity(i + 0.1, i, COUNT), 1);
});
