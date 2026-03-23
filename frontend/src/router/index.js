import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/auth/LoginView.vue'
import AdminListView from '@/views/admin/AdminListView.vue'
import AdminCreateView from '@/views/admin/AdminCreateView.vue' 
import AdminLoginLogView from '@/views/admin/AdminLoginLogView.vue' 
import PointHistoryView from '@/views/admin/PointHistoryView.vue'


const routes = [
  { path: '/', name: 'login', component: LoginView },

  { path: '/admin/users', name: 'admin-users', component: AdminListView, meta: { requiresAuth: true } },
  { path: '/admin/users/create', name: 'admin-users-create', component: AdminCreateView, meta: { requiresAuth: true } },
  { path: '/admin/users/logs', name: 'admin-users-logs', component: AdminLoginLogView, meta: { requiresAuth: true } },
  { path: '/admin/points/history', name: 'admin-points-history', component: PointHistoryView, meta: { requiresAuth: true } },

]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem("admin_token")

  if (to.meta?.requiresAuth && !token) {
    return next({ path: "/login" })
  }
  next()
})

export default router
