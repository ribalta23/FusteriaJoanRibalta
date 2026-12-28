<template>
  <section class="cad-capes">
    <header><h3>Capes</h3><button v-if="editable" type="button" class="cad-enllac" @click="afegeix">Afegir</button></header>
    <div v-for="c in capes" :key="c.id" class="cad-capa" :class="{ activa: c.id === activa, oculta: !c.visible }">
      <button type="button" :aria-label="`${c.visible ? 'Amagar' : 'Mostrar'} ${c.nombre}`" :title="c.visible ? 'Amagar' : 'Mostrar'" @click="posa(c, { visible: !c.visible })">
        <svg viewBox="0 0 20 20"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" /><circle v-if="c.visible" cx="10" cy="10" r="2.3" /><path v-else d="M4 16L16 4" /></svg>
      </button>
      <button type="button" :disabled="!editable" :aria-label="`${c.bloqueada ? 'Desbloquejar' : 'Bloquejar'} ${c.nombre}`" :title="c.bloqueada ? 'Desbloquejar' : 'Bloquejar'" @click="posa(c, { bloqueada: !c.bloqueada })">
        <svg viewBox="0 0 20 20"><path :d="c.bloqueada ? 'M5 9h10v8H5zM7 9V6.5a3 3 0 016 0V9' : 'M5 9h10v8H5zM7 9V6a3 3 0 015.8-1'" /></svg>
      </button>
      <input type="color" :value="c.color" :disabled="!editable" :aria-label="`Color de ${c.nombre}`" @change="posa(c, { color: $event.target.value })" />
      <button type="button" class="nom" :title="'Dibuixar en aquesta capa'" @click="$emit('activa', c.id)" @dblclick="editant = editable ? c.id : null">
        <input v-if="editant === c.id" v-focus type="text" maxlength="60" :value="c.nombre" @blur="reanomena(c, $event)" @keydown.enter="$event.target.blur()" />
        <template v-else>{{ c.nombre }}</template>
      </button>
      <button type="button" :disabled="!editable" :title="c.discontinua ? 'Línia discontínua' : 'Línia contínua'" :aria-label="`Tipus de línia de ${c.nombre}`" @click="posa(c, { discontinua: !c.discontinua })">
        <svg viewBox="0 0 20 20"><path d="M2 10h16" :stroke-dasharray="c.discontinua ? '4 2.5' : null" /></svg>
      </button>
      <button v-if="editable && capes.length > 1 && !ocupades.has(c.id)" type="button" :aria-label="`Eliminar ${c.nombre}`" title="Eliminar la capa buida" @click="$emit('canvia', capes.filter((q) => q.id !== c.id))">
        <svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15" /></svg>
      </button>
      <span v-else></span>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue';
import { nouId } from '@/editor/geometria';

const props = defineProps({ capes: Array, activa: String, ocupades: Set, editable: Boolean });
const emit = defineEmits(['canvia', 'activa']);
const editant = ref(null);
const vFocus = { mounted: (el) => { el.focus(); el.select(); } };

const posa = (capa, canvis) => emit('canvia', props.capes.map((c) => (c.id === capa.id ? { ...c, ...canvis } : c)));
function reanomena(capa, event) {
  const nombre = event.target.value.trim();
  editant.value = null;
  if (nombre && nombre !== capa.nombre) posa(capa, { nombre });
}
function afegeix() {
  const id = nouId();
  const colors = ['#c792ea', '#f78c6c', '#82aaff', '#c3e88d', '#ff8fa3'];
  emit('canvia', [...props.capes, {
    id, nombre: `Capa ${props.capes.length + 1}`, color: colors[props.capes.length % colors.length],
    discontinua: false, visible: true, bloqueada: false,
  }]);
  emit('activa', id);
}
</script>
