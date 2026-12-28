import { computed, markRaw, reactive, shallowRef, watch } from 'vue';
import { api } from '@/api';

export const REGLES = [
  { clau: 'grosor_casco', nom: 'Gruix casc', valor: 19 },
  { clau: 'grosor_frente', nom: 'Gruix fronts', valor: 19 },
  { clau: 'grosor_trasera', nom: 'Gruix darrere', valor: 8 },
  { clau: 'grosor_cajon', nom: 'Gruix calaix', valor: 16 },
  { clau: 'grosor_canto', nom: 'Gruix cantell', valor: 1 },
  { clau: 'holgura_frentes', nom: 'Folgança fronts', valor: 3 },
  { clau: 'separacion_frente', nom: 'Separació front-casc', valor: 2 },
  { clau: 'holgura_balda', nom: 'Folgança prestatge', valor: 1 },
  { clau: 'retranqueo_balda', nom: 'Reculada prestatge', valor: 20 },
  { clau: 'holgura_guia', nom: 'Espai guia per costat', valor: 13 },
  { clau: 'altura_cajon', nom: 'Alçada per calaix', valor: 200 },
  { clau: 'altura_maletero', nom: 'Alçada altell', valor: 350 },
  { clau: 'retranqueo_zocalo', nom: 'Reculada sòcol', valor: 50 },
  { clau: 'tablero_largo', nom: 'Llarg tauler', valor: 2800 },
  { clau: 'tablero_ancho', nom: 'Ample tauler', valor: 2070 },
]; // valors iguals que a ReglasTaller (backend)

export const nouModul = (canvis = {}) => ({
  ancho: null, puertas: 2, baldas: 3, cajones: 0, barra: false, posiciones_baldas: null, ...canvis,
});

export const armariInicial = () => ({
  tipo: 'armario',
  ancho: 2400,
  alto: 2200,
  fondo: 600,
  zocalo: 80,
  material_casco: '',
  material_frentes: '',
  modulos: [nouModul({ baldas: 2, cajones: 3 }), nouModul({ baldas: 1, barra: true }), nouModul({ baldas: 5 })],
  reglas: Object.fromEntries(REGLES.map((r) => [r.clau, r.valor])),
});

export const documentBuit = () => ({
  version: 1,
  capas: [
    { id: 'contorn', nombre: 'Contorn', color: '#e6e9ed', discontinua: false, visible: true, bloqueada: false },
    { id: 'auxiliar', nombre: 'Auxiliar', color: '#6fa8dc', discontinua: true, visible: true, bloqueada: false },
    { id: 'cotes', nombre: 'Cotes', color: '#5bc0a5', discontinua: false, visible: true, bloqueada: false },
    { id: 'text', nombre: 'Text', color: '#e6c15c', discontinua: false, visible: true, bloqueada: false },
  ],
  entidades: [],
});

/** Document immutable amb historial. Els estats comparteixen les entitats que no canvien. */
export function useHistorial() {
  const doc = shallowRef(documentBuit());
  const passat = shallowRef([]);
  const futur = shallowRef([]);
  let baseProvisional = null;

  const desa = (anterior) => {
    passat.value = [...passat.value.slice(-199), anterior];
    futur.value = [];
  };

  return {
    doc,
    potDesfer: computed(() => passat.value.length > 0),
    potRefer: computed(() => futur.value.length > 0),
    carrega(nou) {
      doc.value = nou;
      passat.value = [];
      futur.value = [];
      baseProvisional = null;
    },
    aplica(nou) {
      if (nou === doc.value) return;
      desa(doc.value);
      doc.value = nou;
    },
    /** Canvi mentre s'arrossega: es veu, però no entra a l'historial fins a `confirma`. */
    provisional(nou) {
      baseProvisional ??= doc.value;
      doc.value = nou;
    },
    confirma() {
      if (baseProvisional && baseProvisional !== doc.value) desa(baseProvisional);
      baseProvisional = null;
    },
    cancela() {
      if (baseProvisional) doc.value = baseProvisional;
      baseProvisional = null;
    },
    desfes() {
      if (!passat.value.length || baseProvisional) return;
      futur.value = [...futur.value, doc.value];
      doc.value = passat.value[passat.value.length - 1];
      passat.value = passat.value.slice(0, -1);
    },
    refes() {
      if (!futur.value.length || baseProvisional) return;
      passat.value = [...passat.value, doc.value];
      doc.value = futur.value[futur.value.length - 1];
      futur.value = futur.value.slice(0, -1);
    },
  };
}

const NOMS_CAMP = {
  ancho: 'Amplada', alto: 'Alçada', fondo: 'Fondària', zocalo: 'Sòcol', baldas: 'Prestatges', cajones: 'Calaixos',
  ...Object.fromEntries(REGLES.map((r) => [r.clau, r.nom])),
};

/** Text llegible d'un error de l'API (també els de validació de camps). */
export function textError(error) {
  const detall = error.data?.detail;
  if (typeof detall === 'string') return detall;
  if (!Array.isArray(detall)) return error.message;
  return detall.slice(0, 3).map((d) => {
    const lloc = d.loc || [];
    const i = lloc.indexOf('modulos');
    const modul = i >= 0 && Number.isInteger(lloc[i + 1]) ? `M${lloc[i + 1] + 1}, ` : '';
    const { ge, le } = d.ctx || {};
    const motiu = ge !== undefined ? `ha de ser com a mínim ${ge}`
      : le !== undefined ? `ha de ser com a màxim ${le}` : 'no és vàlid';
    return `${modul}${NOMS_CAMP[lloc[lloc.length - 1]] || 'Un valor'}: ${motiu}.`;
  }).join(' ');
}

/** Manté calculat al backend cada armari del document, amb una sola petició alhora per armari. */
export function useArmaris(doc) {
  const estats = reactive(new Map()); // id -> { clau, resultat, error, pendent }
  const cache = new Map(); // paràmetres -> { resultat } | { error }
  const enCurs = new Set();

  const desaCache = (clau, valor) => {
    cache.set(clau, valor);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
  };
  const posa = (id, clau, { resultat, error }) => {
    estats.set(id, {
      clau, error: error || '', pendent: false,
      resultat: resultat || estats.get(id)?.resultat || null, // si falla, es manté l'últim dibuix vàlid
    });
  };
  const clauActual = (id) => {
    const e = doc.value.entidades.find((q) => q.id === id);
    return e && JSON.stringify(e.parametros);
  };

  const calcula = async (id) => {
    if (enCurs.has(id)) return;
    enCurs.add(id);
    try {
      for (let clau = clauActual(id); clau && estats.get(id)?.clau !== clau; clau = clauActual(id)) {
        if (!cache.has(clau)) {
          try {
            desaCache(clau, { resultat: markRaw(await api.post('/disenos/calcular', JSON.parse(clau))) });
          } catch (error) {
            const valor = { error: error.status === 422 ? textError(error) : `No s'ha pogut calcular: ${error.message}` };
            if (error.status === 422) desaCache(clau, valor);
            else { // error de xarxa: no es reintenta en bucle
              posa(id, clau, valor);
              continue;
            }
          }
        }
        posa(id, clau, cache.get(clau));
      }
    } finally {
      enCurs.delete(id);
    }
  };

  watch(doc, () => {
    for (const e of doc.value.entidades) {
      if (e.tipo !== 'armario') continue;
      const clau = JSON.stringify(e.parametros);
      const estat = estats.get(e.id);
      if (estat?.clau === clau) {
        if (estat.pendent) estats.set(e.id, { ...estat, pendent: false });
        continue;
      }
      if (cache.has(clau)) {
        posa(e.id, clau, cache.get(clau));
        continue;
      }
      if (estat && !estat.pendent) estats.set(e.id, { ...estat, pendent: true });
      calcula(e.id);
    }
  }, { immediate: true });

  return {
    estatDe: (e) => estats.get(e.id) || null,
    resultatDe: (e) => (e.tipo === 'armario' ? estats.get(e.id)?.resultat || null : null),
    /** Una còpia comença amb el dibuix de l'original perquè no parpellegi. */
    hereta(idOrigen, idCopia) {
      const estat = estats.get(idOrigen);
      if (estat) estats.set(idCopia, { ...estat });
    },
    totAlDia: computed(() => doc.value.entidades.every((e) => {
      if (e.tipo !== 'armario') return true;
      const estat = estats.get(e.id);
      return !!estat && !estat.pendent && !estat.error;
    })),
  };
}
