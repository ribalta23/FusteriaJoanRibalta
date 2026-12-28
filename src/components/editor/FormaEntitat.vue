<script>
import { computed, h } from 'vue';
import { formesEntitat } from '@/editor/formes';

const RATLLES = { 'vector-effect': 'non-scaling-stroke' };

// Cada entitat és un component: en moure'n una, les altres no es tornen a dibuixar.
export default {
  name: 'FormaEntitat',
  props: {
    entitat: { type: Object, required: true },
    capa: { type: Object, required: true },
    lletra: { type: Number, required: true },
    resultat: { type: Object, default: null },
    estat: { type: String, default: '' },
  },
  setup(props) {
    const formes = computed(() => formesEntitat(props.entitat, props));
    return () => h('g', { class: ['forma', props.estat] }, formes.value.map((f, key) => {
      if (f.t === 'text') {
        return h('text', {
          key,
          transform: `translate(${f.x} ${f.y})${f.gir ? ` rotate(${f.gir})` : ''}`,
          'font-size': f.mida,
          fill: f.color,
          'text-anchor': f.ancora,
          'dominant-baseline': f.ancora === 'start' ? 'auto' : 'central',
        }, f.text);
      }
      const estil = {
        key, ...RATLLES, fill: f.fill || 'none', stroke: f.stroke,
        'stroke-width': f.fina ? 0.8 : 1.3, 'stroke-dasharray': f.dash ? '7 5' : null,
      };
      if (f.t === 'rect') return h('rect', { x: f.x, y: f.y, width: f.w, height: f.h, ...estil });
      if (f.t === 'cercle') return h('circle', { cx: f.x, cy: f.y, r: f.r, ...estil });
      return h('line', { x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2, ...estil });
    }));
  },
};
</script>
