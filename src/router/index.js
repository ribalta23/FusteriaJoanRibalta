import { createRouter, createWebHistory } from 'vue-router'
import AlbumView from '../views/AlbumView.vue'
import AreaPrivada from '../views/AreaPrivada.vue'
import ControlHorario from '../views/ControlHorario.vue'
import ControlUsuario from '../views/ControlUsuario.vue'
import GestionImagenes from '../views/GestionImagenes.vue'
import GestionUsuarios from '../views/GestionUsuarios.vue'
import GeneracioInformes from '../views/GeneracioInformes.vue'
import Calendari from '../views/Calendari.vue'
import ProjectesDashboard from '../views/ProjectesDashboard.vue'
import ProjecteFitxa from '../views/ProjecteFitxa.vue'
import Dissenys from '../views/Dissenys.vue'
import Login from '../views/Login.vue'
import { isAuthenticated } from '@/api';

// La pàgina principal i la de privacitat són de la landing (carpeta landing/), fora de Vue:
// s'hi va amb una càrrega completa. En local la serveix `npm run dev:landing`.
const LANDING = import.meta.env.DEV ? 'http://localhost:4321' : ''
const goToLanding = (to) => {
  window.location.assign(LANDING + to.fullPath)
  return false
}
const Buit = { render: () => null }

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Buit,
      beforeEnter: goToLanding,
    },
    {
      path: '/album',
      name: 'album',
      component: AlbumView,
    },
    {
      path: '/login',
      name: 'login',
      component: Login,
    },
    { 
      path: '/area-privada', 
      component: AreaPrivada, 
      meta: { requiereAuth: true, requiresSuperuser: true } 
    },
    { 
      path: '/control-horario', 
      component: ControlHorario, 
      meta: { requiereAuth: true } 
    },
    { 
      path: '/control-usuario', 
      component: ControlUsuario, 
      meta: { requiereAuth: true, requiresSuperuser: true } 
    },
    { 
      path: '/gestio-imatges', 
      component: GestionImagenes, 
      meta: { requiereAuth: true, requiresSuperuser: true } 
    },
    {
      path: '/gestio-usuaris',
      component: GestionUsuarios,
      meta: { requiereAuth: true, requiresSuperuser: true }
    },
    {
      path: '/informes',
      component: GeneracioInformes,
      meta: { requiereAuth: true, requiresSuperuser: true }
    },
    {
      path: '/calendari',
      component: Calendari,
      meta: { requiereAuth: true }
    },
    {
      path: '/projectes',
      component: ProjectesDashboard,
      meta: { requiereAuth: true }
    },
    {
      path: '/projectes/:id',
      component: ProjecteFitxa,
      meta: { requiereAuth: true }
    },
    {
      path: '/dissenys',
      component: Dissenys,
      meta: { requiereAuth: true }
    },
    {
      // id = 'nou' per crear-ne un; ?projecte=<id> el vincula i hi torna en sortir
      path: '/dissenys/:id',
      component: () => import('../views/EditorDisseny.vue'),
      meta: { requiereAuth: true }
    },
    {
      path: '/privacitat',
      name: 'privacy',
      component: Buit,
      beforeEnter: goToLanding,
    },
  ],
})

router.beforeEach((to, from, next) => {
  const requiereAuth = to.matched.some(record => record.meta.requiereAuth);
  const requiresSuperuser = to.matched.some(record => record.meta.requiresSuperuser);

  if (requiereAuth) {
    if (!isAuthenticated()) {
      next('/login');
    } else {
      if (requiresSuperuser) {
        const userRole = localStorage.getItem('userRole');
        if (userRole !== 'superusuario') {
          next('/control-horario');
          return;
        }
      }
      next();
    }
  } else {
    next();
  }
});

export default router
