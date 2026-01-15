import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes = [
    {
        path: '/',
        redirect: '/chat',
    },
    {
        path: '/login',
        name: 'Login',
        component: () => import('@/views/LoginView.vue'),
        meta: { title: '登录注册' },
    },
    {
        path: '/chat',
        name: 'Chat',
        component: () => import('@/views/ChatView.vue'),
        meta: { title: '聊天室', requiresAuth: true },
    },
    {
        path: '/notebook',
        name: 'Notebook',
        component: () => import('@/views/NotebookView.vue'),
        meta: { title: '笔记本', requiresAuth: true },
    },
    {
        path: '/aiStudio',
        name: 'AIStudio',
        component: () => import('@/views/AIStudioView.vue'),
        meta: { title: 'AI画室', requiresAuth: true },
    },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
})

// 路由守卫
router.beforeEach(async (to, from, next) => {
    const authStore = useAuthStore()

    // 检查是否需要认证
    if (to.meta.requiresAuth) {
        // 如果本地没有认证状态，尝试初始化认证
        if (!authStore.isLoggedIn) {
            try {
                await authStore.initAuth(to)
            } catch (error) {
                console.warn('认证初始化失败:', error)
            }

            // 再次检查认证状态
            if (!authStore.isLoggedIn) {
                next('/login')
                return
            }
        }
    }

    // 如果已登录且访问登录页，重定向到首页
    if (to.path === '/login' && authStore.isLoggedIn) {
        next('/')
        return
    }

    next()
})

export default router
