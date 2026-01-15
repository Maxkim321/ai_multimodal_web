import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import router from '@/router'
import { authApi } from '@/api/auth'
import { storageUtil } from '@/utils/storageUtil'

export const useAuthStore = defineStore('auth', () => {
    // State
    // 注意：token现在存储在httpOnly cookie中，前端无法直接访问
    // 这里的token主要用于状态判断
    const token = ref('')
    const userInfo = ref(storageUtil.get('userInfo', {}))
    const isLoading = ref(false)

    // Getters
    // 修改认证状态判断逻辑：优先检查用户信息，其次检查 token
    const isLoggedIn = computed(() => {
        // 如果有用户信息且有用户ID，认为已登录
        return !!(userInfo.value && userInfo.value.user_id) || !!token.value
    })
    const user = computed(() => userInfo.value)
    const userRole = computed(() => userInfo.value?.role || 'user')

    // 设置token（仅用于前端状态管理，实际token存储在httpOnly cookie中）
    const setToken = (newToken) => {
        token.value = newToken
        // 不再在前端存储token，token由服务器通过httpOnly cookie管理
    }

    // 设置用户信息
    const setUserInfo = (info) => {
        userInfo.value = info
        storageUtil.set('userInfo', info)
    }

    // 登录
    const login = async (credentials) => {
        isLoading.value = true
        try {
            const response = await authApi.login(credentials)

            // 根据API文档，后端返回的数据结构
            if (response.status === 0) {
                const { user, token } = response.data

                setToken('authenticated') // 标记为已认证状态，实际token在httpOnly cookie中
                setUserInfo(user)

                ElMessage.success(response.message || '登录成功')
                return response.data
            } else {
                throw new Error(response.message || '登录失败')
            }
        } catch (error) {
            console.error('登录错误:', error)
            ElMessage.error(error.message || '登录失败')
            throw error
        } finally {
            isLoading.value = false
        }
    }

    // 注册
    const register = async (userData) => {
        isLoading.value = true
        try {
            const response = await authApi.register(userData)

            // 根据API文档，后端返回的数据结构
            if (response.status === 0) {
                const { user, token } = response.data

                // 注册成功后自动登录
                setToken('authenticated') // 标记为已认证状态，实际token在httpOnly cookie中
                setUserInfo(user)

                ElMessage.success(response.message || '注册成功')
                return response.data
            } else {
                throw new Error(response.message || '注册失败')
            }
        } catch (error) {
            console.error('注册错误:', error)
            ElMessage.error(error.message || '注册失败')
            throw error
        } finally {
            isLoading.value = false
        }
    }

    // 登出
    const logout = async () => {
        try {
            // 调用后端登出接口
            await authApi.logout()
        } catch (error) {
            console.error('登出接口调用失败:', error)
        }

        // 清除本地数据
        token.value = ''
        userInfo.value = {}

        // 清空所有本地存储
        storageUtil.clear()

        // httpOnly cookie由服务器端管理，前端无法直接清除

        ElMessage.success('已退出登录')

        // 为确保内存状态彻底重置，执行全页面刷新并跳转到登录页
        // 使用 replace 避免回退到退出前页面
        if (typeof window !== 'undefined') {
            // 轻微延时，保证提示可见
            setTimeout(() => {
                window.location.replace('/login')
            }, 100)
        } else {
            // 兜底：在极端环境下使用路由跳转
            router.replace('/login')
        }
    }

    // 清除token（仅清除前端状态，httpOnly cookie由服务器管理）
    const clearToken = () => {
        token.value = ''
        // httpOnly cookie由服务器端管理，前端无法直接清除
    }

    // 初始化认证状态
    const initAuth = async (currentRoute = null) => {
        // 如果传入了当前路由，检查是否需要认证
        if (currentRoute && !currentRoute.meta.requiresAuth) {
            return
        }

        // 无论 localStorage 中是否有用户信息，都尝试调用 getUserInfo
        // 因为 httpOnly cookie 可能仍然存在且有效
        try {
            const response = await authApi.getUserInfo()

            if (response.status === 0) {
                // 成功获取用户信息，说明 token 有效
                setUserInfo(response.data.user || response.data)
                token.value = 'authenticated' // 标记为已认证状态
            } else {
                throw new Error(response.message || '获取用户信息失败')
            }
        } catch (error) {
            // 如果是 401 错误，说明 token 无效或过期
            if (error.response && error.response.status === 401) {
                // 清除本地数据
                token.value = ''
                userInfo.value = {}

                // 清空所有本地存储
                storageUtil.clear()

                // 不自动跳转，让路由守卫处理
            } else {
                // 网络错误或其他错误，尝试使用本地缓存
                const savedUserInfo = storageUtil.get('userInfo')
                if (savedUserInfo && Object.keys(savedUserInfo).length > 0) {
                    try {
                        userInfo.value = savedUserInfo
                        token.value = 'authenticated' // 使用本地缓存
                    } catch (parseError) {
                        storageUtil.remove('userInfo')
                    }
                }
            }
        }
    }

    return {
        // State
        token,
        userInfo,
        isLoading,
        // Getters
        isLoggedIn,
        user,
        userRole,
        // Actions
        setToken,
        setUserInfo,
        login,
        register,
        logout,
        clearToken,
        initAuth,
    }
})
