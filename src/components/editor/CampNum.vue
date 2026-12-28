<template>
  <label class="cad-camp">
    <span>{{ etiqueta }}</span>
    <input
      ref="el"
      type="text"
      inputmode="decimal"
      :value="mostrat"
      :placeholder="buit"
      :disabled="disabled"
      @focus="$event.target.select()"
      @change="confirma($event.target.value)"
      @keydown.enter="$event.target.blur()"
      @keydown.esc.stop="$event.target.value = mostrat; $event.target.blur()"
      @keydown.up.prevent="pas($event, 1)"
      @keydown.down.prevent="pas($event, -1)"
    />
  </label>
</template>

<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  etiqueta: { type: String, required: true },
  modelValue: { type: Number, default: null },
  // Si té text, el camp es pot deixar buit (null) i es mostra com a ajuda.
  buit: { type: String, default: '' },
  min: { type: Number, default: -1e6 },
  max: { type: Number, default: 1e6 },
  enter: Boolean,
  disabled: Boolean,
});
const emit = defineEmits(['update:modelValue']);
const el = ref(null);
const mostrat = computed(() => (props.modelValue === null ? '' : String(Math.round(props.modelValue * 100) / 100).replace('.', ',')));

function envia(valor) {
  let v = Math.max(props.min, Math.min(props.max, valor));
  if (props.enter) v = Math.round(v);
  if (v !== props.modelValue) emit('update:modelValue', v);
  el.value.value = String(v).replace('.', ',');
}
function confirma(text) {
  const net = text.trim().replace(',', '.');
  if (net === '' && props.buit) {
    if (props.modelValue !== null) emit('update:modelValue', null);
    return;
  }
  const v = Number(net);
  if (net === '' || !Number.isFinite(v)) el.value.value = mostrat.value;
  else envia(v);
}
function pas(event, signe) {
  const actual = Number(event.target.value.replace(',', '.'));
  if (event.target.value !== '' && Number.isFinite(actual)) envia(actual + signe * (event.shiftKey && !props.enter ? 10 : 1));
}
</script>
