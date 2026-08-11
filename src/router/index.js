import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/blogs',
    },
    {
      path: '/blogs',
      name: 'Blogs',
      component: () => import('../pages/Blogs.vue'),
    },
    {
      path: '/blogs/my',
      name: 'MyBlogs',
      component: () => import('../pages/Blogs.vue'),
      meta: { requiresAuth: true, mineOnly: true },
    },
    {
      path: '/blogs/:id',
      name: 'BlogDetail',
      component: () => import('../pages/BlogDetail.vue'),
      props: true,
    },
    {
      path: '/register',
      name: 'Register',
      component: () => import('../pages/Register.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/login',
      name: 'Login',
      component: () => import('../pages/Login.vue'),
      meta: { guestOnly: true },
    },
    {
      path: '/logout',
      name: 'Logout',
      component: () => import('../pages/Logout.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/profile',
      name: 'Profile',
      component: () => import('../pages/Profile.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('../pages/Error.vue'),
    },
  ],
})

router.beforeEach((to) => {
  const userStore = useUserStore()
  const hasToken = Boolean(localStorage.getItem('token'))
  const isLoggedIn = Boolean(userStore.user.id) || hasToken

  if (to.meta.requiresAuth && !isLoggedIn) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && isLoggedIn) {
    return { name: 'Blogs' }
  }

  return true
})

export default router
