import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'plans',
    component: () => import('./views/PlanListView.vue'),
  },
  {
    path: '/:planId',
    name: 'plan-detail',
    component: () => import('./views/PlanDetailView.vue'),
    props: true,
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
