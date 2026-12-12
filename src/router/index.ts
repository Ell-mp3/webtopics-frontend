import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/posts/:slug', name: 'post', component: () => import('../views/PostView.vue') },
    { path: '/lezer', name: 'reader', component: () => import('../views/ReaderView.vue') },
    {
      path: '/webmentions',
      name: 'webmentions',
      component: () => import('../views/WebmentionsView.vue'),
    },
    { path: '/sparql', name: 'sparql', component: () => import('../views/SparqlView.vue') },
    { path: '/kaart', name: 'map', component: () => import('../views/MapView.vue') },
    {
      path: '/projectie',
      name: 'projection',
      component: () => import('../views/ProjectionView.vue'),
      meta: { bare: true },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

export default router
