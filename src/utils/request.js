import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import router from '@/router'
import { storageUtil } from '@/utils/storageUtil'

// 创建axios实例
const request = axios.create({
    baseURL: `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}/api/v1`,
    timeout: 20000,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true, // 支持cookie传输
})

// Loading管理
let loadingCount = 0
let loadingInstance = null

// 登录过期提示管理
let isShowingLoginExpiredAlert = false

const showLoading = () => {
    if (loadingCount === 0) {
        loadingInstance = ElMessage({
            message: '加载中...',
            type: 'info',
            duration: 0,
            showClose: true,
        })
    }
    loadingCount++
}

const hideLoading = () => {
    loadingCount--
    if (loadingCount === 0 && loadingInstance) {
        loadingInstance.close()
        loadingInstance = null
    }
}

// 请求拦截器
request.interceptors.request.use(
    (config) => {
        // 显示loading
        if (config.showLoading !== false) {
            showLoading()
        }

        // 注释掉手动添加token的逻辑，现在使用 httpOnly cookie
        // const authStore = useAuthStore()
        // if (authStore.token) {
        //     config.headers.Authorization = `Bearer ${authStore.token}`
        // }

        // 清理GET请求空参数
        if (config.method === 'get' && config.params) {
            Object.keys(config.params).forEach((key) => {
                if (
                    config.params[key] === '' ||
                    config.params[key] === null ||
                    config.params[key] === undefined
                ) {
                    delete config.params[key]
                }
            })
        }

        return config
    },
    (error) => {
        hideLoading()
        return Promise.reject(error)
    }
)

// 响应拦截器
request.interceptors.response.use(
    (response) => {
        // 隐藏loading
        hideLoading()

        // 统一解析数据
        const { data } = response
        if (data.status === 200 || data.status === 0) {
            // 返回完整的响应数据，让调用方自己处理
            return data
        } else {
            // 业务错误处理
            ElMessage.error(data.message || '请求失败')
            return Promise.reject(new Error(data.message || '请求失败'))
        }
    },
    (error) => {
        // 隐藏loading
        hideLoading()

        if (error.response) {
            const { status, data } = error.response

            switch (status) {
                case 401:
                    // 登录过期处理
                    const authStore = useAuthStore()

                    // 防止重复弹出登录过期提示
                    if (isShowingLoginExpiredAlert) {
                        break
                    }

                    // 清除所有认证相关状态
                    authStore.clearToken()
                    authStore.setUserInfo({})

                    // 清空所有本地存储
                    storageUtil.clear()

                    // httpOnly cookie由服务器端管理，前端无法直接清除

                    // 检查当前路由是否需要认证，如果不需要则不显示提示框
                    const currentRoute = router.currentRoute.value
                    if (currentRoute.meta.requiresAuth) {
                        isShowingLoginExpiredAlert = true
                        ElMessageBox.alert('登录已过期，请重新登录', '提示', {
                            confirmButtonText: '确定',
                            type: 'warning',
                        })
                            .then(() => {
                                router.push('/login')
                            })
                            .finally(() => {
                                // 重置标志位，允许下次登录过期时再次提示
                                isShowingLoginExpiredAlert = false
                            })
                    }
                    break

                case 403:
                    ElMessage.error('没有权限访问')
                    break

                case 404:
                    ElMessage.error('请求的资源不存在')
                    break

                case 500:
                    ElMessage.error('服务器内部错误')
                    break

                default:
                    ElMessage.error(data?.message || `请求失败 (${status})`)
            }
        } else if (error.request) {
            ElMessage.error('网络错误，请检查网络连接')
        } else {
            ElMessage.error('请求配置错误')
        }

        return Promise.reject(error)
    }
)

// 封装请求方法
export const http = {
    get: (url, params, config = {}) => request.get(url, { params, ...config }),
    post: (url, data, config = {}) => request.post(url, data, config),
    put: (url, data, config = {}) => request.put(url, data, config),
    delete: (url, config = {}) => request.delete(url, config),
    patch: (url, data, config = {}) => request.patch(url, data, config),
}

export default request
