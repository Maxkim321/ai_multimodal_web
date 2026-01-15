/**
 * 应用程序状态管理
 * 使用 Pinia 进行全局状态管理
 */

import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', {
    state: () => ({
        apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080',
    }),

    getters: {
        isDevelopment: (state) => {
            return state.apiBaseUrl.includes('localhost')
        },
    },
})

// 导出所有 store
export { useSessionStore } from './session.js'
export { usePromptStore } from './prompt.js'
export { useImageStore } from './image.js'
