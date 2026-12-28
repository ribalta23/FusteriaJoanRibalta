<template>
  <div class="cad">
    <!-- Barra superior -->
    <div class="cad-dalt">
      <router-link :to="tornar" class="cad-ico" aria-label="Tornar" title="Tornar"><svg class="ico" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" /></svg></router-link>
      <input v-model="nom" type="text" maxlength="200" aria-label="Nom del disseny" :disabled="!editable" @keydown.enter="$event.target.blur()" />
      <span class="cad-sep nomes-gran"></span>
      <select v-model="projecteId" class="nomes-gran" aria-label="Projecte vinculat" :disabled="!editable">
        <option :value="null">Sense projecte</option>
        <option v-for="p in projectes" :key="p.id" :value="p.id">{{ p.nombre }}</option>
      </select>
      <router-link v-if="projecteId" :to="`/projectes/${projecteId}?tab=dissenys`" class="cad-ico nomes-gran" aria-label="Obrir el projecte" title="Obrir el projecte"><svg class="ico" viewBox="0 0 20 20"><path d="M8 5H4v11h11v-4M11 4h5v5M16 4l-7 7" /></svg></router-link>
      <span class="espai"></span>
      <template v-if="editable">
        <button type="button" class="cad-boto claude" :aria-pressed="claudeObert" title="Descriu el moble i Claude el dibuixa (I)" @click="claudeObert = !claudeObert">
          <svg class="ico" viewBox="0 0 20 20"><path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6zM16 14v3M14.5 15.5h3" /></svg><span class="nomes-gran">Claude</span>
        </button>
        <button type="button" class="cad-ico" :disabled="!potDesfer" aria-label="Desfer" title="Desfer (Cmd+Z)" @click="desfes"><svg class="ico" viewBox="0 0 20 20"><path d="M7 4L3.5 7.5 7 11M4 7.5h7.5a4.5 4.5 0 010 9H8" /></svg></button>
        <button type="button" class="cad-ico" :disabled="!potRefer" aria-label="Refer" title="Refer (Cmd+Maj+Z)" @click="refes"><svg class="ico" viewBox="0 0 20 20"><path d="M13 4l3.5 3.5L13 11M16 7.5H8.5a4.5 4.5 0 000 9H12" /></svg></button>
        <span class="cad-sep nomes-gran"></span>
      </template>
      <button type="button" class="cad-ico nomes-gran" aria-label="Dreceres de teclat" title="Dreceres de teclat (?)" @click="ajudaOberta = true"><svg class="ico" viewBox="0 0 20 20"><path d="M7.5 7.5a2.5 2.5 0 113.5 2.3c-.7.3-1 .8-1 1.7M10 14.500v.1" /></svg></button>
      <button type="button" class="cad-boto" :class="{ 'nomes-gran': editable }" :disabled="!doc.entidades.length || !totAlDia" @click="exportaPdf">PDF</button>
      <button v-if="editable" type="button" class="cad-boto principal" :disabled="guardant || !hiHaCanvis" @click="guarda">{{ guardant ? 'Guardant...' : hiHaCanvis ? 'Guardar' : 'Guardat' }}</button>
      <button type="button" class="cad-ico nomes-mobil" :class="{ actiu: panellObert }" aria-label="Propietats i capes" @click="panellObert = !panellObert"><svg class="ico" viewBox="0 0 20 20"><path d="M3 5h14M3 10h14M3 15h14" /></svg></button>
    </div>

    <!-- Eines -->
    <div class="cad-eines" role="toolbar" aria-label="Eines">
      <button
        v-for="e in eines" :key="e.id" type="button" class="cad-ico" :class="{ actiu: eina === e.id, grup: e.grup }"
        :aria-label="e.nom" :aria-pressed="eina === e.id" :title="`${e.nom} (${e.tecla})`" @click="triaEina(e.id)"
      ><svg class="ico" viewBox="0 0 20 20"><path :d="e.icona" /></svg></button>
    </div>

    <!-- Llenç -->
    <div ref="llenc" class="cad-llenc">
      <svg
        :style="{ cursor: cursorCss }" aria-label="Àrea de dibuix"
        @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onCancel" @pointerleave="cursor = null"
        @wheel.prevent="onWheel" @contextmenu.prevent="acabaOrdre" @dblclick="onDoble"
      >
        <path :d="graella.fina" stroke="#1e2329" stroke-width="1" />
        <path :d="graella.grossa" stroke="#2a3038" stroke-width="1" />
        <path :d="`M${cam.x} 0V${mida.h}M0 ${cam.y}H${mida.w}`" stroke="#4a5461" stroke-width="1" />

        <g :transform="`translate(${cam.x} ${cam.y}) scale(${cam.z})`">
          <FormaEntitat
            v-for="e in visibles" :key="e.id" :entitat="e" :capa="capes.get(e.capa)" :lletra="lletra" :resultat="resultatDe(e)"
            :estat="e.tipo === 'armario' ? '' : seleccio.has(e.id) ? 'sel' : sobre === e.id ? 'sobre' : ''"
          />
          <FormaEntitat v-for="e in previa" :key="e.id" :entitat="e" :capa="capes.get(e.capa) || capaPrevia" :lletra="lletra" estat="previa" />
        </g>

        <!-- Contorns d'armaris: selecció, recàlcul i errors -->
        <g v-for="c in contornsArmari" :key="c.id" pointer-events="none">
          <rect :x="c.x" :y="c.y" :width="c.w" :height="c.h" fill="none" :stroke="c.color" stroke-width="1.5" :stroke-dasharray="c.discontinu ? '6 4' : null" />
          <text v-if="c.error" :x="c.x" :y="c.y - 26" fill="#ff7b72" font-size="12">{{ c.error }}</text>
        </g>

        <g v-for="n in nansesVisibles" :key="n.id" pointer-events="none">
          <rect
            :x="sx(n.x) - (n.forma === 'h' ? 11 : n.forma === 'v' ? 3 : 4)" :y="sy(n.y) - (n.forma === 'v' ? 11 : n.forma === 'h' ? 3 : 4)"
            :width="n.forma === 'h' ? 22 : n.forma === 'v' ? 6 : 8" :height="n.forma === 'v' ? 22 : n.forma === 'h' ? 6 : 8"
            :rx="n.forma === 'punt' ? 1 : 3" :fill="nansaSobre === n.id ? '#f0793a' : '#4da3ff'" stroke="#0c0e11"
          />
        </g>

        <rect
          v-if="finestra" :x="Math.min(finestra.a.x, finestra.b.x)" :y="Math.min(finestra.a.y, finestra.b.y)"
          :width="Math.abs(finestra.a.x - finestra.b.x)" :height="Math.abs(finestra.a.y - finestra.b.y)"
          :fill="finestra.b.x < finestra.a.x ? '#5bc0a522' : '#4da3ff22'" :stroke="finestra.b.x < finestra.a.x ? '#5bc0a5' : '#4da3ff'"
          :stroke-dasharray="finestra.b.x < finestra.a.x ? '5 4' : null"
        />

        <g v-if="cursor?.ajust" :transform="`translate(${sx(cursor.x)} ${sy(cursor.y)})`" fill="none" stroke="#c9f26b" stroke-width="1.8" pointer-events="none">
          <path :d="MARQUES[cursor.ajust]" />
          <text x="11" y="-9" fill="#c9f26b" stroke="none" font-size="11">{{ NOMS_AJUST[cursor.ajust] }}</text>
        </g>
      </svg>

      <div v-if="etiquetaCursor" class="cad-mida" :class="{ escrivint: entrada }" :style="{ left: `${cursor.px + 16}px`, top: `${cursor.py + 18}px` }">{{ etiquetaCursor }}</div>
      <div v-if="carregant || errorCarrega" class="cad-inici">{{ errorCarrega || 'Carregant...' }}</div>
      <div v-else-if="!doc.entidades.length && !punts.length && editable" class="cad-inici">
        <span>Comença amb una <kbd>L</kbd> línia, un <kbd>R</kbd> rectangle o un <kbd>A</kbd> armari. O prem <kbd>I</kbd> i descriu-lo a Claude.</span>
      </div>
      <PanellClaude
        v-if="claudeObert && editable" ref="panellClaude" :converses="converses" :en-curs="peticioEnCurs" :error="errorClaude"
        :seleccionats="seleccio.size" :buit="!doc.entidades.length" @envia="demanaClaude" @cancela="cancelaClaude" @tanca="claudeObert = false"
      />
      <div v-if="missatge" class="cad-missatge" :class="{ error: missatge.error }" role="status">{{ missatge.text }}</div>
    </div>

    <!-- Panell dret -->
    <div class="cad-panell" :class="{ obert: panellObert }">
      <PanellPropietats
        ref="propietats" :seleccio="seleccionades" :capes="doc.capas" :estat="armariSel && estatDe(armariSel)" :cataleg="cataleg" :editable="editable"
        @canvia="canviaSeleccionada" @capa="posaCapa" @accio="accio" @llista="llistaOberta = true"
      />
      <PanellCapes :capes="doc.capas" :activa="capaActiva" :ocupades="capesOcupades" :editable="editable" @canvia="aplica({ ...doc, capas: $event })" @activa="capaActiva = $event" />
    </div>

    <!-- Barra d'estat -->
    <div class="cad-baix">
      <span class="coord nomes-gran">{{ cursor ? `${formatMm(cursor.x)} ; ${formatMm(cursor.y)}` : '' }}</span>
      <span class="ajuda">{{ ajudaEina }}</span>
      <button type="button" :aria-pressed="ajustos.objectes" title="Ajust a objectes (F3)" @click="ajustos.objectes = !ajustos.objectes">Objectes</button>
      <button type="button" :aria-pressed="ajustos.graella" title="Ajust a la graella (F9)" @click="ajustos.graella = !ajustos.graella">Graella</button>
      <button type="button" :aria-pressed="ajustos.orto" title="Només horitzontal i vertical (F8)" @click="ajustos.orto = !ajustos.orto">Orto</button>
      <button type="button" title="Encaixar el dibuix (F)" @click="encaixa">Encaixar</button>
    </div>

    <LlistaTall v-if="llistaOberta && armariSel && resultatDe(armariSel)" :resultat="resultatDe(armariSel)" @tanca="llistaOberta = false" />
    <div v-if="ajudaOberta" class="cad-modal" @click.self="ajudaOberta = false">
      <div class="cad-dialeg estret" role="dialog" aria-modal="true" aria-label="Dreceres de teclat">
        <header><h2>Dreceres</h2><button type="button" class="cad-boto" @click="ajudaOberta = false">Tancar</button></header>
        <table>
          <tbody>
            <tr v-for="e in EINES" :key="e.id"><td>{{ e.nom }}</td><td><kbd>{{ e.tecla }}</kbd></td></tr>
            <tr v-for="d in DRECERES" :key="d[0]"><td>{{ d[0] }}</td><td>{{ d[1] }}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { api } from '@/api';
import '@/editor/cad.css';
import { armariInicial, documentBuit, textError, useArmaris, useHistorial } from '@/editor/document';
import { DRECERES, EINES } from '@/editor/eines';
import { caixaFormes, formatMm, formesEntitat } from '@/editor/formes';
import * as geo from '@/editor/geometria';
import FormaEntitat from '@/components/editor/FormaEntitat.vue';
import LlistaTall from '@/components/editor/LlistaTall.vue';
import PanellClaude from '@/components/editor/PanellClaude.vue';
import PanellCapes from '@/components/editor/PanellCapes.vue';
import PanellPropietats from '@/components/editor/PanellPropietats.vue';

const LLETRA_PX = 11;
const MARQUES = {
  extrem: 'M-6 -6h12v12h-12z', mig: 'M0 -7l7 12h-14z', centre: 'M7 0a7 7 0 11-14 0 7 7 0 0114 0z',
  quadrant: 'M0 -7l7 7-7 7-7-7z', interseccio: 'M-6 -6l12 12M6 -6l-12 12', sobre: 'M-6 -6h12l-12 12h12z',
};
const NOMS_AJUST = { extrem: 'Extrem', mig: 'Mig', centre: 'Centre', quadrant: 'Quadrant', interseccio: 'Intersecció', sobre: 'Sobre' };

const route = useRoute();
const router = useRouter();
const editable = localStorage.getItem('userRole') === 'superusuario';
const origenProjecte = route.query.projecte || null;
const tornar = origenProjecte ? `/projectes/${origenProjecte}?tab=dissenys` : '/dissenys';
const eines = EINES.filter((e) => editable || !e.edita);

// ---- Document ----
const { doc, potDesfer, potRefer, carrega, aplica, provisional, confirma, cancela, ...historial } = useHistorial();
const { estatDe, resultatDe, hereta, totAlDia } = useArmaris(doc);
const capes = computed(() => new Map(doc.value.capas.map((c) => [c.id, c])));
const visibles = computed(() => doc.value.entidades.filter((e) => capes.value.get(e.capa)?.visible));
const seleccionables = computed(() => visibles.value.filter((e) => !capes.value.get(e.capa).bloqueada));
const capesOcupades = computed(() => new Set(doc.value.entidades.map((e) => e.capa)));
const capaActiva = ref('contorn');
const capaPrevia = { color: '#4da3ff', discontinua: false };

const seleccio = ref(new Set());
const seleccionades = computed(() => doc.value.entidades.filter((e) => seleccio.value.has(e.id)));
const armariSel = computed(() => (seleccionades.value.length === 1 && seleccionades.value[0].tipo === 'armario' ? seleccionades.value[0] : null));
const selecciona = (ids) => { seleccio.value = new Set(ids); };

const ambEntitats = (entidades) => ({ ...doc.value, entidades });
const substitueix = (d, noves) => {
  const mapa = new Map(noves.map((e) => [e.id, e]));
  return { ...d, entidades: d.entidades.map((e) => mapa.get(e.id) || e) };
};
const afegeix = (...noves) => aplica(ambEntitats([...doc.value.entidades, ...noves]));

/** Capa on va una entitat nova, o null (amb avís) si no s'hi pot dibuixar. */
function capaPer(preferida) {
  const capa = capes.value.get(preferida) || capes.value.get(capaActiva.value) || doc.value.capas[0];
  if (capa.visible && !capa.bloqueada) return capa.id;
  mostra(`La capa «${capa.nombre}» està amagada o bloquejada.`, true);
  return null;
}

const desfes = () => { reinicia(); historial.desfes(); netejaSeleccio(); };
const refes = () => { reinicia(); historial.refes(); netejaSeleccio(); };
function netejaSeleccio() {
  const ids = new Set(doc.value.entidades.map((e) => e.id));
  selecciona([...seleccio.value].filter((id) => ids.has(id)));
}

// ---- Càmera ----
const llenc = ref(null);
const mida = ref({ w: 800, h: 600 });
const cam = ref({ z: 0.25, x: 120, y: 480 });
const lletra = computed(() => LLETRA_PX / cam.value.z);
const sx = (x) => cam.value.x + x * cam.value.z;
const sy = (y) => cam.value.y - y * cam.value.z;
const alMon = (px, py) => ({ x: (px - cam.value.x) / cam.value.z, y: (cam.value.y - py) / cam.value.z });

function zoomA(px, py, factor) {
  const z = Math.max(0.004, Math.min(40, cam.value.z * factor));
  const f = z / cam.value.z;
  cam.value = { z, x: px - (px - cam.value.x) * f, y: py - (py - cam.value.y) * f };
}

function encaixa() {
  const { w } = mida.value;
  // El panell de Claude tapa la part de baix: es deixa lliure mentre és obert.
  const tapat = llenc.value.querySelector('.cad-claude')?.offsetHeight || 0;
  const h = Math.max(mida.value.h - tapat, mida.value.h * 0.4);
  if (!visibles.value.length) {
    cam.value = { z: 0.25, x: w * 0.12, y: h * 0.85 };
    return;
  }
  // El text de les cotes té mida fixa en pantalla: cal iterar perquè hi càpiga.
  let z = cam.value.z;
  let c;
  for (let i = 0; i < 6; i++) {
    c = caixaFormes(visibles.value.flatMap((e) => formesEntitat(e, { capa: capes.value.get(e.capa), lletra: LLETRA_PX / z, resultat: resultatDe(e) })));
    z = Math.max(0.004, Math.min(5, (w - 56) / Math.max(c.x2 - c.x1, 1), (h - 56) / Math.max(c.y2 - c.y1, 1)));
  }
  cam.value = { z, x: w / 2 - ((c.x1 + c.x2) / 2) * z, y: h / 2 - ((c.y1 + c.y2) / 2) * z };
}

/** Els armaris arriben calculats un moment després: es torna a encaixar si ningú ha mogut la vista. */
function encaixaQuanCalculi() {
  if (totAlDia.value) return;
  const inicial = cam.value;
  const atura = watch(totAlDia, () => { atura(); if (cam.value === inicial) encaixa(); });
}

const PASSOS = [1, 5, 10, 50, 100, 500, 1000, 5000, 10000, 50000];
const graella = computed(() => {
  const i = PASSOS.findIndex((p) => p * cam.value.z >= 9);
  const ratlles = (pas) => {
    const d = [];
    const a = alMon(0, mida.value.h);
    const b = alMon(mida.value.w, 0);
    for (let x = Math.ceil(a.x / pas) * pas; x <= b.x; x += pas) d.push(`M${sx(x).toFixed(1)} 0V${mida.value.h}`);
    for (let y = Math.ceil(a.y / pas) * pas; y <= b.y; y += pas) d.push(`M0 ${sy(y).toFixed(1)}H${mida.value.w}`);
    return d.join('');
  };
  const fina = PASSOS[i === -1 ? PASSOS.length - 1 : i];
  return { fina: ratlles(fina), grossa: ratlles(PASSOS.find((p) => p >= fina * 5) || fina * 10) };
});
// L'ajust és més fi que la graella visible, però mai de més de 10 mm.
const pasAjust = computed(() => Math.min(10, PASSOS.find((p) => p * cam.value.z >= 3) || 10));

// ---- Cursor i ajustos ----
const ajustos = reactive({ objectes: true, graella: true, orto: false });
const cursor = ref(null); // { x, y, ajust, px, py }
const nansaSobre = ref(null);
const sobre = ref(null);

const arrodoneix = (v) => (ajustos.graella ? geo.net(Math.round(v / pasAjust.value) * pasAjust.value) : geo.net(v));

function posicio(ev) {
  const r = llenc.value.getBoundingClientRect();
  return { px: ev.clientX - r.left, py: ev.clientY - r.top };
}

/** Punt del dibuix que correspon al cursor, després d'aplicar els ajustos. */
function resol({ px, py }, ev, { des = null, exclou = null, eixos = true } = {}) {
  const p = alMon(px, py);
  const tol = 10 / cam.value.z;
  const candidates = exclou ? visibles.value.filter((e) => !exclou.has(e.id)) : visibles.value;
  const ajust = ajustos.objectes ? geo.ajustaAObjectes(p, tol, candidates, resultatDe) : null;
  const q = ajust ? { x: geo.net(ajust.x), y: geo.net(ajust.y) } : { x: arrodoneix(p.x), y: arrodoneix(p.y) };

  if (des && eixos) {
    const dx = Math.abs(p.x - des.x);
    const dy = Math.abs(p.y - des.y);
    const orto = ajustos.orto || ev?.shiftKey;
    // Sense orto, s'enganxa a l'eix quan ja gairebé hi és.
    const gairebe = !ajust && Math.min(dx, dy) < 6 / cam.value.z && Math.max(dx, dy) > 24 / cam.value.z;
    if (orto || gairebe) {
      if (dx >= dy) q.y = des.y;
      else q.x = des.x;
    }
  }
  return { ...q, ajust: ajust?.tipus || null, px, py };
}

function trobaEntitat(p, tolPx = 7) {
  const tol = tolPx / cam.value.z;
  let millor = null;
  let min = Infinity;
  for (const e of seleccionables.value) {
    const d = geo.distanciaA(e, p, tol, resultatDe(e));
    if (d <= min) { min = d; if (d !== Infinity) millor = e; }
  }
  return millor;
}

// ---- Nanses ----
const nansesVisibles = computed(() => {
  if (!editable || eina.value !== 'sel' || seleccionades.value.length !== 1 || (accioRatoli.value && accioRatoli.value.tipus !== 'finestra')) return [];
  const e = seleccionades.value[0];
  if (capes.value.get(e.capa)?.bloqueada || !capes.value.get(e.capa)?.visible) return [];
  return geo.nanses(e, resultatDe(e));
});
function trobaNansa({ px, py }, tactil) {
  const m = tactil ? 20 : 9;
  let millor = null;
  let min = Infinity;
  for (const n of nansesVisibles.value) {
    const dx = Math.max(0, Math.abs(px - sx(n.x)) - (n.forma === 'h' ? 8 : 0));
    const dy = Math.max(0, Math.abs(py - sy(n.y)) - (n.forma === 'v' ? 8 : 0));
    const d = Math.hypot(dx, dy);
    if (d <= m && d < min) { min = d; millor = n; }
  }
  return millor;
}

// ---- Eines de dibuix ----
const eina = ref('sel');
const punts = shallowRef([]);
const entrada = ref('');
const distancia = ref(19); // de l'eina Equidistància
const objecteOffset = shallowRef(null);

function reinicia() {
  punts.value = [];
  entrada.value = '';
  objecteOffset.value = null;
}
function triaEina(id) {
  reinicia();
  cancela();
  eina.value = id;
  sobre.value = null;
  if (id !== 'sel' && id !== 'ma') selecciona([]);
}
function acabaOrdre() {
  if (punts.value.length || objecteOffset.value || entrada.value) reinicia();
  else if (eina.value !== 'sel') triaEina('sel');
}

const novaLinia = (a, b, capa) => ({ id: geo.nouId(), tipo: 'linea', capa, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
const nouRect = (a, b, capa) => ({
  id: geo.nouId(), tipo: 'rect', capa,
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: geo.net(Math.abs(b.x - a.x)), h: geo.net(Math.abs(b.y - a.y)),
});
const nouCercle = (c, p, capa) => ({ id: geo.nouId(), tipo: 'circulo', capa, cx: c.x, cy: c.y, r: geo.net(geo.dist(c, p)) });
const novaCota = (a, b, q, capa) => {
  const dir = geo.dirCota(a, b, q);
  return { id: geo.nouId(), tipo: 'cota', capa, x1: a.x, y1: a.y, x2: b.x, y2: b.y, dir, desp: geo.despCota(dir, a, b, q) };
};

/** Clic d'una eina de dibuix en un punt ja ajustat. */
function clica(q, cru) {
  const p = { x: q.x, y: q.y };
  const [a, b] = punts.value;
  switch (eina.value) {
    case 'linia': {
      const capa = capaPer();
      if (!capa) return;
      if (a) {
        if (geo.dist(a, p) < 0.01) return;
        afegeix(novaLinia(a, p, capa));
      }
      punts.value = [p];
      break;
    }
    case 'rect':
    case 'cercle': {
      const capa = capaPer();
      if (!capa) return;
      if (!a) { punts.value = [p]; return; }
      const e = eina.value === 'rect' ? nouRect(a, p, capa) : nouCercle(a, p, capa);
      if (e.tipo === 'rect' ? e.w < 0.01 || e.h < 0.01 : e.r < 0.01) return;
      afegeix(e);
      punts.value = [];
      break;
    }
    case 'cota': {
      if (punts.value.length < 2) {
        if (a && geo.dist(a, p) < 0.01) return;
        punts.value = [...punts.value, p];
        return;
      }
      const capa = capaPer('cotes');
      if (!capa) return;
      afegeix(novaCota(a, b, p, capa));
      punts.value = [];
      break;
    }
    case 'text': {
      const capa = capaPer('text');
      if (!capa) return;
      const e = { id: geo.nouId(), tipo: 'texto', capa, x: p.x, y: p.y, texto: 'Text', alto: Math.max(1, Math.round(16 / cam.value.z)) };
      afegeix(e);
      triaEina('sel');
      selecciona([e.id]);
      panellObert.value = true;
      propietats.value.editaText();
      break;
    }
    case 'armari': {
      const capa = capaPer();
      if (!capa) return;
      const e = { id: geo.nouId(), tipo: 'armario', capa, x: p.x, y: p.y, vista: 'interior', cotas: true, parametros: armariInicial() };
      afegeix(e);
      triaEina('sel');
      selecciona([e.id]);
      break;
    }
    case 'retalla': {
      const e = trobaEntitat(cru);
      if (!e) return;
      const altres = visibles.value.filter((o) => o.id !== e.id).flatMap((o) => geo.primitives(o, resultatDe(o)));
      const trossos = geo.retalla(e, cru, altres);
      if (!trossos) {
        mostra(e.tipo === 'linea' || e.tipo === 'rect' ? 'Cap altre objecte talla aquesta línia.' : 'Només es poden retallar línies i rectangles.', true);
        return;
      }
      aplica(ambEntitats(doc.value.entidades.flatMap((o) => (o.id === e.id ? trossos : [o]))));
      sobre.value = null;
      break;
    }
    case 'offset': {
      if (!objecteOffset.value) {
        const e = trobaEntitat(cru);
        if (!e) return;
        if (!['linea', 'rect', 'circulo'].includes(e.tipo)) { mostra('Tria una línia, un rectangle o un cercle.', true); return; }
        objecteOffset.value = e;
        return;
      }
      const nova = geo.equidistant(objecteOffset.value, distancia.value, cru);
      if (!nova) { mostra('La distància és massa gran per a aquest objecte.', true); return; }
      afegeix(nova);
      objecteOffset.value = null;
      break;
    }
  }
}

/** Mides escrites amb el teclat: "1200", "600x400" (o "600;400"), amb coma o punt decimal. */
function aplicaEntrada() {
  const nums = entrada.value.replace(/,/g, '.').split(/[x;]/i).map(Number);
  entrada.value = '';
  if (!nums.length || nums.length > 2 || nums.some((n) => !Number.isFinite(n))) { mostra('Mida no vàlida.', true); return; }
  if (eina.value === 'offset') {
    if (nums[0] > 0) distancia.value = nums[0];
    return;
  }
  const a = punts.value[0];
  const c = cursor.value || { x: a.x + 1, y: a.y };
  const signe = (v) => (v < 0 ? -1 : 1);
  let p;
  if (eina.value === 'linia') {
    if (nums.length === 2) p = { x: a.x + nums[0], y: a.y + nums[1] };
    else {
      const d = geo.dist(a, c) || 1;
      const u = geo.dist(a, c) ? { x: (c.x - a.x) / d, y: (c.y - a.y) / d } : { x: 1, y: 0 };
      p = { x: a.x + u.x * nums[0], y: a.y + u.y * nums[0] };
    }
  } else if (eina.value === 'rect') {
    p = { x: a.x + signe(c.x - a.x) * nums[0], y: a.y + signe(c.y - a.y) * (nums[1] ?? nums[0]) };
  } else if (eina.value === 'cercle') {
    p = { x: a.x + Math.abs(nums[0]), y: a.y };
  } else return;
  p = { x: geo.net(p.x), y: geo.net(p.y) };
  clica(p, p);
}
const potEscriure = () => eina.value === 'offset' || (punts.value.length === 1 && ['linia', 'rect', 'cercle'].includes(eina.value));

const previa = computed(() => {
  const c = cursor.value;
  if (!c) return [];
  const [a, b] = punts.value;
  const amb = (e) => [{ ...e, id: 'previa' }];
  if (eina.value === 'offset' && objecteOffset.value) {
    const e = geo.equidistant(objecteOffset.value, distancia.value, alMon(c.px, c.py));
    return e ? amb(e) : [];
  }
  if (eina.value === 'armari') {
    const p = armariInicial();
    return amb(nouRect(c, { x: c.x + p.ancho, y: c.y + p.alto }, 'previa'));
  }
  if (!a) return [];
  if (eina.value === 'linia') return amb(novaLinia(a, c, 'previa'));
  if (eina.value === 'rect') return amb(nouRect(a, c, 'previa'));
  if (eina.value === 'cercle') return amb(nouCercle(a, c, 'previa'));
  if (eina.value === 'cota') return amb(b ? novaCota(a, b, c, 'previa') : novaLinia(a, c, 'previa'));
  return [];
});

const etiquetaCursor = computed(() => {
  const c = cursor.value;
  if (!c) return '';
  if (entrada.value) return `${entrada.value} mm`;
  if (eina.value === 'offset') return `${formatMm(distancia.value)} mm`;
  const [a] = punts.value;
  if (a && eina.value === 'linia') {
    const angle = (Math.atan2(c.y - a.y, c.x - a.x) * 180) / Math.PI;
    return `${formatMm(geo.dist(a, c))} mm  ${formatMm(angle)}°`;
  }
  if (a && eina.value === 'rect') return `${formatMm(Math.abs(c.x - a.x))} × ${formatMm(Math.abs(c.y - a.y))}`;
  if (a && eina.value === 'cercle') return `R ${formatMm(geo.dist(a, c))}`;
  const accio = accioRatoli.value;
  if (accio?.tipus === 'mou' && accio.mogut) return `${formatMm(accio.dx)} ; ${formatMm(accio.dy)}`;
  if (accio?.tipus === 'nansa') return midaNansa(accio);
  return '';
});
function midaNansa(accio) {
  const e = doc.value.entidades.find((q) => q.id === accio.base.id);
  if (!e) return '';
  if (e.tipo === 'linea') return `${formatMm(Math.hypot(e.x2 - e.x1, e.y2 - e.y1))} mm`;
  if (e.tipo === 'rect') return `${formatMm(e.w)} × ${formatMm(e.h)}`;
  if (e.tipo === 'circulo') return `R ${formatMm(e.r)}`;
  if (e.tipo === 'cota') return `${formatMm(geo.liniaCota(e).valor)} mm`;
  const [tipus, num, k] = accio.nansa.split('-');
  const m = e.parametros.modulos[Number(num) - 1];
  if (tipus === 'div') return `M${num}: ${formatMm(m.ancho)} mm`;
  if (tipus === 'balda') return m.posiciones_baldas ? `Alçada ${formatMm(m.posiciones_baldas[Number(k)])} mm` : '';
  const { w, h } = geo.midaArmari(e);
  return `${formatMm(w)} × ${formatMm(h)}`;
}

const ajudaEina = computed(() => {
  const { ajuda } = EINES.find((e) => e.id === eina.value);
  const pas = eina.value === 'offset' ? (objecteOffset.value ? 1 : 0) : punts.value.length;
  if (eina.value === 'sel' && editable && armariSel.value) return "Arrossega les nanses blaves: vores, divisòries i prestatges. La vista es canvia al panell.";
  return ajuda[Math.min(pas, ajuda.length - 1)];
});

// ---- Ratolí i tàctil ----
const accioRatoli = shallowRef(null); // pan | finestra | mou | nansa
const punters = new Map();
let pessic = null;
const espai = ref(false);

const finestra = computed(() => (accioRatoli.value?.tipus === 'finestra' && accioRatoli.value.mogut ? accioRatoli.value : null));
const cursorCss = computed(() => {
  if (accioRatoli.value?.tipus === 'pan') return 'grabbing';
  if (espai.value || eina.value === 'ma') return 'grab';
  if (eina.value !== 'sel') return 'crosshair';
  const n = nansesVisibles.value.find((q) => q.id === nansaSobre.value);
  if (n) return n.forma === 'v' ? 'ew-resize' : n.forma === 'h' ? 'ns-resize' : 'pointer';
  return sobre.value && editable ? 'move' : 'default';
});

function onDown(ev) {
  document.activeElement?.blur?.();
  if (carregant.value || errorCarrega.value) return;
  const pos = posicio(ev);
  punters.set(ev.pointerId, pos);
  ev.currentTarget.setPointerCapture(ev.pointerId);
  if (punters.size === 2) {
    cancela();
    accioRatoli.value = null;
    const [a, b] = [...punters.values()];
    pessic = { d: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2 };
    return;
  }
  if (punters.size > 2) return;
  if (ev.button === 1 || (ev.button === 0 && (espai.value || eina.value === 'ma'))) {
    ev.preventDefault();
    accioRatoli.value = { tipus: 'pan', pos, cam: cam.value };
    return;
  }
  if (ev.button !== 0) return;
  const tactil = ev.pointerType === 'touch';

  if (eina.value !== 'sel') {
    cursor.value = resol(pos, ev, { des: punts.value[0], eixos: eina.value === 'linia' });
    if (tactil) accioRatoli.value = { tipus: 'toc', pos }; // es confirma en aixecar el dit, per si és un pessic
    else clica(cursor.value, alMon(pos.px, pos.py));
    return;
  }

  const n = trobaNansa(pos, tactil);
  if (n) {
    const base = seleccionades.value[0];
    accioRatoli.value = { tipus: 'nansa', nansa: n.id, base, resultat: resultatDe(base) };
    return;
  }
  const p = alMon(pos.px, pos.py);
  const e = trobaEntitat(p, tactil ? 14 : 7);
  if (!e) {
    if (tactil) accioRatoli.value = { tipus: 'pan', pos, cam: cam.value, toc: true };
    else accioRatoli.value = { tipus: 'finestra', a: { x: pos.px, y: pos.py }, b: { x: pos.px, y: pos.py }, afegeix: ev.shiftKey, mogut: false };
    return;
  }
  if (ev.shiftKey) {
    const ids = new Set(seleccio.value);
    if (!ids.delete(e.id)) ids.add(e.id);
    seleccio.value = ids;
    return;
  }
  if (!seleccio.value.has(e.id)) selecciona([e.id]);
  if (!editable) return;

  // Si s'agafa per un punt notable, aquest punt és el que s'ajusta al destí.
  const bases = seleccionades.value.filter((q) => !capes.value.get(q.capa)?.bloqueada);
  const agafat = ajustos.objectes && geo.ajustaAObjectes(p, 9 / cam.value.z, [e], resultatDe);
  const notable = agafat && agafat.tipus !== 'sobre';
  const k = geo.caixa(e);
  accioRatoli.value = {
    tipus: 'mou', pos, inici: p, bases, notable, ref: notable ? { x: agafat.x, y: agafat.y } : { x: k.x1, y: k.y1 }, dx: 0, dy: 0, mogut: false,
  };
}

function onMove(ev) {
  const pos = posicio(ev);
  if (punters.has(ev.pointerId)) punters.set(ev.pointerId, pos);

  if (pessic && punters.size === 2) {
    const [a, b] = [...punters.values()];
    const nou = { d: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2 };
    cam.value = { ...cam.value, x: cam.value.x + nou.mx - pessic.mx, y: cam.value.y + nou.my - pessic.my };
    if (pessic.d > 0 && nou.d > 0) zoomA(nou.mx, nou.my, nou.d / pessic.d);
    pessic = nou;
    return;
  }

  const accio = accioRatoli.value;
  const p = alMon(pos.px, pos.py);
  if (accio?.tipus === 'pan') {
    cam.value = { ...accio.cam, x: accio.cam.x + pos.px - accio.pos.px, y: accio.cam.y + pos.py - accio.pos.py };
    if (accio.toc && Math.hypot(pos.px - accio.pos.px, pos.py - accio.pos.py) > 6) accio.toc = false;
    return;
  }
  if (accio?.tipus === 'finestra') {
    const b = { x: pos.px, y: pos.py };
    accioRatoli.value = { ...accio, b, mogut: accio.mogut || Math.hypot(b.x - accio.a.x, b.y - accio.a.y) > 4 };
    return;
  }
  if (accio?.tipus === 'mou') {
    if (!accio.mogut && Math.hypot(pos.px - accio.pos.px, pos.py - accio.pos.py) < 4) return;
    mouSeleccio(accio, pos, p, ev);
    return;
  }
  if (accio?.tipus === 'nansa') {
    arrossegaNansa(accio, pos, p, ev);
    return;
  }

  const dibuixant = eina.value !== 'sel' && eina.value !== 'ma';
  const tria = eina.value === 'retalla' || (eina.value === 'offset');
  cursor.value = dibuixant && !tria
    ? resol(pos, ev, { des: punts.value[0], eixos: eina.value === 'linia' })
    : { x: p.x, y: p.y, ajust: null, ...pos };
  if (ev.pointerType === 'touch') return;
  nansaSobre.value = eina.value === 'sel' ? trobaNansa(pos)?.id || null : null;
  const cerca = (eina.value === 'sel' && !nansaSobre.value) || (tria && !objecteOffset.value);
  sobre.value = cerca ? trobaEntitat(p)?.id || null : null;
}

function mouSeleccio(accio, pos, p, ev) {
  const cru = { x: accio.ref.x + p.x - accio.inici.x, y: accio.ref.y + p.y - accio.inici.y };
  const exclou = new Set(accio.bases.map((e) => e.id));
  const desti = accio.notable
    ? resol(pos, ev, { exclou, des: accio.ref, eixos: ev.shiftKey || ajustos.orto })
    : { x: arrodoneix(cru.x), y: arrodoneix(cru.y), ajust: null, ...pos };
  if (!accio.notable && (ev.shiftKey || ajustos.orto)) {
    if (Math.abs(cru.x - accio.ref.x) >= Math.abs(cru.y - accio.ref.y)) desti.y = accio.ref.y;
    else desti.x = accio.ref.x;
  }
  const dx = desti.x - accio.ref.x;
  const dy = desti.y - accio.ref.y;
  cursor.value = desti;
  accioRatoli.value = { ...accio, dx, dy, mogut: true };
  provisional(substitueix(doc.value, accio.bases.map((e) => geo.mou(e, dx, dy))));
}

function arrossegaNansa(accio, pos, p, ev) {
  const { base, nansa, resultat } = accio;
  const altre = base.tipo === 'linea' && nansa !== 'mig'
    ? (nansa === 'p1' ? { x: base.x2, y: base.y2 } : { x: base.x1, y: base.y1 }) : null;
  const q = resol(pos, ev, { exclou: new Set([base.id]), des: altre });
  cursor.value = q;
  // Als armaris s'arrodoneix la mida, no la posició: l'armari pot començar en qualsevol punt.
  const nova = base.tipo === 'armario' && !q.ajust
    ? geo.aplicaNansa(base, nansa, p, resultat, arrodoneix)
    : geo.aplicaNansa(base, nansa, q, resultat);
  if ((nova.tipo === 'rect' && (nova.w < 0.01 || nova.h < 0.01)) || (nova.tipo === 'circulo' && nova.r < 0.01)) return;
  provisional(substitueix(doc.value, [nova]));
}

function onUp(ev) {
  punters.delete(ev.pointerId);
  if (pessic) {
    if (!punters.size) pessic = null;
    return;
  }
  const accio = accioRatoli.value;
  accioRatoli.value = null;
  if (!accio) return;
  if (accio.tipus === 'mou' || accio.tipus === 'nansa') {
    confirma();
    if (cursor.value) cursor.value = { ...cursor.value, ajust: null };
  } else if (accio.tipus === 'toc') {
    const pos = posicio(ev);
    cursor.value = resol(pos, ev, { des: punts.value[0], eixos: eina.value === 'linia' });
    clica(cursor.value, alMon(pos.px, pos.py));
  } else if (accio.tipus === 'pan' && accio.toc) {
    selecciona([]);
  } else if (accio.tipus === 'finestra') {
    if (!accio.mogut) {
      if (!accio.afegeix) selecciona([]);
      return;
    }
    const caixa = geo.caixaPunts([alMon(accio.a.x, accio.a.y), alMon(accio.b.x, accio.b.y)]);
    const creuant = accio.b.x < accio.a.x;
    const ids = seleccionables.value.filter((e) => geo.dinsFinestra(e, caixa, creuant, resultatDe(e))).map((e) => e.id);
    selecciona(accio.afegeix ? [...seleccio.value, ...ids] : ids);
  }
}
function onCancel(ev) {
  punters.delete(ev.pointerId);
  if (!punters.size) pessic = null;
  accioRatoli.value = null;
  cancela();
}

function onWheel(ev) {
  const { px, py } = posicio(ev);
  // Un trackpad envia wheelDeltaY = -3 * deltaY; una roda de ratolí, salts de 120.
  const trackpad = ev.deltaMode === 0 && (ev.deltaX !== 0 || (ev.wheelDeltaY && Math.abs(ev.wheelDeltaY + 3 * ev.deltaY) < 1));
  if (ev.ctrlKey || ev.metaKey) zoomA(px, py, Math.exp(-ev.deltaY * 0.01));
  else if (trackpad) cam.value = { ...cam.value, x: cam.value.x - ev.deltaX, y: cam.value.y - ev.deltaY };
  else zoomA(px, py, ev.deltaY < 0 ? 1.18 : 1 / 1.18);
}

function onDoble(ev) {
  if (eina.value !== 'sel' || !editable) return;
  const { px, py } = posicio(ev);
  const e = trobaEntitat(alMon(px, py));
  if (e?.tipo === 'texto') {
    selecciona([e.id]);
    panellObert.value = true;
    propietats.value.editaText();
  }
}

// ---- Accions sobre la selecció ----
let porta = [];
const copiaDe = (e, dx, dy) => {
  const nova = { ...geo.mou(e, dx, dy), id: geo.nouId() };
  if (e.tipo === 'armario') hereta(e.id, nova.id);
  return nova;
};
const editables = () => seleccionades.value.filter((e) => !capes.value.get(e.capa)?.bloqueada);

function canviaSeleccionada(canvis) {
  const e = seleccionades.value[0];
  if (e) aplica(substitueix(doc.value, [{ ...e, ...canvis }]));
}
const posaCapa = (capa) => aplica(substitueix(doc.value, seleccionades.value.map((e) => ({ ...e, capa }))));

function accio(id) {
  const sel = editables();
  if (!sel.length) return;
  const ids = new Set(sel.map((e) => e.id));
  if (id === 'esborra') {
    aplica(ambEntitats(doc.value.entidades.filter((e) => !ids.has(e.id))));
    selecciona([]);
  } else if (id === 'duplica') {
    const d = Math.max(10, Math.round(24 / cam.value.z / 10) * 10);
    const c = geo.caixaTotal(sel);
    // Un armari duplicat va al costat; la resta, una mica desplaçat.
    const noves = sel.map((e) => (sel.some((q) => q.tipo === 'armario') ? copiaDe(e, c.x2 - c.x1 + d * 4, 0) : copiaDe(e, d, -d)));
    afegeix(...noves);
    selecciona(noves.map((e) => e.id));
  } else if (id === 'gira' || id === 'mirall') {
    const c = geo.caixaTotal(sel);
    const centre = { x: geo.net((c.x1 + c.x2) / 2), y: geo.net((c.y1 + c.y2) / 2) };
    const f = id === 'gira' ? geo.gira90(centre) : geo.mirallH(centre);
    aplica(substitueix(doc.value, sel.map((e) => geo.transforma(e, f, id === 'gira'))));
  } else if (id === 'explota') {
    const trossos = new Map(sel.map((e) => [e.id, geo.explota(e, resultatDe(e))]).filter(([, t]) => t));
    if (!trossos.size) return;
    aplica(ambEntitats(doc.value.entidades.flatMap((e) => trossos.get(e.id) || [e])));
    selecciona([...trossos.values()].flat().map((e) => e.id));
  }
}
function enganxa() {
  if (!porta.length) return;
  const c = geo.caixaTotal(porta);
  const q = cursor.value || { x: c.x1 + 100, y: c.y1 - 100 };
  const existents = new Set(doc.value.capas.map((k) => k.id));
  const noves = porta.map((e) => copiaDe(existents.has(e.capa) ? e : { ...e, capa: doc.value.capas[0].id }, arrodoneix(q.x) - c.x1, arrodoneix(q.y) - c.y1));
  if (eina.value !== 'sel') triaEina('sel');
  afegeix(...noves);
  selecciona(noves.map((e) => e.id));
}

// ---- Claude ----
const claudeObert = ref(false);
const panellClaude = ref(null);
const converses = ref([]); // [{ peticion, respuesta }]
const peticioEnCurs = ref('');
const errorClaude = ref('');
let numPeticio = 0;

async function demanaClaude(peticion) {
  const num = ++numPeticio;
  peticioEnCurs.value = peticion;
  errorClaude.value = '';
  try {
    const canvis = await api.post('/disenos/generar', {
      peticion, dibujo: doc.value, seleccion: [...seleccio.value], anteriores: converses.value.slice(-6),
    });
    if (num !== numPeticio) return; // cancel·lada
    converses.value = [...converses.value, { peticion, respuesta: canvis.mensaje.slice(0, 4000) }];
    peticioEnCurs.value = '';
    await nextTick(); // el panell ja té la mida final quan s'encaixa el dibuix
    aplicaCanvis(canvis);
  } catch (error) {
    if (num !== numPeticio) return;
    console.error('Error generant amb Claude:', error);
    errorClaude.value = error.status ? textError(error) : "No s'ha pogut connectar amb el servidor.";
    panellClaude.value?.recupera(peticion);
  }
  peticioEnCurs.value = '';
}
function cancelaClaude() {
  numPeticio++;
  panellClaude.value?.recupera(peticioEnCurs.value);
  peticioEnCurs.value = '';
}

/** Aplica la proposta en un sol pas, perquè es pugui desfer d'un cop. */
function aplicaCanvis({ entidades, eliminar, nombre }) {
  if (!entidades.length && !eliminar.length) return;
  accioRatoli.value = null;
  cancela();
  if (eina.value !== 'sel') triaEina('sel');
  const eraBuit = !doc.value.entidades.length;
  const fora = new Set(eliminar);
  const canviades = new Map(entidades.map((e) => [e.id, e]));
  const actuals = new Set(doc.value.entidades.map((e) => e.id));
  const noves = entidades.filter((e) => !actuals.has(e.id));
  aplica(ambEntitats([...doc.value.entidades.filter((e) => !fora.has(e.id)).map((e) => canviades.get(e.id) || e), ...noves]));
  selecciona(entidades.map((e) => e.id));
  if (nombre && eraBuit && nom.value === NOM_INICIAL) nom.value = nombre;
  encaixa();
  encaixaQuanCalculi();
}

const contornsArmari = computed(() => visibles.value.filter((e) => e.tipo === 'armario').flatMap((e) => {
  const estat = estatDe(e);
  const triat = seleccio.value.has(e.id);
  if (!triat && !estat?.error && !estat?.pendent && sobre.value !== e.id) return [];
  const { w, h } = geo.midaArmari(e);
  return [{
    id: e.id, x: sx(e.x), y: sy(e.y + h), w: w * cam.value.z, h: h * cam.value.z,
    color: estat?.error ? '#ff7b72' : triat ? '#4da3ff' : '#6d7885', discontinu: !!(estat?.error || estat?.pendent), error: estat?.error,
  }];
}));

// ---- Teclat ----
function onKeyDown(ev) {
  const cmd = ev.metaKey || ev.ctrlKey;
  const tecla = ev.key.toLowerCase();
  if (cmd && tecla === 's') {
    ev.preventDefault();
    document.activeElement?.blur?.(); // confirma el camp que s'estigui editant
    guarda();
    return;
  }
  if (ajudaOberta.value || llistaOberta.value) {
    if (ev.key === 'Escape') { ajudaOberta.value = false; llistaOberta.value = false; }
    return;
  }
  if (ev.target.closest?.('input, select, textarea')) return;

  if (cmd) {
    if (!editable) return;
    const ordres = {
      z: () => (ev.shiftKey ? refes() : desfes()), y: refes,
      c: () => { if (seleccionades.value.length) porta = seleccionades.value; }, v: enganxa,
      d: () => accio('duplica'), a: () => { triaEina('sel'); selecciona(seleccionables.value.map((e) => e.id)); },
    };
    if (ordres[tecla]) { ev.preventDefault(); ordres[tecla](); }
    return;
  }

  if (ev.key === ' ') {
    if (ev.target.closest?.('button, a, summary')) return;
    ev.preventDefault();
    espai.value = true;
    return;
  }
  if (ev.key === 'Escape') {
    if (accioRatoli.value) { cancela(); accioRatoli.value = null; }
    else if (entrada.value) entrada.value = '';
    else if (punts.value.length || objecteOffset.value || eina.value !== 'sel') acabaOrdre();
    else selecciona([]);
    return;
  }
  if (ev.key === 'Enter') {
    if (entrada.value) { ev.preventDefault(); aplicaEntrada(); }
    else if (punts.value.length) { ev.preventDefault(); acabaOrdre(); }
    return;
  }
  if (potEscriure() && (/^[0-9.,-]$/.test(ev.key) || (entrada.value && /^[x;]$/i.test(ev.key)))) {
    ev.preventDefault();
    entrada.value += ev.key;
    return;
  }
  if (ev.key === 'Backspace' && entrada.value) { entrada.value = entrada.value.slice(0, -1); return; }

  const fletxes = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  if (fletxes[ev.key] && editable && seleccio.value.size) {
    ev.preventDefault();
    const [dx, dy] = fletxes[ev.key].map((v) => v * (ev.shiftKey ? 10 : 1));
    aplica(substitueix(doc.value, editables().map((e) => geo.mou(e, dx, dy))));
    return;
  }
  const altres = {
    F3: () => { ajustos.objectes = !ajustos.objectes; }, F8: () => { ajustos.orto = !ajustos.orto; }, F9: () => { ajustos.graella = !ajustos.graella; },
    f: encaixa, i: () => { if (editable) claudeObert.value = true; }, '?': () => { ajudaOberta.value = true; },
    Delete: () => editable && accio('esborra'), Backspace: () => editable && accio('esborra'),
  };
  const ordre = altres[ev.key] || altres[tecla];
  if (ordre) { ev.preventDefault(); ordre(); return; }
  const e = eines.find((q) => q.tecla.toLowerCase() === tecla);
  if (e && !ev.altKey) triaEina(e.id);
}
const onKeyUp = (ev) => { if (ev.key === ' ') espai.value = false; };
const onBlur = () => { espai.value = false; };

// ---- Carregar, guardar i exportar ----
const NOM_INICIAL = 'Disseny sense títol';
const nom = ref(NOM_INICIAL);
const projecteId = ref(origenProjecte);
const projectes = ref([]);
const cataleg = ref([]);
const dissenyId = ref(route.params.id === 'nou' ? null : route.params.id);
const carregant = ref(true);
const errorCarrega = ref('');
const guardant = ref(false);
const panellObert = ref(false);
const ajudaOberta = ref(false);
const llistaOberta = ref(false);
const propietats = ref(null);
const missatge = ref(null);
const desat = shallowRef({});

let temporitzador;
function mostra(text, error = false) {
  missatge.value = { text, error };
  clearTimeout(temporitzador);
  temporitzador = setTimeout(() => { missatge.value = null; }, 3500);
}

const estatActual = () => ({ doc: doc.value, nom: nom.value.trim(), projecte: projecteId.value });
const hiHaCanvis = computed(() => {
  const a = estatActual();
  return a.doc !== desat.value.doc || a.nom !== desat.value.nom || a.projecte !== desat.value.projecte;
});
const perdriaCanvis = () => editable && !carregant.value && !errorCarrega.value && hiHaCanvis.value;

async function guarda() {
  if (!editable || guardant.value || !hiHaCanvis.value || carregant.value || errorCarrega.value) return;
  confirma();
  const enviat = estatActual();
  if (!enviat.nom) { mostra('Posa un nom al disseny.', true); return; }
  guardant.value = true;
  try {
    const cos = { nombre: enviat.nom, proyecto_id: enviat.projecte, dibujo: enviat.doc };
    if (dissenyId.value) await api.patch(`/disenos/${dissenyId.value}`, cos);
    else {
      const creat = await api.post('/disenos', cos);
      dissenyId.value = creat.id;
      router.replace({ path: `/dissenys/${creat.id}`, query: route.query });
    }
    desat.value = enviat;
    mostra('Disseny guardat');
  } catch (error) {
    console.error('Error guardant disseny:', error);
    mostra(`No s'ha pogut guardar. ${textError(error)}`, true);
  } finally {
    guardant.value = false;
  }
}

async function exportaPdf() {
  try {
    const { creaPdf } = await import('@/editor/pdf');
    const projecte = projectes.value.find((p) => p.id === projecteId.value)?.nombre;
    creaPdf({ nom: nom.value, projecte, dibuix: doc.value, resultatDe }).save(`${nom.value || 'disseny'}.pdf`);
  } catch (error) {
    console.error('Error generant PDF:', error);
    mostra("No s'ha pogut generar el PDF.", true);
  }
}

const avisaSiSurt = (ev) => { if (perdriaCanvis()) ev.preventDefault(); };
onBeforeRouteLeave(() => !perdriaCanvis() || confirm('Hi ha canvis sense guardar. Vols sortir igualment?'));

let observador;
onMounted(async () => {
  observador = new ResizeObserver(([r]) => { mida.value = { w: r.contentRect.width, h: r.contentRect.height }; });
  observador.observe(llenc.value);
  mida.value = { w: llenc.value.clientWidth, h: llenc.value.clientHeight };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('beforeunload', avisaSiSurt);

  api.get('/proyectos').then((p) => { projectes.value = p; }).catch(() => {});
  api.get('/materiales').then((m) => { cataleg.value = m; }).catch(() => {});
  try {
    if (dissenyId.value) {
      const d = await api.get(`/disenos/${dissenyId.value}`);
      nom.value = d.nombre;
      projecteId.value = d.proyecto_id;
      carrega(d.dibujo);
    } else carrega(documentBuit());
    if (!capes.value.has(capaActiva.value)) capaActiva.value = doc.value.capas[0].id;
    desat.value = estatActual();
  } catch (error) {
    console.error('Error carregant disseny:', error);
    errorCarrega.value = error.status === 404 ? 'Aquest disseny ja no existeix.' : "No s'ha pogut carregar el disseny.";
  }
  encaixa();
  carregant.value = false;
  encaixaQuanCalculi();
});
onBeforeUnmount(() => {
  observador?.disconnect();
  clearTimeout(temporitzador);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('blur', onBlur);
  window.removeEventListener('beforeunload', avisaSiSurt);
});
</script>
