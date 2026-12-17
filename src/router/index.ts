import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/posts/:slug', name: 'post', component: () => import('../views/PostView.vue') },
    { path: '/following', name: 'reader', component: () => import('../views/ReaderView.vue') },
    {
      path: '/webmentions',
      name: 'webmentions',
      component: () => import('../views/WebmentionsView.vue'),
    },
    { path: '/sparql', name: 'sparql', component: () => import('../views/SparqlView.vue') },
    { path: '/places', name: 'map', component: () => import('../views/MapView.vue') },
    {
      path: '/projection',
      name: 'projection',
      component: () => import('../views/ProjectionView.vue'),
      meta: { bare: true },
    },
    { path: '/more', name: 'more', component: () => import('../views/MoreView.vue') },

    // Old (Dutch) URLs keep working
    { path: '/lezer', redirect: { name: 'reader' } },
    { path: '/kaart', redirect: { name: 'map' } },
    { path: '/projectie', redirect: { name: 'projection' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

export default router
