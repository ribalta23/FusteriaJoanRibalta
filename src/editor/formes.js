// Converteix les entitats en formes dibuixables, comunes per a la pantalla (SVG) i el PDF.
// Les formes ja tenen l'eix Y cap avall (y de pantalla = -y del dibuix), sempre en mm.
import { liniaCota, midaArmari, vistaArmari } from './geometria';

export function formatMm(valor) {
  return Number(valor).toLocaleString('ca-ES', { maximumFractionDigits: 1, useGrouping: false });
}

const FOSCA = {
  casco: { fill: '#3b3226', stroke: '#d9b98a' },
  fondo: { fill: '#23272d', stroke: '#6d6457' },
  balda: { fill: '#453a2b', stroke: '#d9b98a' },
  trasera: { fill: '#524634', stroke: '#b59a72' },
  frente: { fill: '#3a2a20', stroke: '#f0935a' },
  cajon: { fill: '#2b3037', stroke: '#8b95a1' },
  herraje: { fill: '#59636f', stroke: '#aab4bf' },
  apertura: { fill: null, stroke: '#a8714c', dash: true },
  cota: '#5bc0a5',
  text: '#c6cdd5',
};
const PAPER = {
  casco: { fill: '#e7d3b5', stroke: '#6b4f2a' },
  fondo: { fill: '#faf6ef', stroke: '#b9a98f' },
  balda: { fill: '#f0e2ca', stroke: '#6b4f2a' },
  trasera: { fill: '#c9b79a', stroke: '#6b4f2a' },
  frente: { fill: '#fdf0e2', stroke: '#c2410c' },
  cajon: { fill: '#f5f5f4', stroke: '#78716c' },
  herraje: { fill: '#9ca3af', stroke: '#4b5563' },
  apertura: { fill: null, stroke: '#d6a27c', dash: true },
  cota: '#1d4ed8',
  text: '#374151',
};

/** Els colors clars, pensats per al fons fosc, no es llegirien sobre paper. */
export function colorPaper(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const llum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (llum > 0.8) return '#1f2937';
  const f = llum > 0.45 ? 0.45 / llum : 1;
  return `#${[r, g, b].map((v) => Math.round(v * f).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * @param lletra alçada en mm del text de cotes; canvia amb el zoom o l'escala perquè sempre es llegeixi igual.
 */
export function formesEntitat(e, { capa, lletra, resultat = null, paper = false }) {
  const stroke = paper ? colorPaper(capa.color) : capa.color;
  const estil = { fill: null, stroke, dash: capa.discontinua };
  switch (e.tipo) {
    case 'linea': return [{ t: 'linia', x1: e.x1, y1: -e.y1, x2: e.x2, y2: -e.y2, ...estil }];
    case 'rect': return [{ t: 'rect', x: e.x, y: -e.y - e.h, w: e.w, h: e.h, ...estil }];
    case 'circulo': return [{ t: 'cercle', x: e.cx, y: -e.cy, r: e.r, ...estil }];
    case 'texto': return [{ t: 'text', x: e.x, y: -e.y, text: e.texto, mida: e.alto, gir: 0, ancora: 'start', color: stroke }];
    case 'cota': {
      const { a, b, valor } = liniaCota(e);
      return formesCota({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }, a, b, formatMm(valor), lletra, stroke);
    }
    case 'armario': return formesArmari(e, resultat, lletra, paper ? PAPER : FOSCA);
    default: return [];
  }
}

function formesArmari(e, resultat, lletra, paleta) {
  const vista = vistaArmari(e, resultat);
  if (!vista) {
    const { w, h } = midaArmari(e);
    return [{ t: 'rect', x: e.x, y: -e.y - h, w, h, ...paleta.casco, fill: null, dash: true }];
  }
  return formesVista(vista, lletra, paleta, e.x, e.y, e.cotas);
}

/** Formes d'una vista calculada pel backend, amb l'origen a (ox, oy). */
export function formesVista(vista, lletra, paleta = PAPER, ox = 0, oy = 0, cotes = true) {
  const pas = lletra * 2.1;
  const X = (x) => ox + x;
  const Y = (y) => -(oy + y);
  return vista.entidades.flatMap((v) => {
    const estil = paleta[v.capa] || { fill: null, stroke: paleta.text };
    if (v.tipo === 'rect') return [{ t: 'rect', x: X(v.x1), y: Y(v.y2), w: v.x2 - v.x1, h: v.y2 - v.y1, ...estil }];
    if (v.tipo === 'linea') return [{ t: 'linia', x1: X(v.x1), y1: Y(v.y1), x2: X(v.x2), y2: Y(v.y2), ...estil }];
    if (v.tipo === 'circulo') return [{ t: 'cercle', x: X(v.x1), y: Y(v.y1), r: v.r, ...estil }];
    if (!cotes) return [];
    if (v.tipo === 'texto') {
      const y = Y(v.y1) - (v.lado === 'arriba' ? lletra : 0);
      return [{ t: 'text', x: X(v.x1), y, text: v.texto, mida: lletra, gir: 0, ancora: 'middle', color: paleta.text }];
    }
    const p1 = { x: X(v.x1), y: oy + v.y1 };
    const p2 = { x: X(v.x2), y: oy + v.y2 };
    const fora = pas * v.nivel;
    let a;
    let b;
    if (v.lado === 'abajo' || v.lado === 'arriba') {
      const y = v.lado === 'abajo' ? oy - fora : oy + vista.alto + fora;
      a = { x: p1.x, y };
      b = { x: p2.x, y };
    } else {
      const x = v.lado === 'izquierda' ? ox - fora : ox + vista.ancho + fora;
      a = { x, y: p1.y };
      b = { x, y: p2.y };
    }
    return formesCota(p1, p2, a, b, v.texto, lletra, paleta.cota);
  });
}

function formesCota(p1, p2, a, b, text, lletra, color) {
  const t = lletra * 0.25;
  const linia = (m, n) => ({ t: 'linia', x1: m.x, y1: -m.y, x2: n.x, y2: -n.y, stroke: color, fina: true });
  const formes = [];
  for (const [p, q] of [[p1, a], [p2, b]]) {
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l <= t) continue;
    const u = { x: ((q.x - p.x) / l) * t, y: ((q.y - p.y) / l) * t };
    formes.push(linia({ x: p.x + u.x, y: p.y + u.y }, { x: q.x + u.x, y: q.y + u.y }));
  }
  formes.push(linia(a, b));

  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (!l) return formes;
  const d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  for (const q of [a, b]) {
    const c = { x: (d.x - d.y) * t, y: (d.y + d.x) * t };
    formes.push({ ...linia({ x: q.x - c.x, y: q.y - c.y }, { x: q.x + c.x, y: q.y + c.y }), fina: false });
  }

  // Sempre llegible: d'esquerra a dreta o, si és vertical, de baix a dalt.
  let gir = (Math.atan2(-d.y, d.x) * 180) / Math.PI;
  if (gir >= 90 - 1e-6) gir -= 180;
  if (gir < -90 - 1e-6) gir += 180;
  const rad = (gir * Math.PI) / 180;
  formes.push({
    t: 'text',
    x: (a.x + b.x) / 2 + Math.sin(rad) * lletra * 0.7,
    y: -(a.y + b.y) / 2 - Math.cos(rad) * lletra * 0.7,
    text, mida: lletra, gir, ancora: 'middle', color,
  });
  return formes;
}

/** Caixa (Y cap avall) que ocupen unes formes, textos inclosos. */
export function caixaFormes(formes) {
  const c = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  const posa = (x1, y1, x2, y2) => {
    c.x1 = Math.min(c.x1, x1, x2);
    c.y1 = Math.min(c.y1, y1, y2);
    c.x2 = Math.max(c.x2, x1, x2);
    c.y2 = Math.max(c.y2, y1, y2);
  };
  for (const f of formes) {
    if (f.t === 'rect') posa(f.x, f.y, f.x + f.w, f.y + f.h);
    else if (f.t === 'linia') posa(f.x1, f.y1, f.x2, f.y2);
    else if (f.t === 'cercle') posa(f.x - f.r, f.y - f.r, f.x + f.r, f.y + f.r);
    else {
      const ample = f.mida * 0.58 * String(f.text).length;
      if (f.ancora === 'start') posa(f.x, f.y - f.mida, f.x + ample, f.y);
      else if (f.gir) posa(f.x - f.mida, f.y - ample / 2, f.x + f.mida, f.y + ample / 2);
      else posa(f.x - ample / 2, f.y - f.mida / 2, f.x + ample / 2, f.y + f.mida / 2);
    }
  }
  return c;
}

export function textCantells(p) {
  const parts = [];
  if (p.cantos_largo) parts.push(`${p.cantos_largo} llarg`);
  if (p.cantos_corto) parts.push(`${p.cantos_corto} curt`);
  return parts.join(' + ') || '-';
}
