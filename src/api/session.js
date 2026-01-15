/**
 * 会话管理 API 接口
 * 提供会话的增删改查功能
 */

import { http } from '@/utils/request.js'

export const sessionApi = {
    /**
     * 创建会话
     * @param {Object} data - 会话数据
     * @param {string} data.name - 会话名称
     * @param {string} data.type - 会话类型 (CHAT, IMAGE, NOTE)
     * @returns {Promise} 创建结果
     */
    createSession: (data) => {
        return http.post('/sessions', data)
    },

    /**
     * 获取会话列表
     * @param {Object} params - 查询参数
     * @param {string} params.type - 会话类型筛选 (可选)
     * @param {number} params.page - 页码 (默认 1)
     * @param {number} params.limit - 每页数量 (默认 20)
     * @returns {Promise} 会话列表
     */
    getSessionList: (params = {}) => {
        return http.get('/sessions', params)
    },

    /**
     * 获取会话详情
     * @param {string} sessionId - 会话ID
     * @param {Object} params - 查询参数
     * @param {number} params.page - 页码 (默认 1)
     * @param {number} params.limit - 每页数量 (默认 20)
     * @returns {Promise} 会话详情
     */
    getSessionDetail: (sessionId, params = {}) => {
        return http.get(`/sessions/${sessionId}`, params)
    },

    /**
     * 更新会话名称
     * @param {string} sessionId - 会话ID
     * @param {Object} data - 更新数据
     * @param {string} data.name - 新会话名称
     * @returns {Promise} 更新结果
     */
    updateSession: (sessionId, data) => {
        return http.patch(`/sessions/${sessionId}`, data)
    },

    /**
     * 删除会话
     * @param {string} sessionId - 会话ID
     * @param {Object} params - 查询参数
     * @param {boolean} params.delete_related_data - 是否删除关联数据 (默认 false)
     * @returns {Promise} 删除结果
     */
    deleteSession: (sessionId, params = {}) => {
        return http.delete(`/sessions/${sessionId}`, { params })
    },
}

export default sessionApi
