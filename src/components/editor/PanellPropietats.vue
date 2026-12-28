<template>
  <div>
    <section v-if="!seleccio.length" class="cad-buit">Selecciona un objecte per veure'n i canviar-ne les mides.</section>

    <template v-else>
      <section>
        <header><h3>{{ titol }}</h3></header>
        <label class="cad-camp ample">
          <span>Capa</span>
          <select :value="capaComuna" :disabled="!editable" @change="$emit('capa', $event.target.value)">
            <option v-if="!capaComuna" value="">Diverses</option>
            <option v-for="c in capes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
          </select>
        </label>

        <template v-if="e">
          <label v-if="e.tipo === 'texto'" class="cad-camp ample">
            <span>Text</span>
            <input ref="campText" type="text" maxlength="500" :value="e.texto" :disabled="!editable" @change="posaText" @keydown.enter="$event.target.blur()" />
          </label>
          <div v-if="camps.length" class="cad-dos">
            <CampNum v-for="c in camps" :key="e.id + c.nom" :etiqueta="c.nom" :model-value="c.valor" :min="c.min" :disabled="!editable" @update:model-value="$emit('canvia', c.posa($event))" />
          </div>
          <p v-if="e.tipo === 'cota'" class="cad-valor">{{ formatMm(liniaCota(e).valor) }} mm</p>
        </template>

        <div v-if="editable" class="cad-accions">
          <button v-for="a in accions" :key="a.id" type="button" class="cad-boto" @click="$emit('accio', a.id)">{{ a.nom }}</button>
        </div>
      </section>

      <PanellArmari v-if="e?.tipo === 'armario'" :entitat="e" :estat="estat" :cataleg="cataleg" :editable="editable" @canvia="$emit('canvia', $event)" @llista="$emit('llista')" />
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue';
import CampNum from './CampNum.vue';
import PanellArmari from './PanellArmari.vue';
import { formatMm } from '@/editor/formes';
import { liniaCota, net } from '@/editor/geometria';

const props = defineProps({ seleccio: Array, capes: Array, estat: Object, cataleg: Array, editable: Boolean });
const emit = defineEmits(['canvia', 'capa', 'accio', 'llista']);

const NOMS = { linea: 'Línia', rect: 'Rectangle', circulo: 'Cercle', texto: 'Text', cota: 'Cota', armario: 'Armari' };
const e = computed(() => (props.seleccio.length === 1 ? props.seleccio[0] : null));
const titol = computed(() => (e.value ? NOMS[e.value.tipo] : `${props.seleccio.length} objectes`));
const capaComuna = computed(() => {
  const ids = new Set(props.seleccio.map((q) => q.capa));
  return ids.size === 1 ? [...ids][0] : '';
});

const camps = computed(() => {
  const q = e.value;
  const directe = (nom, clau, min) => ({ nom, valor: q[clau], min, posa: (v) => ({ [clau]: v }) });
  if (q.tipo === 'linea') {
    const l = Math.hypot(q.x2 - q.x1, q.y2 - q.y1);
    const a = Math.atan2(q.y2 - q.y1, q.x2 - q.x1);
    const fins = (llarg, angle) => ({ x2: net(q.x1 + Math.cos(angle) * llarg), y2: net(q.y1 + Math.sin(angle) * llarg) });
    return [
      { nom: 'Longitud', valor: l, min: 0.1, posa: (v) => fins(v, a) },
      { nom: 'Angle (°)', valor: (a * 180) / Math.PI, posa: (v) => fins(l, (v * Math.PI) / 180) },
      { nom: 'X', valor: q.x1, posa: (v) => ({ x1: v, x2: net(q.x2 + v - q.x1) }) },
      { nom: 'Y', valor: q.y1, posa: (v) => ({ y1: v, y2: net(q.y2 + v - q.y1) }) },
    ];
  }
  if (q.tipo === 'rect') return [directe('Amplada', 'w', 0.1), directe('Alçada', 'h', 0.1), directe('X', 'x'), directe('Y', 'y')];
  if (q.tipo === 'circulo') {
    return [directe('Radi', 'r', 0.1), { nom: 'Diàmetre', valor: q.r * 2, min: 0.2, posa: (v) => ({ r: v / 2 }) }, directe('Centre X', 'cx'), directe('Centre Y', 'cy')];
  }
  if (q.tipo === 'texto') return [directe('Alçada lletra', 'alto', 1)];
  if (q.tipo === 'cota') return [directe('Separació', 'desp')];
  return [];
});

const accions = computed(() => {
  const tipus = new Set(props.seleccio.map((q) => q.tipo));
  const llista = [{ id: 'duplica', nom: 'Duplicar' }];
  if ([...tipus].some((t) => t !== 'armario' && t !== 'texto')) llista.push({ id: 'gira', nom: 'Girar 90°' }, { id: 'mirall', nom: 'Mirall' });
  if (tipus.has('rect') || tipus.has('armario')) llista.push({ id: 'explota', nom: 'Separar en línies' });
  llista.push({ id: 'esborra', nom: 'Esborrar' });
  return llista;
});

const campText = ref(null);
function posaText(event) {
  const texto = event.target.value.trim();
  if (texto) emit('canvia', { texto });
  else event.target.value = e.value.texto;
}
defineExpose({
  async editaText() {
    await nextTick();
    campText.value?.focus();
    campText.value?.select();
  },
});
</script>
