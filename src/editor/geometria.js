// Geometria pura de l'editor: sense Vue ni DOM. Mides en mm, eix Y cap amunt.
// Les entitats són immutables: cada operació en retorna una de nova.

export const nouId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const net = (v) => Math.round(v * 100) / 100; // treu el soroll de coma flotant
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pt = (x, y) => ({ x, y });
const seg = (x1, y1, x2, y2) => ({ t: 'seg', a: pt(x1, y1), b: pt(x2, y2) });

// ---- Armaris ----

export function midaArmari(e) {
  const p = e.parametros;
  if (e.vista === 'planta') return { w: p.ancho, h: p.fondo };
  if (e.vista.startsWith('seccion')) return { w: p.fondo, h: p.alto };
  return { w: p.ancho, h: p.alto };
}

/** Vista del resultat que toca dibuixar; si la triada ja no existeix, l'interior. */
export function vistaArmari(e, resultat) {
  if (!resultat) return null;
  return resultat.vistas.find((v) => v.id === e.vista) || resultat.vistas.find((v) => v.id === 'interior');
}

// ---- Primitives, caixes i cotes ----

const cachePrimitives = new WeakMap();

/** Segments i cercles d'una entitat, per seleccionar, ajustar i retallar. */
export function primitives(e, resultat = null) {
  const desada = cachePrimitives.get(e);
  if (desada && desada.resultat === resultat) return desada.llista;
  const llista = calculaPrimitives(e, resultat);
  cachePrimitives.set(e, { resultat, llista });
  return llista;
}

const segmentsRect = (x1, y1, x2, y2) => [
  seg(x1, y1, x2, y1), seg(x2, y1, x2, y2), seg(x2, y2, x1, y2), seg(x1, y2, x1, y1),
];

function calculaPrimitives(e, resultat) {
  if (e.tipo === 'linea') return [seg(e.x1, e.y1, e.x2, e.y2)];
  if (e.tipo === 'rect') return segmentsRect(e.x, e.y, e.x + e.w, e.y + e.h);
  if (e.tipo === 'circulo') return [{ t: 'cercle', c: pt(e.cx, e.cy), r: e.r }];
  if (e.tipo === 'armario') {
    const vista = vistaArmari(e, resultat);
    if (!vista) {
      const { w, h } = midaArmari(e);
      return segmentsRect(e.x, e.y, e.x + w, e.y + h);
    }
    return vista.entidades.flatMap((v) => {
      if (v.tipo === 'rect') return segmentsRect(e.x + v.x1, e.y + v.y1, e.x + v.x2, e.y + v.y2);
      if (v.tipo === 'linea' && v.capa !== 'apertura') return [seg(e.x + v.x1, e.y + v.y1, e.x + v.x2, e.y + v.y2)];
      if (v.tipo === 'circulo') return [{ t: 'cercle', c: pt(e.x + v.x1, e.y + v.y1), r: v.r }];
      return [];
    });
  }
  return [];
}

export function caixa(e) {
  switch (e.tipo) {
    case 'linea': return caixaPunts([pt(e.x1, e.y1), pt(e.x2, e.y2)]);
    case 'rect': return { x1: e.x, y1: e.y, x2: e.x + e.w, y2: e.y + e.h };
    case 'circulo': return { x1: e.cx - e.r, y1: e.cy - e.r, x2: e.cx + e.r, y2: e.cy + e.r };
    case 'texto': return { x1: e.x, y1: e.y, x2: e.x + e.alto * 0.58 * e.texto.length, y2: e.y + e.alto };
    case 'cota': {
      const c = liniaCota(e);
      return caixaPunts([pt(e.x1, e.y1), pt(e.x2, e.y2), c.a, c.b]);
    }
    default: {
      const { w, h } = midaArmari(e);
      return { x1: e.x, y1: e.y, x2: e.x + w, y2: e.y + h };
    }
  }
}

export function caixaPunts(punts) {
  const xs = punts.map((p) => p.x);
  const ys = punts.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

export function caixaTotal(entitats) {
  if (!entitats.length) return null;
  return entitats.map(caixa).reduce((a, b) => ({
    x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2),
  }));
}

function normal(p1, p2) {
  const l = dist(p1, p2) || 1;
  return pt(-(p2.y - p1.y) / l, (p2.x - p1.x) / l);
}

/** Extrems de la línia de cota i valor mesurat. */
export function liniaCota(e) {
  const p1 = pt(e.x1, e.y1);
  const p2 = pt(e.x2, e.y2);
  if (e.dir === 'h') return { a: pt(p1.x, p1.y + e.desp), b: pt(p2.x, p1.y + e.desp), valor: Math.abs(p2.x - p1.x) };
  if (e.dir === 'v') return { a: pt(p1.x + e.desp, p1.y), b: pt(p1.x + e.desp, p2.y), valor: Math.abs(p2.y - p1.y) };
  const n = normal(p1, p2);
  return {
    a: pt(p1.x + n.x * e.desp, p1.y + n.y * e.desp),
    b: pt(p2.x + n.x * e.desp, p2.y + n.y * e.desp),
    valor: dist(p1, p2),
  };
}

export function despCota(dir, p1, p2, q) {
  if (dir === 'h') return net(q.y - p1.y);
  if (dir === 'v') return net(q.x - p1.x);
  const n = normal(p1, p2);
  return net((q.x - p1.x) * n.x + (q.y - p1.y) * n.y);
}

/** Tria cota horitzontal, vertical o alineada segons cap on s'estira el cursor. */
export function dirCota(p1, p2, q) {
  if (Math.abs(p1.y - p2.y) < 0.01) return 'h';
  if (Math.abs(p1.x - p2.x) < 0.01) return 'v';
  const dinsX = q.x >= Math.min(p1.x, p2.x) && q.x <= Math.max(p1.x, p2.x);
  const dinsY = q.y >= Math.min(p1.y, p2.y) && q.y <= Math.max(p1.y, p2.y);
  if (dinsX && !dinsY) return 'h';
  if (dinsY && !dinsX) return 'v';
  return 'a';
}

// ---- Distàncies i selecció ----

function paramProjeccio(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  return l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
}
const interpola = (a, b, t) => pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

function mesProper(prim, p) {
  if (prim.t === 'seg') return interpola(prim.a, prim.b, Math.max(0, Math.min(1, paramProjeccio(p, prim.a, prim.b))));
  const d = dist(p, prim.c) || 1;
  return pt(prim.c.x + ((p.x - prim.c.x) / d) * prim.r, prim.c.y + ((p.y - prim.c.y) / d) * prim.r);
}

const dins = (p, c, m = 0) => p.x >= c.x1 - m && p.x <= c.x2 + m && p.y >= c.y1 - m && p.y <= c.y2 + m;

/** Distància del punt a l'entitat, o Infinity si queda fora de la tolerància. */
export function distanciaA(e, p, tol, resultat) {
  if (e.tipo === 'armario' || e.tipo === 'texto') return dins(p, caixa(e), tol) ? tol * 0.99 : Infinity;
  if (e.tipo === 'cota') {
    const { a, b } = liniaCota(e);
    const d = dist(p, mesProper({ t: 'seg', a, b }, p));
    return d <= tol * 1.8 ? d : Infinity; // el número queda una mica per sobre de la línia
  }
  let millor = Infinity;
  for (const prim of primitives(e, resultat)) millor = Math.min(millor, dist(p, mesProper(prim, p)));
  return millor <= tol ? millor : Infinity;
}

function segmentTocaCaixa(s, c) {
  if (dins(s.a, c) || dins(s.b, c)) return true;
  return segmentsRect(c.x1, c.y1, c.x2, c.y2).some((v) => interseccions(s, v).length > 0);
}

/** Selecció per finestra: `creuant` agafa tot el que toca; si no, només el que hi cap sencer. */
export function dinsFinestra(e, c, creuant, resultat) {
  const k = caixa(e);
  if (k.x1 >= c.x1 && k.x2 <= c.x2 && k.y1 >= c.y1 && k.y2 <= c.y2) return true;
  if (!creuant) return false;
  if (e.tipo === 'texto') return k.x1 <= c.x2 && k.x2 >= c.x1 && k.y1 <= c.y2 && k.y2 >= c.y1;
  if (e.tipo === 'cota') {
    const { a, b } = liniaCota(e);
    return segmentTocaCaixa({ t: 'seg', a, b }, c);
  }
  return primitives(e, resultat).some((prim) => {
    if (prim.t === 'seg') return segmentTocaCaixa(prim, c);
    const proper = pt(Math.max(c.x1, Math.min(c.x2, prim.c.x)), Math.max(c.y1, Math.min(c.y2, prim.c.y)));
    const lluny = Math.max(...[pt(c.x1, c.y1), pt(c.x2, c.y1), pt(c.x1, c.y2), pt(c.x2, c.y2)].map((q) => dist(q, prim.c)));
    return dist(proper, prim.c) <= prim.r && lluny >= prim.r;
  });
}

// ---- Interseccions ----

export function interseccions(m, n) {
  if (m.t === 'cercle' && n.t === 'seg') return interseccions(n, m);
  if (m.t === 'seg' && n.t === 'seg') {
    const r = pt(m.b.x - m.a.x, m.b.y - m.a.y);
    const s = pt(n.b.x - n.a.x, n.b.y - n.a.y);
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < 1e-9) return [];
    const t = ((n.a.x - m.a.x) * s.y - (n.a.y - m.a.y) * s.x) / den;
    const u = ((n.a.x - m.a.x) * r.y - (n.a.y - m.a.y) * r.x) / den;
    const e = 1e-7;
    return t >= -e && t <= 1 + e && u >= -e && u <= 1 + e ? [interpola(m.a, m.b, t)] : [];
  }
  if (m.t === 'seg') {
    const d = pt(m.b.x - m.a.x, m.b.y - m.a.y);
    const f = pt(m.a.x - n.c.x, m.a.y - n.c.y);
    const A = d.x * d.x + d.y * d.y;
    const B = 2 * (f.x * d.x + f.y * d.y);
    const disc = B * B - 4 * A * (f.x * f.x + f.y * f.y - n.r * n.r);
    if (!A || disc < 0) return [];
    const q = Math.sqrt(disc);
    return [(-B - q) / (2 * A), (-B + q) / (2 * A)].filter((t) => t >= 0 && t <= 1).map((t) => interpola(m.a, m.b, t));
  }
  const d = dist(m.c, n.c);
  if (!d || d > m.r + n.r || d < Math.abs(m.r - n.r)) return [];
  const a = (m.r * m.r - n.r * n.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, m.r * m.r - a * a));
  const u = pt((n.c.x - m.c.x) / d, (n.c.y - m.c.y) / d);
  const base = pt(m.c.x + u.x * a, m.c.y + u.y * a);
  return [pt(base.x - u.y * h, base.y + u.x * h), pt(base.x + u.y * h, base.y - u.x * h)];
}

// ---- Ajust a objectes ----

/** Punt notable més proper al cursor dins de la tolerància, o null. */
export function ajustaAObjectes(p, tol, entitats, resultatDe) {
  let millor = null;
  // Un punt "sobre" la línia només compta si no hi ha cap punt notable a prop.
  const prova = (q, tipus, pes = 0) => {
    const d = dist(p, q);
    if (d <= tol && (!millor || d + pes < millor.cost)) millor = { x: q.x, y: q.y, tipus, cost: d + pes };
  };
  const properes = [];

  for (const e of entitats) {
    if (e.tipo === 'texto') continue;
    if (!dins(p, caixa(e), tol)) continue;
    if (e.tipo === 'cota') {
      prova(pt(e.x1, e.y1), 'extrem');
      prova(pt(e.x2, e.y2), 'extrem');
      continue;
    }
    for (const prim of primitives(e, resultatDe(e))) {
      const proper = mesProper(prim, p);
      if (prim.t === 'seg') {
        if (dist(p, proper) > tol) continue;
        properes.push(prim);
        prova(prim.a, 'extrem');
        prova(prim.b, 'extrem');
        prova(interpola(prim.a, prim.b, 0.5), 'mig', tol * 0.3);
      } else {
        prova(prim.c, 'centre');
        if (dist(p, proper) > tol) continue;
        properes.push(prim);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          prova(pt(prim.c.x + dx * prim.r, prim.c.y + dy * prim.r), 'quadrant');
        }
      }
      prova(proper, 'sobre', tol * 2);
    }
  }
  const llista = properes.slice(0, 40);
  llista.forEach((m, i) => llista.slice(i + 1).forEach((n) => interseccions(m, n).forEach((q) => prova(q, 'interseccio', tol * 0.05))));
  return millor && { x: millor.x, y: millor.y, tipus: millor.tipus };
}

// ---- Transformacions ----

export function mou(e, dx, dy) {
  const s = (v, d) => net(v + d);
  switch (e.tipo) {
    case 'linea':
    case 'cota': return { ...e, x1: s(e.x1, dx), y1: s(e.y1, dy), x2: s(e.x2, dx), y2: s(e.y2, dy) };
    case 'circulo': return { ...e, cx: s(e.cx, dx), cy: s(e.cy, dy) };
    default: return { ...e, x: s(e.x, dx), y: s(e.y, dy) };
  }
}

/** Aplica un gir de 90° o una simetria (f: punt -> punt). `gira` indica si s'intercanvien els eixos. */
export function transforma(e, f, gira) {
  if (e.tipo === 'linea' || e.tipo === 'cota') {
    const a = f(pt(e.x1, e.y1));
    const b = f(pt(e.x2, e.y2));
    const nova = { ...e, x1: net(a.x), y1: net(a.y), x2: net(b.x), y2: net(b.y) };
    if (e.tipo === 'linea') return nova;
    const dir = gira && e.dir !== 'a' ? (e.dir === 'h' ? 'v' : 'h') : e.dir;
    return { ...nova, dir, desp: despCota(dir, a, b, f(liniaCota(e).a)) };
  }
  if (e.tipo === 'circulo') {
    const c = f(pt(e.cx, e.cy));
    return { ...e, cx: net(c.x), cy: net(c.y) };
  }
  const k = caixa(e);
  const c = caixaPunts([f(pt(k.x1, k.y1)), f(pt(k.x2, k.y2))]);
  if (e.tipo === 'rect') return { ...e, x: net(c.x1), y: net(c.y1), w: net(c.x2 - c.x1), h: net(c.y2 - c.y1) };
  // Textos i armaris no es poden girar: només se'n trasllada el centre.
  return mou(e, (c.x1 + c.x2 - k.x1 - k.x2) / 2, (c.y1 + c.y2 - k.y1 - k.y2) / 2);
}

export const gira90 = (c) => (p) => pt(c.x - (p.y - c.y), c.y + (p.x - c.x));
export const mirallH = (c) => (p) => pt(2 * c.x - p.x, p.y);

/** Còpia paral·lela a distància `d`, cap al costat on és `p`. */
export function equidistant(e, d, p) {
  if (e.tipo === 'linea') {
    const a = pt(e.x1, e.y1);
    const b = pt(e.x2, e.y2);
    const n = normal(a, b);
    const s = (p.x - a.x) * n.x + (p.y - a.y) * n.y >= 0 ? d : -d;
    return { ...mou(e, n.x * s, n.y * s), id: nouId() };
  }
  if (e.tipo === 'rect') {
    const s = dins(p, caixa(e)) ? -d : d;
    if (e.w + 2 * s <= 0 || e.h + 2 * s <= 0) return null;
    return { ...e, id: nouId(), x: net(e.x - s), y: net(e.y - s), w: net(e.w + 2 * s), h: net(e.h + 2 * s) };
  }
  if (e.tipo === 'circulo') {
    const r = e.r + (dist(p, pt(e.cx, e.cy)) < e.r ? -d : d);
    return r > 0 ? { ...e, id: nouId(), r: net(r) } : null;
  }
  return null;
}

/** Separa un rectangle en línies, o un armari en geometria lliure. */
export function explota(e, resultat) {
  const linia = (s) => ({
    id: nouId(), tipo: 'linea', capa: e.capa, x1: net(s.a.x), y1: net(s.a.y), x2: net(s.b.x), y2: net(s.b.y),
  });
  if (e.tipo === 'rect') return primitives(e).map(linia);
  const vista = e.tipo === 'armario' && vistaArmari(e, resultat);
  if (!vista) return null;

  return vista.entidades.flatMap((v) => {
    const x1 = net(e.x + v.x1);
    const y1 = net(e.y + v.y1);
    const x2 = net(e.x + v.x2);
    const y2 = net(e.y + v.y2);
    const base = { id: nouId(), capa: v.capa === 'apertura' ? 'auxiliar' : e.capa };
    if (v.tipo === 'rect') return [{ ...base, tipo: 'rect', x: x1, y: y1, w: net(x2 - x1), h: net(y2 - y1) }];
    if (v.tipo === 'linea') return [{ ...base, tipo: 'linea', x1, y1, x2, y2 }];
    if (v.tipo === 'circulo') return [{ ...base, tipo: 'circulo', cx: x1, cy: y1, r: v.r }];
    if (v.tipo === 'cota' && e.cotas) {
      const dir = v.lado === 'abajo' || v.lado === 'arriba' ? 'h' : 'v';
      const signe = v.lado === 'abajo' || v.lado === 'izquierda' ? -1 : 1;
      return [{ ...base, tipo: 'cota', capa: 'cotes', x1, y1, x2, y2, dir, desp: signe * 120 * v.nivel }];
    }
    return [];
  });
}

/**
 * Retalla el tros de `e` on s'ha clicat, fins als talls més propers.
 * Retorna les entitats que la substitueixen, o null si no hi ha res que la talli.
 */
export function retalla(e, p, altres) {
  if (e.tipo === 'rect') {
    const linies = explota(e);
    const i = linies.reduce((m, l, k) => (distSegment(l, p) < distSegment(linies[m], p) ? k : m), 0);
    const trossos = retalla(linies[i], p, altres);
    return trossos && [...linies.filter((_, k) => k !== i), ...trossos];
  }
  if (e.tipo !== 'linea') return null;

  const s = primitives(e)[0];
  const talls = altres.flatMap((prim) => interseccions(s, prim))
    .map((q) => paramProjeccio(q, s.a, s.b))
    .filter((t) => t > 1e-6 && t < 1 - 1e-6);
  if (!talls.length) return null;
  const tp = paramProjeccio(p, s.a, s.b);
  const abans = Math.max(0, ...talls.filter((t) => t <= tp));
  const despres = Math.min(1, ...talls.filter((t) => t > tp));
  return [[0, abans], [despres, 1]].filter(([a, b]) => b - a > 1e-6).map(([a, b]) => {
    const q1 = interpola(s.a, s.b, a);
    const q2 = interpola(s.a, s.b, b);
    return { ...e, id: nouId(), x1: net(q1.x), y1: net(q1.y), x2: net(q2.x), y2: net(q2.y) };
  });
}
const distSegment = (l, p) => dist(p, mesProper(primitives(l)[0], p));

// ---- Nanses (punts per arrossegar) ----

const LIMITS = { ancho: [300, 8000], alto: [300, 4000], fondo: [200, 1200] };
const SEPARACIO_MIN = 50; // igual que HUECO_MINIMO al backend
const AMPLE_MODUL_MIN = 150;
const limita = (v, min, max) => Math.max(min, Math.min(max, v));

export function nanses(e, resultat) {
  const n = (id, x, y, forma = 'punt') => ({ id, x, y, forma });
  switch (e.tipo) {
    case 'linea': return [n('p1', e.x1, e.y1), n('mig', (e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2), n('p2', e.x2, e.y2)];
    case 'rect': {
      const { x1, y1, x2, y2 } = caixa(e);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      return [n('so', x1, y1), n('se', x2, y1), n('ne', x2, y2), n('no', x1, y2),
        n('s', mx, y1), n('e', x2, my), n('n', mx, y2), n('o', x1, my)];
    }
    case 'circulo': return [n('centre', e.cx, e.cy), n('r', e.cx + e.r, e.cy)];
    case 'cota': {
      const { a, b } = liniaCota(e);
      return [n('p1', e.x1, e.y1), n('p2', e.x2, e.y2), n('linia', (a.x + b.x) / 2, (a.y + b.y) / 2)];
    }
    case 'armario': return nansesArmari(e, resultat, n);
    default: return [];
  }
}

function nansesArmari(e, resultat, n) {
  const { w, h } = midaArmari(e);
  const llista = [n('dreta', e.x + w, e.y + h / 2, 'v'), n('dalt', e.x + w / 2, e.y + h, 'h'), n('cantonada', e.x + w, e.y + h)];
  if (!e.vista.startsWith('seccion')) llista.push(n('esquerra', e.x, e.y + h / 2, 'v'));
  if (!resultat) return llista;

  const g = e.parametros.reglas.grosor_casco;
  if (e.vista === 'interior' || e.vista === 'planta') {
    for (const m of resultat.modulos.slice(0, -1)) {
      llista.push(n(`div-${m.num}`, e.x + m.x + m.ancho + g / 2, e.y + h * 0.42, 'v'));
    }
  }
  const seccio = e.vista.startsWith('seccion') ? Number(e.vista.split('-')[1]) : null;
  if (e.vista === 'interior' || seccio) {
    for (const m of resultat.modulos) {
      if (seccio && m.num !== seccio) continue;
      const x = seccio ? e.x + w / 2 : e.x + m.x + m.ancho / 2;
      m.baldas.forEach((y, k) => llista.push(n(`balda-${m.num}-${k}`, x, e.y + y + g / 2, 'h')));
    }
  }
  return llista;
}

/**
 * Entitat resultant d'arrossegar una nansa fins a `p`.
 * `e` i `resultat` són sempre els de l'inici de l'arrossegament.
 */
export function aplicaNansa(e, id, p, resultat, arrodoneix = net) {
  if (e.tipo === 'linea' || e.tipo === 'cota') {
    if (id === 'mig') return mou(e, p.x - (e.x1 + e.x2) / 2, p.y - (e.y1 + e.y2) / 2);
    if (id === 'linia') return { ...e, desp: despCota(e.dir, pt(e.x1, e.y1), pt(e.x2, e.y2), p) };
    return id === 'p1' ? { ...e, x1: net(p.x), y1: net(p.y) } : { ...e, x2: net(p.x), y2: net(p.y) };
  }
  if (e.tipo === 'circulo') {
    return id === 'centre' ? { ...e, cx: net(p.x), cy: net(p.y) } : { ...e, r: net(dist(p, pt(e.cx, e.cy))) };
  }
  if (e.tipo === 'rect') {
    const k = caixa(e);
    if (id.includes('o')) k.x1 = p.x;
    if (id === 'e' || id === 'se' || id === 'ne') k.x2 = p.x;
    if (id === 's' || id === 'so' || id === 'se') k.y1 = p.y;
    if (id === 'n' || id === 'ne' || id === 'no') k.y2 = p.y;
    const c = caixaPunts([pt(k.x1, k.y1), pt(k.x2, k.y2)]);
    return { ...e, x: net(c.x1), y: net(c.y1), w: net(c.x2 - c.x1), h: net(c.y2 - c.y1) };
  }
  if (e.tipo === 'armario') return nansaArmari(e, id, p, resultat, arrodoneix);
  return e;
}

function nansaArmari(e, id, p, resultat, arrodoneix) {
  const params = e.parametros;
  const mida = (clau, v) => limita(arrodoneix(v), ...LIMITS[clau]);
  const clauX = e.vista.startsWith('seccion') ? 'fondo' : 'ancho';
  const clauY = e.vista === 'planta' ? 'fondo' : 'alto';

  if (id === 'dreta') return { ...e, parametros: { ...params, [clauX]: mida(clauX, p.x - e.x) } };
  if (id === 'dalt') return { ...e, parametros: { ...params, [clauY]: mida(clauY, p.y - e.y) } };
  if (id === 'cantonada') {
    return { ...e, parametros: { ...params, [clauX]: mida(clauX, p.x - e.x), [clauY]: mida(clauY, p.y - e.y) } };
  }
  if (id === 'esquerra') {
    const ancho = mida('ancho', e.x + params.ancho - p.x);
    return { ...e, x: net(e.x + params.ancho - ancho), parametros: { ...params, ancho } };
  }

  const [tipus, num, k] = id.split('-');
  const i = Number(num) - 1;
  const g = params.reglas.grosor_casco;
  const m = resultat.modulos[i];
  const modulos = params.modulos.slice();

  if (tipus === 'div') {
    const suma = m.ancho + resultat.modulos[i + 1].ancho;
    const ancho = net(limita(arrodoneix(p.x - e.x - m.x - g / 2), AMPLE_MODUL_MIN, suma - AMPLE_MODUL_MIN));
    // Sempre ha de quedar algun mòdul automàtic que absorbeixi els canvis d'amplada.
    const altreAuto = modulos.some((q, j) => j !== i && j !== i + 1 && q.ancho === null);
    modulos[i] = { ...modulos[i], ancho };
    modulos[i + 1] = { ...modulos[i + 1], ancho: altreAuto ? net(suma - ancho) : null };
    return { ...e, parametros: { ...params, modulos } };
  }

  const j = Number(k);
  const base = params.zocalo + g;
  const min = (j === 0 ? m.y_contenido : m.baldas[j - 1] + g) + SEPARACIO_MIN;
  const max = (j === m.baldas.length - 1 ? params.alto - g : m.baldas[j + 1]) - g - SEPARACIO_MIN;
  const alcada = limita(base + arrodoneix(p.y - e.y - g / 2 - base), min, max);
  modulos[i] = {
    ...modulos[i],
    posiciones_baldas: m.baldas.map((y, q) => net((q === j ? alcada : y) - base)),
  };
  return { ...e, parametros: { ...params, modulos } };
}
