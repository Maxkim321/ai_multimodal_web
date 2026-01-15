import { http } from '@/utils/request.js'

// 认证相关API接口
export const authApi = {
    // 用户登录
    login: (data) => {
        const formData = new FormData()
        formData.append('username', data.username)
        formData.append('password', data.password)
        if (data.avatar) {
            formData.append('avatar', data.avatar)
        }
        return http.post('/auth/login', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            withCredentials: true, // 支持cookie
        })
    },

    // 用户注册
    register: (data) => {
        const formData = new FormData()
        formData.append('username', data.username)
        formData.append('password', data.password)
        if (data.avatar) {
            formData.append('avatar', data.avatar)
        }
        return http.post('/auth/register', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            withCredentials: true, // 支持cookie
        })
    },

    // 获取用户信息
    getUserInfo: () => http.get('/user/info', {}, { withCredentials: true }),

    // 刷新token
    refreshToken: (refreshToken) =>
        http.post(
            '/auth/refresh-token',
            { refresh_token: refreshToken },
            { withCredentials: true }
        ),

    // 用户登出
    logout: () => http.post('/auth/logout', {}, { withCredentials: true }),

    // 上传头像
    uploadAvatar: (file) => {
        const formData = new FormData()
        formData.append('avatar', file)
        return http.post('/user/avatar', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            withCredentials: true,
        })
    },
}

export default authApi
