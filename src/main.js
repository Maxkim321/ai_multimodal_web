/**
 * 应用程序主入口文件
 * 负责初始化 Vue 应用、注册插件和挂载应用
 */

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'

// 样式导入
import 'element-plus/dist/index.css'
import './styles/index.scss'

// 应用组件和路由
import App from './App.vue'
import router from './router'

/**
 * 创建 Vue 应用实例
 */
const app = createApp(App)

/**
 * 注册 Pinia 状态管理
 */
const pinia = createPinia()
app.use(pinia)

/**
 * 注册 Element Plus UI 组件库
 * 配置中文语言包
 */
app.use(ElementPlus, {
    locale: zhCn,
    size: 'default', // 设置组件默认尺寸
})

/**
 * 注册 Element Plus 图标组件
 * 自动注册所有图标，方便在模板中使用
 */
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
}

/**
 * 注册 Vue Router 路由
 */
app.use(router)

app.mount('#app')

/**
 * 在应用挂载后初始化认证状态
 */
import { useAuthStore } from '@/stores/auth'
const authStore = useAuthStore()
// 等待路由准备好后再初始化认证状态
router.isReady().then(() => {
    // 获取当前路由信息
    const currentRoute = router.currentRoute.value
    authStore.initAuth(currentRoute)
})
