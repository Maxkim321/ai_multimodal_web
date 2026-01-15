// API模块统一导出
export { default as authApi } from './auth.js'
export { sessionApi } from './session.js'
export { quickThink, deepThink } from './chat.js'
export * from './collect.js' // 收藏相关 API
export { promptTypeApi, promptApi } from './prompt.js' // 提示词相关 API
export { default as aiWritingApi } from './aiWriting.js' // AI写作相关 API
export { noteApi } from './notes.js' // 笔记相关 API
export * from './image.js' // 图像生成相关 API
export { http } from '@/utils/request.js'
