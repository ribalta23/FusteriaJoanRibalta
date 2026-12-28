// node --test "tests/*.test.js"
import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/editor/geometria.js';

const linia = (x1, y1, x2, y2) => ({ id: g.nouId(), tipo: 'linea', capa: 'c', x1, y1, x2, y2 });
const rect = (x, y, w, h) => ({ id: g.nouId(), tipo: 'rect', capa: 'c', x, y, w, h });
const cercle = (cx, cy, r) => ({ id: g.nouId(), tipo: 'circulo', capa: 'c', cx, cy, r });
const cota = (x1, y1, x2, y2, dir, desp) => ({ id: g.nouId(), tipo: 'cota', capa: 'c', x1, y1, x2, y2, dir, desp });
const coords = (l) => [l.x1, l.y1, l.x2, l.y2];
const senseResultat = () => null;

test('retallar treu només el tros clicat entre dos talls', () => {
  const talls = [linia(100, -50, 100, 50), linia(200, -50, 200, 50)].flatMap((e) => g.primitives(e));
  assert.deepEqual(g.retalla(linia(0, 0, 300, 0), { x: 150, y: 0 }, talls).map(coords), [[0, 0, 100, 0], [200, 0, 300, 0]]);
  assert.deepEqual(g.retalla(linia(0, 0, 300, 0), { x: 20, y: 0 }, talls).map(coords), [[100, 0, 300, 0]]);
  assert.equal(g.retalla(linia(0, 10, 50, 10), { x: 20, y: 10 }, talls), null);
});

test('retallar un rectangle el separa en línies', () => {
  const talls = [linia(40, -10, 40, 110), linia(60, -10, 60, 110)].flatMap((e) => g.primitives(e));
  const r = g.retalla(rect(0, 0, 100, 100), { x: 50, y: 0 }, talls);
  assert.equal(r.length, 5);
});

test('retallar amb un cercle', () => {
  const r = g.retalla(linia(-100, 0, 100, 0), { x: 0, y: 0 }, g.primitives(cercle(0, 0, 30)));
  assert.deepEqual(r.map(coords), [[-100, 0, -30, 0], [30, 0, 100, 0]]);
});

test('equidistància cap al costat del cursor', () => {
  assert.deepEqual(coords(g.equidistant(linia(0, 0, 100, 0), 19, { x: 50, y: 5 })), [0, 19, 100, 19]);
  assert.deepEqual(coords(g.equidistant(linia(0, 0, 100, 0), 19, { x: 50, y: -5 })), [0, -19, 100, -19]);
  const dins = g.equidistant(rect(0, 0, 100, 60), 10, { x: 50, y: 30 });
  assert.deepEqual([dins.x, dins.y, dins.w, dins.h], [10, 10, 80, 40]);
  assert.equal(g.equidistant(rect(0, 0, 100, 60), 30, { x: 50, y: 30 }), null);
});

test('ajust: extrem guanya, després intersecció, mig i sobre la línia', () => {
  const es = [linia(0, 0, 100, 0), linia(30, -20, 30, 20)];
  const a = (x, y) => g.ajustaAObjectes({ x, y }, 5, es, senseResultat);
  assert.deepEqual(a(2, 1), { x: 0, y: 0, tipus: 'extrem' });
  assert.equal(a(51, 1).tipus, 'mig');
  assert.equal(a(75, 2).tipus, 'sobre');
  assert.deepEqual([a(31, 2).x, a(31, 2).y], [30, 0]);
  assert.equal(a(75, 20), null);
});

test('girar quatre vegades torna al lloc, també les cotes', () => {
  const f = g.gira90({ x: 50, y: 20 });
  for (const e of [linia(0, 0, 100, 30), rect(0, 0, 100, 40), cota(0, 0, 100, 40, 'h', -30), cota(0, 0, 100, 40, 'a', 25)]) {
    let r = e;
    for (let i = 0; i < 4; i++) r = g.transforma(r, f, true);
    assert.deepEqual(r, e);
  }
  const v = g.transforma(cota(0, 0, 100, 40, 'h', -30), f, true);
  assert.equal(v.dir, 'v');
  assert.equal(g.liniaCota(v).valor, 100);
});

test('mirall doble torna al lloc', () => {
  const f = g.mirallH({ x: 10, y: 0 });
  const e = cota(0, 0, 100, 40, 'a', 25);
  assert.deepEqual(g.transforma(g.transforma(e, f, false), f, false), e);
});

test('cotes: valor i direcció segons el cursor', () => {
  assert.equal(g.liniaCota(cota(0, 0, 30, 40, 'a', 10)).valor, 50);
  assert.equal(g.dirCota({ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 15, y: 90 }), 'h');
  assert.equal(g.dirCota({ x: 0, y: 0 }, { x: 30, y: 40 }, { x: -50, y: 20 }), 'v');
  assert.equal(g.dirCota({ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 10, y: 25 }), 'a');
});

test('selecció per finestra i creuant', () => {
  const l = linia(0, 0, 100, 0);
  const f = { x1: 50, y1: -10, x2: 120, y2: 10 };
  assert.equal(g.dinsFinestra(l, f, false), false);
  assert.equal(g.dinsFinestra(l, f, true), true);
  assert.equal(g.dinsFinestra(cercle(85, 0, 200), f, true), false); // la finestra cau dins, sense tocar-lo
});

test('nanses de rectangle: només es mou el costat agafat', () => {
  const r = rect(0, 0, 100, 60);
  const k = (id, x, y) => { const e = g.aplicaNansa(r, id, { x, y }); return [e.x, e.y, e.w, e.h]; };
  assert.deepEqual(k('ne', 150, 80), [0, 0, 150, 80]);
  assert.deepEqual(k('o', 20, 999), [20, 0, 80, 60]);
  assert.deepEqual(k('s', 999, -10), [0, -10, 100, 70]);
  assert.deepEqual(k('no', -10, 70), [-10, 0, 110, 70]);
  assert.deepEqual(k('e', -50, 0), [-50, 0, 50, 60]); // es pot creuar
});

const armari = (modulos) => ({
  id: 'a', tipo: 'armario', capa: 'c', x: 1000, y: 0, vista: 'interior', cotas: true,
  parametros: { ancho: 1857, alto: 2200, fondo: 600, zocalo: 80, modulos, reglas: { grosor_casco: 19 } },
});
const m = (ancho, extra = {}) => ({ ancho, puertas: 0, baldas: 0, cajones: 0, barra: false, posiciones_baldas: null, ...extra });

test('armari: amplada per la dreta i per l’esquerra', () => {
  const a = armari([m(null)]);
  assert.equal(g.aplicaNansa(a, 'dreta', { x: 3000, y: 0 }, null).parametros.ancho, 2000);
  const e = g.aplicaNansa(a, 'esquerra', { x: 857, y: 0 }, null);
  assert.deepEqual([e.x, e.parametros.ancho], [857, 2000]);
  assert.equal(g.aplicaNansa(a, 'dreta', { x: 0, y: 0 }, null).parametros.ancho, 300);
});

test('armari: moure una divisòria deixa sempre un mòdul automàtic', () => {
  const res = { modulos: [{ num: 1, x: 19, ancho: 900, y_contenido: 99, baldas: [] }, { num: 2, x: 938, ancho: 900, y_contenido: 99, baldas: [] }] };
  const e = g.aplicaNansa(armari([m(null), m(null)]), 'div-1', { x: 1000 + 19 + 600 + 9.5, y: 0 }, res);
  assert.deepEqual(e.parametros.modulos.map((q) => q.ancho), [600, null]);
  const limit = g.aplicaNansa(armari([m(null), m(null)]), 'div-1', { x: 0, y: 0 }, res);
  assert.equal(limit.parametros.modulos[0].ancho, 150);
});

test('armari: un prestatge no travessa els veïns', () => {
  const res = { modulos: [{ num: 1, x: 19, ancho: 1819, y_contenido: 99, baldas: [500, 1000] }] };
  const a = armari([m(null, { baldas: 2 })]);
  const p = (y) => g.aplicaNansa(a, 'balda-1-0', { x: 0, y }, res).parametros.modulos[0].posiciones_baldas;
  assert.deepEqual(p(700 + 9.5), [601, 901]);
  assert.deepEqual(p(5000), [1000 - 19 - 50 - 99, 901]);
  assert.deepEqual(p(0), [50, 901]);
});
