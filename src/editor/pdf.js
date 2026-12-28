import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { caixaFormes, formatMm, formesEntitat, formesVista, textCantells } from './formes';

const ESCALES = [1, 2, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 500];
const LLETRA = 2.8; // mm sobre el paper

/** Dibuixa a la primera escala normalitzada que hi càpiga. Retorna l'escala. */
function dibuixa(doc, formesA, area) {
  let escala;
  let formes;
  let c;
  for (escala of ESCALES) {
    formes = formesA(LLETRA * escala);
    c = caixaFormes(formes);
    if ((c.x2 - c.x1) / escala <= area.w && (c.y2 - c.y1) / escala <= area.h) break;
  }
  const X = (x) => area.x + area.w / 2 + (x - (c.x1 + c.x2) / 2) / escala;
  const Y = (y) => area.y + area.h / 2 + (y - (c.y1 + c.y2) / 2) / escala;

  for (const f of formes) {
    if (f.t === 'text') {
      dibuixaText(doc, f, X(f.x), Y(f.y), f.mida / escala);
      continue;
    }
    doc.setDrawColor(f.stroke);
    doc.setLineWidth(f.fina ? 0.1 : 0.2);
    doc.setLineDashPattern(f.dash ? [1.5, 1] : [], 0);
    if (f.fill) doc.setFillColor(f.fill);
    const mode = f.fill ? 'FD' : 'S';
    if (f.t === 'rect') doc.rect(X(f.x), Y(f.y), f.w / escala, f.h / escala, mode);
    else if (f.t === 'cercle') doc.circle(X(f.x), Y(f.y), f.r / escala, mode);
    else doc.line(X(f.x1), Y(f.y1), X(f.x2), Y(f.y2));
  }
  doc.setLineDashPattern([], 0);
  return escala;
}

function dibuixaText(doc, f, x, y, mida) {
  doc.setFontSize(mida / 0.3528);
  doc.setTextColor(f.color);
  if (f.ancora === 'start') {
    doc.text(f.text, x, y);
    return;
  }
  // jsPDF no centra bé el text girat: es calcula l'origen a mà.
  const rad = (f.gir * Math.PI) / 180;
  const mig = doc.getTextWidth(f.text) / 2;
  const baixada = mida * 0.35;
  doc.text(
    f.text,
    x - Math.cos(rad) * mig - Math.sin(rad) * baixada,
    y - Math.sin(rad) * mig + Math.cos(rad) * baixada,
    { angle: -f.gir },
  );
}

/** Marc i caixetí d'un plànol A4 apaïsat. */
function caixeti(doc, { nom, projecte, titol, escala }) {
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  doc.setDrawColor('#374151');
  doc.setLineWidth(0.35);
  doc.rect(8, 8, W - 16, H - 16);
  doc.line(8, H - 22, W - 8, H - 22);
  doc.setLineWidth(0.15);

  const columnes = [
    [8, 'Fusteria Joan Ribalta', nom],
    [100, 'Projecte', projecte || '-'],
    [175, 'Plànol', titol],
    [218, 'Escala (A4 al 100%)', `1:${escala} · mm`],
    [256, 'Data', new Date().toLocaleDateString('ca-ES')],
  ];
  columnes.forEach(([x, etiqueta, valor], i) => {
    if (i) doc.line(x, H - 22, x, H - 8);
    doc.setFontSize(6.5);
    doc.setTextColor('#6b7280');
    doc.text(etiqueta, x + 2.5, H - 17.5);
    doc.setFontSize(10);
    doc.setTextColor('#111827');
    const ample = (columnes[i + 1]?.[0] ?? W - 8) - x - 5;
    doc.text(doc.splitTextToSize(valor, ample)[0] || '', x + 2.5, H - 11.8);
  });
}

/** El dibuix sencer i, per cada armari, les seves vistes i la llista de tall. */
export function creaPdf({ nom, projecte, dibuix, resultatDe }) {
  const doc = new jsPDF({ orientation: 'landscape' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const area = { x: 12, y: 12, w: W - 24, h: H - 38 };
  const capes = new Map(dibuix.capas.map((c) => [c.id, c]));
  const visibles = dibuix.entidades.filter((e) => capes.get(e.capa)?.visible);

  const escala = dibuixa(doc, (lletra) => visibles.flatMap((e) =>
    formesEntitat(e, { capa: capes.get(e.capa), lletra, resultat: resultatDe(e), paper: true })), area);
  caixeti(doc, { nom, projecte, titol: 'General', escala });

  const armaris = visibles.filter((e) => e.tipo === 'armario' && resultatDe(e));
  armaris.forEach((e, i) => {
    const ref = armaris.length > 1 ? `Armari ${i + 1}` : 'Armari';
    const resultat = resultatDe(e);
    for (const vista of resultat.vistas) {
      doc.addPage();
      const s = dibuixa(doc, (lletra) => formesVista(vista, lletra), area);
      caixeti(doc, { nom, projecte, titol: `${ref}: ${vista.nombre}`, escala: s });
    }
    paginaTall(doc, `${nom} · ${ref}: llista de tall`, e.parametros, resultat);
  });
  return doc;
}

function paginaTall(doc, titol, parametres, resultat) {
  doc.addPage();
  doc.setFontSize(13);
  doc.setTextColor('#111827');
  doc.text(titol, 12, 15);
  doc.setFontSize(9);
  doc.setTextColor('#4b5563');
  const materials = [
    parametres.material_casco && `Casc: ${parametres.material_casco}`,
    parametres.material_frentes && `Fronts: ${parametres.material_frentes}`,
    'Mides en mm. El llarg és el sentit de la veta.',
  ].filter(Boolean).join('   ');
  doc.text(materials, 12, 21);

  const estil = { styles: { fontSize: 8 }, headStyles: { fillColor: '#374151' }, margin: { left: 12, right: 12 } };
  autoTable(doc, {
    ...estil,
    startY: 25,
    head: [['Peça', 'Mòduls', 'Ut.', 'Tall llarg', 'Tall ample', 'Gruix', 'Acabat', 'Cantells', 'Tauler']],
    body: resultat.piezas.map((p) => [
      p.nombre, p.modulos, p.cantidad, formatMm(p.corte_largo), formatMm(p.corte_ancho), formatMm(p.grosor),
      `${formatMm(p.largo)} × ${formatMm(p.ancho)}`, textCantells(p), p.grupo,
    ]),
  });
  autoTable(doc, {
    ...estil,
    startY: doc.lastAutoTable.finalY + 6,
    head: [['Ferratges i totals', 'Quantitat']],
    body: [
      ...resultat.herrajes.map((h) => [h.nombre, h.cantidad]),
      ...resultat.totales.map((t) => [`${t.grupo} ${formatMm(t.grosor)} mm (sense retall)`, `${t.m2.toLocaleString('ca-ES')} m²`]),
      ['Cantell', `${resultat.metros_canto.toLocaleString('ca-ES')} m`],
    ],
  });
  if (resultat.avisos.length) {
    autoTable(doc, {
      ...estil,
      startY: doc.lastAutoTable.finalY + 6,
      head: [['Avisos']],
      body: resultat.avisos.map((a) => [a]),
    });
  }
}
