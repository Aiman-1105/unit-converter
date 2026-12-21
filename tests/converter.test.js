// Run with: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/converter.js');

const close = (a, b, rel = 1e-11) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel + 1e-300, `${a} ≉ ${b}`);

// Independent reference values from the official definitions (NIST SP 811).
const reference = {
  mass:     { lb: 0.45359237, oz: 0.45359237 / 16, st: 0.45359237 * 14, ozt: 0.45359237 * 480 / 7000, dwt: 0.45359237 * 24 / 7000, ct: 0.0002, t: 1000, g: 0.001, mg: 1e-6 },
  length:   { in: 0.0254, ft: 0.0254 * 12, yd: 0.0254 * 36, mi: 0.0254 * 63360, km: 1000, cm: 0.01, mm: 0.001 },
  force:    { kgf: 9.80665, tf: 9806.65, lbf: 0.45359237 * 9.80665, klbf: 453.59237 * 9.80665, kN: 1000 },
  pressure: { psi: (0.45359237 * 9.80665) / (0.0254 ** 2), bar: 1e5, mbar: 100, atm: 101325, kgfcm2: 98066.5, mmHg: 133.322387415, kPa: 1000, MPa: 1e6 },
  volume:   { L: 0.001, mL: 1e-6, galUS: 231 * 0.0254 ** 3, galUK: 0.00454609, flozUS: (231 * 0.0254 ** 3) / 128, ft3: 0.3048 ** 3, in3: 0.0254 ** 3 },
  area:     { ft2: 0.3048 ** 2, in2: 0.0254 ** 2, yd2: 0.9144 ** 2, ac: 43560 * 0.3048 ** 2, ha: 1e4, km2: 1e6, cm2: 1e-4, mm2: 1e-6 }
};

test('every linear factor matches its definition', () => {
  for (const [cat, units] of Object.entries(reference)) {
    for (const [key, factor] of Object.entries(units)) close(C.categories[cat].list[key].factor, factor);
  }
});

test('every unit pair converts correctly and round-trips', () => {
  for (const [catKey, cat] of Object.entries(C.categories)) {
    const keys = Object.keys(cat.list);
    for (const a of keys) for (const b of keys) {
      for (const v of [0, 1, 2.5, 1234.5678]) {
        const there = C.convert(catKey, v, a, b);
        assert.ok(!there.error, `${catKey} ${a}->${b}`);
        if (!cat.list[a].toBase) close(there.value, (v * cat.list[a].factor) / cat.list[b].factor);
        const back = C.convert(catKey, there.value, b, a).value;
        // Results are kept to 12 significant digits, so allow that much on the way back.
        if (v !== 0) assert.ok(Math.abs(back - v) <= (Math.abs(v) + (cat.list[a].toBase ? 500 : 0)) * 1e-11, `${catKey} ${a}->${b}->${a}: ${back} vs ${v}`);
      }
    }
  }
});

test('known values', () => {
  assert.equal(C.convert('mass', 1, 'kg', 'lb').value, 2.20462262185);
  assert.equal(C.convert('length', 1, 'ft', 'in').value, 12);
  assert.equal(C.convert('length', 1, 'mi', 'km').value, 1.609344);
  assert.equal(C.convert('force', 1, 'kgf', 'N').value, 9.80665);
  assert.equal(C.convert('pressure', 1, 'bar', 'psi').value, 14.503773773);
  assert.equal(C.convert('pressure', 1, 'atm', 'mmHg').value, 759.999891726); // 760 torr; mmHg is defined slightly differently
  assert.equal(C.convert('volume', 1, 'galUS', 'L').value, 3.785411784);
  assert.equal(C.convert('area', 1, 'ac', 'ft2').value, 43560);
  assert.equal(C.convert('area', 1, 'ha', 'm2').value, 10000);
});

test('temperature', () => {
  assert.equal(C.convert('temperature', 0, 'C', 'F').value, 32);
  assert.equal(C.convert('temperature', 100, 'C', 'F').value, 212);
  assert.equal(C.convert('temperature', -40, 'F', 'C').value, -40);
  assert.equal(C.convert('temperature', 0, 'K', 'C').value, -273.15);
  assert.equal(C.convert('temperature', 98.6, 'F', 'C').value, 37);
  assert.equal(C.convert('temperature', -459.67, 'F', 'K').value, 0);
  assert.ok(C.convert('temperature', -274, 'C', 'K').error);
  assert.ok(C.convert('temperature', -1, 'K', 'C').error);
});

test('input parsing', () => {
  assert.deepEqual(C.parseAmount('12.5'), { value: 12.5 });
  assert.deepEqual(C.parseAmount(' 3 '), { value: 3 });
  assert.ok(C.parseAmount('').error);
  assert.ok(C.parseAmount('abc').error);
  assert.ok(C.parseAmount('1e400').error);
  assert.ok(C.parseAmount('-1').error);
  assert.deepEqual(C.parseAmount('-1', { allowNegative: true }), { value: -1 });
});

test('scale divisions', () => {
  assert.deepEqual(C.scaleDivisions(30, 'kg', 10, 'g'), { divisions: 3000, stepPercent: 0.0333333333333 });
  assert.equal(C.scaleDivisions(6000, 'g', 0.1, 'g').divisions, 60000);
  assert.ok(C.scaleDivisions(0, 'kg', 1, 'g').error);
  assert.ok(C.scaleDivisions(1, 'kg', 0, 'g').error);
  assert.ok(C.scaleDivisions(1, 'kg', 1000, 'g').error, 'readability equal to capacity');
  assert.ok(C.scaleDivisions(1, 'kg', 2, 'kg').error);
});

test('number formatting', () => {
  const f = (n, d) => C.formatNumber(n, d).display;
  assert.equal(f(1000000), '1,000,000');
  assert.equal(f(2.20462262185), '2.20462262185');
  assert.equal(f(1e-9), '1 × 10⁻⁹');
  assert.equal(f(1.5e20), '1.5 × 10²⁰');
  assert.equal(f(0), '0');
  assert.equal(f(-40), '-40');
  assert.equal(f(2.20462262185, 2), '2.20');
  assert.equal(f(1234.5, 0), '1,235');
  assert.equal(f(0.0001, 2), '0.0001', 'never rounds a real value to 0');
  assert.equal(f(0.125, 0), '0.125');
  assert.equal(f(1.005, 2), '1.01');
  assert.equal(C.formatNumber(2.20462262185, 3).plain, '2.205');
  assert.equal(C.formatNumber(1e-9).plain, '1e-9');
  for (const n of [1.005, 2.675, 0.125, 1234.5678, 0.045]) for (const d of [0, 2, 3, 4]) {
    assert.equal(C.formatNumber(n, d).display.replace(/,/g, ''), C.formatNumber(n, d).plain, `${n} at ${d} dp`);
  }
});

test('history keeps the newest 15 and skips repeats', () => {
  let h = [];
  for (let i = 1; i <= 20; i++) h = C.addToHistory(h, { key: String(i) });
  assert.equal(h.length, C.HISTORY_LIMIT);
  assert.equal(C.HISTORY_LIMIT, 15);
  assert.equal(h[0].key, '20');
  assert.equal(h[14].key, '6');
  assert.equal(C.addToHistory(h, { key: '20' }).length, 15);
  assert.equal(C.addToHistory(h, { key: '20' })[1].key, '19');
  assert.deepEqual(C.addToHistory(null, { key: 'a' }), [{ key: 'a' }]);
});
