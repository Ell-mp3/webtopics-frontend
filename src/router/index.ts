import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const SITE_TITLE = 'Web Topics'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: 'Posts' } },
    {
      path: '/posts/:slug',
      name: 'post',
      component: () => import('../views/PostView.vue'),
      meta: { title: 'Post' },
    },
    {
      path: '/following',
      name: 'reader',
      component: () => import('../views/ReaderView.vue'),
      meta: { title: 'Following' },
    },
    {
      path: '/webmentions',
      name: 'webmentions',
      component: () => import('../views/WebmentionsView.vue'),
      meta: { title: 'Webmentions' },
    },
    {
      path: '/sparql',
      name: 'sparql',
      component: () => import('../views/SparqlView.vue'),
      meta: { title: 'SPARQL queries' },
    },
    {
      path: '/places',
      name: 'map',
      component: () => import('../views/MapView.vue'),
      meta: { title: "Places I've been" },
    },
    {
      path: '/projection',
      name: 'projection',
      component: () => import('../views/ProjectionView.vue'),
      meta: { bare: true, title: 'Live projection map' },
    },
    {
      path: '/more',
      name: 'more',
      component: () => import('../views/MoreView.vue'),
      meta: { title: 'More' },
    },

    { path: '/lezer', redirect: { name: 'reader' } },
    { path: '/kaart', redirect: { name: 'map' } },
    { path: '/projectie', redirect: { name: 'projection' } },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    if (to.path === from.path) return false
    return { top: 0 }
  },
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = title ? `${title} · ${SITE_TITLE}` : SITE_TITLE
})

export default router
