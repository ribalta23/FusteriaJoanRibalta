<template>
  <div>
    <div v-if="estat?.error" class="cad-avis error" role="alert">{{ estat.error }} Es mostra l'últim dibuix vàlid.</div>

    <section>
      <label class="cad-camp ample">
        <span>Vista</span>
        <select :value="entitat.vista" :disabled="!editable" @change="$emit('canvia', { vista: $event.target.value })">
          <option v-for="v in vistes" :key="v.id" :value="v.id">{{ v.nombre }}</option>
        </select>
      </label>
      <div class="cad-dos">
        <CampNum etiqueta="Amplada" :model-value="p.ancho" :min="300" :max="8000" :disabled="!editable" @update:model-value="posa({ ancho: $event })" />
        <CampNum etiqueta="Alçada" :model-value="p.alto" :min="300" :max="4000" :disabled="!editable" @update:model-value="posa({ alto: $event })" />
        <CampNum etiqueta="Fondària" :model-value="p.fondo" :min="200" :max="1200" :disabled="!editable" @update:model-value="posa({ fondo: $event })" />
        <CampNum etiqueta="Sòcol" :model-value="p.zocalo" :min="0" :max="300" :disabled="!editable" @update:model-value="posa({ zocalo: $event })" />
      </div>
      <label class="cad-check"><input type="checkbox" :checked="entitat.cotas" :disabled="!editable" @change="$emit('canvia', { cotas: $event.target.checked })" /> Mostra les cotes</label>
      <button type="button" class="cad-boto ample" :disabled="!estat?.resultat" @click="$emit('llista')">Llista de tall</button>
    </section>

    <section>
      <header><h3>Mòduls</h3><button v-if="editable" type="button" class="cad-enllac" :disabled="p.modulos.length >= 12" @click="posa({ modulos: [...p.modulos, nouModul({ puertas: 1 })] })">Afegir</button></header>
      <div v-for="(m, i) in p.modulos" :key="i" class="cad-modul">
        <header>
          <strong>M{{ i + 1 }}</strong>
          <button v-if="editable && p.modulos.length > 1" type="button" class="cad-enllac perill" @click="treu(i)">Treure</button>
        </header>
        <div class="cad-dos">
          <CampNum etiqueta="Ample" buit="Auto" :model-value="m.ancho" :min="150" :max="3000" :disabled="!editable" @update:model-value="modul(i, { ancho: $event })" />
          <CampNum etiqueta="Portes" enter :model-value="m.puertas" :min="0" :max="2" :disabled="!editable" @update:model-value="modul(i, { puertas: $event })" />
          <CampNum etiqueta="Prestatges" enter :model-value="m.baldas" :min="0" :max="15" :disabled="!editable" @update:model-value="modul(i, { baldas: $event, posiciones_baldas: null })" />
          <CampNum etiqueta="Calaixos" enter :model-value="m.cajones" :min="0" :max="10" :disabled="!editable" @update:model-value="modul(i, { cajones: $event })" />
        </div>
        <label class="cad-check"><input type="checkbox" :checked="m.barra" :disabled="!editable" @change="modul(i, { barra: $event.target.checked })" /> Barra de penjar</label>
        <button v-if="editable && m.posiciones_baldas" type="button" class="cad-enllac" @click="modul(i, { posiciones_baldas: null })">Repartir prestatges per igual</button>
      </div>
    </section>

    <section>
      <h3>Materials</h3>
      <label v-for="c in MATERIALS" :key="c.clau" class="cad-camp ample">
        <span>{{ c.nom }}</span>
        <input type="text" maxlength="200" list="cad-cataleg" :value="p[c.clau]" :disabled="!editable" placeholder="Del catàleg o escriu-lo" @change="posa({ [c.clau]: $event.target.value })" />
      </label>
      <datalist id="cad-cataleg"><option v-for="m in cataleg" :key="m.id" :value="m.nombre" /></datalist>
    </section>

    <section v-if="estat?.resultat?.avisos.length">
      <h3>Avisos</h3>
      <ul class="cad-avis"><li v-for="a in estat.resultat.avisos" :key="a">{{ a }}</li></ul>
    </section>

    <details>
      <summary>Regles del taller <em>provisionals</em></summary>
      <div class="cad-dos">
        <CampNum v-for="r in REGLES" :key="r.clau" :etiqueta="r.nom" :model-value="p.reglas[r.clau]" :min="0" :disabled="!editable" @update:model-value="posa({ reglas: { ...p.reglas, [r.clau]: $event } })" />
      </div>
    </details>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import CampNum from './CampNum.vue';
import { REGLES, nouModul } from '@/editor/document';

const props = defineProps({ entitat: Object, estat: Object, cataleg: Array, editable: Boolean });
const emit = defineEmits(['canvia', 'llista']);

const MATERIALS = [{ clau: 'material_casco', nom: 'Casc' }, { clau: 'material_frentes', nom: 'Fronts' }];
const p = computed(() => props.entitat.parametros);
const vistes = computed(() => props.estat?.resultat?.vistas || [{ id: props.entitat.vista, nombre: '...' }]);

const posa = (canvis) => emit('canvia', { parametros: { ...p.value, ...canvis } });
const modul = (i, canvis) => posa({ modulos: p.value.modulos.map((m, j) => (j === i ? { ...m, ...canvis } : m)) });
function treu(i) {
  const modulos = p.value.modulos.filter((_, j) => j !== i);
  // Si tots els que queden tenen amplada fixa, l'últim absorbeix l'espai que sobra.
  if (modulos.every((m) => m.ancho !== null)) modulos[modulos.length - 1] = { ...modulos[modulos.length - 1], ancho: null };
  posa({ modulos });
}
</script>
