<template>
  <div class="min-h-screen bg-gray-100">
    <div class="sticky top-0 z-40 bg-orange-600 shadow-lg">
      <div class="px-3 py-3 flex items-center justify-between gap-2">
        <div class="flex items-center gap-1 min-w-0">
          <router-link
            :to="isSuperuser ? '/area-privada' : '/control-horario'"
            aria-label="Tornar"
            class="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-white active:bg-white active:bg-opacity-20 transition"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </router-link>
          <h1 class="text-base font-bold text-white truncate">Dissenys</h1>
        </div>
        <router-link v-if="isSuperuser" to="/dissenys/nou" class="px-4 py-2 rounded-xl text-sm font-bold bg-white text-orange-700">Nou disseny</router-link>
      </div>
    </div>

    <div class="max-w-3xl mx-auto px-3 py-4">
      <div v-if="error" class="mb-4 p-3 rounded-xl border text-sm bg-red-50 text-red-800 border-red-200">{{ error }}</div>

      <div class="flex flex-col sm:flex-row gap-2 mb-3">
        <input v-model="cerca" type="search" placeholder="Cerca per nom o projecte..." aria-label="Cerca" class="flex-1 px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500" />
        <select v-model="filtre" aria-label="Filtra" class="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm">
          <option value="tots">Tots</option>
          <option value="amb">Amb projecte</option>
          <option value="sense">Sense projecte</option>
        </select>
      </div>

      <p v-if="carregant" class="text-center py-10 text-gray-500 text-sm">Carregant dissenys...</p>
      <div v-else-if="!dissenys.length && !error" class="bg-white rounded-2xl shadow-sm text-center py-12 px-4">
        <p class="text-sm text-gray-600">Encara no hi ha cap disseny.</p>
        <router-link v-if="isSuperuser" to="/dissenys/nou" class="inline-block mt-3 text-sm font-semibold text-orange-600">Crear el primer</router-link>
      </div>
      <p v-else-if="!filtrats.length && !error" class="text-center py-10 text-gray-500 text-sm">Cap disseny coincideix amb la cerca.</p>

      <div v-else-if="filtrats.length" class="bg-white rounded-2xl shadow-sm divide-y divide-gray-100 overflow-hidden">
        <div v-for="d in filtrats" :key="d.id" class="px-4 py-3 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-2">
          <router-link :to="`/dissenys/${d.id}`" class="min-w-0 flex-1 basis-full sm:basis-0">
            <div class="text-sm font-semibold text-gray-900 truncate">{{ d.nombre }}</div>
            <div class="text-xs text-gray-500">Modificat el {{ data(d.updated_at) }}</div>
          </router-link>
          <select
            v-if="isSuperuser"
            :value="d.proyecto_id || ''"
            :aria-label="`Projecte de ${d.nombre}`"
            class="flex-1 sm:flex-none sm:w-52 px-2 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700"
            @change="vincula(d, $event)"
          >
            <option value="">Sense projecte</option>
            <option v-for="p in projectes" :key="p.id" :value="p.id">{{ p.nombre }}</option>
          </select>
          <span v-else class="text-sm text-gray-500">{{ nomProjecte(d) || 'Sense projecte' }}</span>
          <button v-if="isSuperuser" class="text-red-600 text-xs font-semibold" @click="elimina(d)">Eliminar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '@/api';

const isSuperuser = localStorage.getItem('userRole') === 'superusuario';
const dissenys = ref([]);
const projectes = ref([]);
const carregant = ref(true);
const error = ref('');
const cerca = ref('');
const filtre = ref('tots');

const data = (d) => new Date(d).toLocaleDateString('ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
const nomProjecte = (d) => projectes.value.find((p) => p.id === d.proyecto_id)?.nombre || '';
const filtrats = computed(() => {
  const q = cerca.value.trim().toLowerCase();
  return dissenys.value.filter((d) => (filtre.value === 'tots' || (filtre.value === 'amb') === !!d.proyecto_id)
    && (!q || d.nombre.toLowerCase().includes(q) || nomProjecte(d).toLowerCase().includes(q)));
});

async function vincula(d, event) {
  const select = event.target;
  const projecte = projectes.value[select.selectedIndex - 1]?.id || null;
  try {
    await api.patch(`/disenos/${d.id}`, { proyecto_id: projecte });
    d.proyecto_id = projecte;
    error.value = '';
  } catch (e) {
    select.selectedIndex = projectes.value.findIndex((p) => p.id === d.proyecto_id) + 1;
    error.value = `No s'ha pogut vincular: ${e.message}`;
  }
}

async function elimina(d) {
  if (!confirm(`Vols eliminar el disseny «${d.nombre}»? No es pot desfer.`)) return;
  try {
    await api.delete(`/disenos/${d.id}`);
    dissenys.value = dissenys.value.filter((q) => q.id !== d.id);
    error.value = '';
  } catch (e) {
    error.value = `No s'ha pogut eliminar: ${e.message}`;
  }
}

onMounted(async () => {
  try {
    [dissenys.value, projectes.value] = await Promise.all([api.get('/disenos'), api.get('/proyectos')]);
  } catch (e) {
    error.value = `No s'han pogut carregar els dissenys: ${e.message}`;
  } finally {
    carregant.value = false;
  }
});
</script>
