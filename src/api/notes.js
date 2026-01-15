/**
 * 笔记管理 API 接口
 * 提供笔记的增删改查功能
 */

import { http } from '@/utils/request.js'

export const noteApi = {
    /**
     * 创建笔记
     * @param {Object} data - 笔记数据
     * @param {string} data.session_id - 会话ID
     * @param {string} data.title - 笔记标题
     * @param {string} data.content - 笔记内容
     * @returns {Promise} API响应
     */
    createNote: (data) => {
        return http.post('/notes', data)
    },

    /**
     * 获取笔记详情
     * @param {string} sessionId - 会话ID
     * @returns {Promise} API响应
     */
    getNote: (sessionId) => {
        return http.get(`/notes/${sessionId}`)
    },

    /**
     * 更新笔记
     * @param {string} sessionId - 会话ID
     * @param {Object} data - 更新数据
     * @param {string} data.title - 笔记标题
     * @param {string} data.content - 笔记内容
     * @returns {Promise} API响应
     */
    updateNote: (sessionId, data) => {
        return http.post(`/notes/${sessionId}`, data)
    },

    /**
     * AI辅助写作（流式）
     * @param {Object} data - 请求数据
     * @param {string} data.operation_type - 操作类型：polish|summary|translate|continue
     * @param {string} data.content - 待处理的文本内容
     * @returns {Promise} SSE流式响应
     */
    aiAssistStream: (data) => {
        return http.post('/notes/ai-assist/stream', data, {
            responseType: 'stream',
        })
    },
}
