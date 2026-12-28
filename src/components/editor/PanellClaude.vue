<template>
  <form class="cad-claude" aria-label="Dissenya amb Claude" @submit.prevent="envia">
    <header>
      <strong>Dissenya amb Claude</strong>
      <button type="button" class="cad-ico petit" aria-label="Tancar" title="Tancar (Esc)" @click="$emit('tanca')"><svg class="ico" viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
    </header>

    <div v-if="converses.length || ocupat || error" ref="fil" class="fil" aria-live="polite">
      <template v-for="(c, i) in converses" :key="i">
        <p class="peticio">{{ c.peticion }}</p>
        <p>{{ c.respuesta }}</p>
      </template>
      <p v-if="ocupat" class="peticio">{{ enCurs }}</p>
      <p v-if="ocupat" class="ocupat">Dibuixant... {{ segons }} s</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </div>
    <div v-else class="exemples">
      <button v-for="e in exemples" :key="e" type="button" @click="text = e; camp.focus()">{{ e }}</button>
    </div>

    <div class="entrada">
      <textarea
        ref="camp" v-model="text" rows="2" maxlength="4000" aria-label="Què vols dibuixar o canviar?"
        :placeholder="seleccionats ? `Què vols canviar ${seleccionats === 1 ? 'de l\'objecte seleccionat' : `dels ${seleccionats} objectes seleccionats`}?` : 'Descriu el moble o el canvi, amb les mides que sàpigues'"
        @keydown.enter.exact.prevent="envia" @keydown.esc.stop="$emit('tanca')"
      ></textarea>
      <button v-if="ocupat" type="button" class="cad-boto" @click="$emit('cancela')">Cancel·lar</button>
      <button v-else type="submit" class="cad-boto principal" :disabled="!text.trim()">Dibuixar</button>
    </div>
  </form>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  converses: { type: Array, required: true },
  enCurs: { type: String, default: '' }, // petició que s'està fent
  error: { type: String, default: '' },
  seleccionats: { type: Number, default: 0 },
  buit: Boolean,
});
const emit = defineEmits(['envia', 'cancela', 'tanca']);

const text = ref('');
const camp = ref(null);
const fil = ref(null);
const segons = ref(0);
const ocupat = computed(() => !!props.enCurs);
const exemples = computed(() => (props.buit
  ? ['Armari de 240 x 220, tres mòduls: calaixos, barra i prestatges', 'Taula de menjador de 180 x 90 amb alçat i planta', 'Prestatgeria oberta de 120 x 200, fondària 30']
  : ['Fes-ho 10 cm més ample', 'Afegeix les cotes que falten', 'Dibuixa la planta al costat']));

function envia() {
  const peticio = text.value.trim();
  if (!peticio || ocupat.value) return;
  emit('envia', peticio);
  text.value = '';
}

let rellotge;
watch(ocupat, (si) => {
  clearInterval(rellotge);
  segons.value = 0;
  if (si) rellotge = setInterval(() => { segons.value += 1; }, 1000);
}, { immediate: true });
watch(() => [props.converses.length, props.enCurs, props.error], async () => {
  await nextTick();
  if (fil.value) fil.value.scrollTop = fil.value.scrollHeight;
});
onMounted(() => camp.value.focus());
onBeforeUnmount(() => clearInterval(rellotge));
defineExpose({ recupera(peticio) { if (!text.value) text.value = peticio; } });
</script>
