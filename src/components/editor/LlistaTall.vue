<template>
  <div class="cad-modal" @click.self="$emit('tanca')" @keydown.esc.stop="$emit('tanca')">
    <div ref="caixa" class="cad-dialeg" role="dialog" aria-modal="true" aria-label="Llista de tall" tabindex="-1">
      <header><h2>Llista de tall</h2><button type="button" class="cad-boto" @click="$emit('tanca')">Tancar</button></header>
      <p>Mides de tall en mm, amb el cantell ja descomptat. El llarg és el sentit de la veta. Les regles són provisionals: revisa-les abans de tallar.</p>
      <div class="cad-taula">
        <table>
          <thead><tr><th>Peça</th><th>Mòduls</th><th class="n">Ut.</th><th class="n">Llarg</th><th class="n">Ample</th><th class="n">Gruix</th><th>Cantells</th><th>Tauler</th></tr></thead>
          <tbody>
            <tr v-for="(p, i) in resultat.piezas" :key="i">
              <td>{{ p.nombre }}</td><td>{{ p.modulos }}</td><td class="n"><strong>{{ p.cantidad }}</strong></td>
              <td class="n">{{ formatMm(p.corte_largo) }}</td><td class="n">{{ formatMm(p.corte_ancho) }}</td><td class="n">{{ formatMm(p.grosor) }}</td>
              <td>{{ textCantells(p) }}</td><td>{{ p.grupo }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="cad-totals">
        <dl><dt>Ferratges</dt><dd v-for="h in resultat.herrajes" :key="h.nombre"><span>{{ h.nombre }}</span><strong>{{ h.cantidad }}</strong></dd></dl>
        <dl>
          <dt>Material net, sense retall</dt>
          <dd v-for="t in resultat.totales" :key="t.grupo + t.grosor"><span>{{ t.grupo }} {{ formatMm(t.grosor) }} mm</span><strong>{{ t.m2.toLocaleString('ca-ES') }} m²</strong></dd>
          <dd><span>Cantell</span><strong>{{ resultat.metros_canto.toLocaleString('ca-ES') }} m</strong></dd>
        </dl>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { formatMm, textCantells } from '@/editor/formes';

defineProps({ resultat: { type: Object, required: true } });
defineEmits(['tanca']);
const caixa = ref(null);
onMounted(() => caixa.value.focus());
</script>
