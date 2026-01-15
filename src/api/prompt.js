/**
 * 提示词相关 API 接口
 * 包括提示词分类管理和提示词管理
 */

import { http } from '@/utils/request.js'

/**
 * 提示词分类管理 API
 */
export const promptTypeApi = {
    /**
     * 创建提示词分类
     * @param {string} name - 分类名称
     * @returns {Promise} API响应
     */
    createType(name) {
        return http.post('/prompt/types', { name })
    },

    /**
     * 获取提示词分类列表
    //  * @returns {Promise} API响应
     */
    getTypes() {
        return http.get('/prompt/types')
    },

    /**
     * 删除提示词分类
     * @param {string} typeId - 分类ID
     * @returns {Promise} API响应
     */
    deleteType(typeId) {
        return http.delete(`/prompt/types/${typeId}`)
    },
}

/**
 * 提示词管理 API
 */
export const promptApi = {
    /**
     * 获取提示词列表
     * @param {string} typeId - 分类ID（可选）
     * @returns {Promise} API响应
     */
    getPrompts(typeId = null) {
        const params = typeId ? { type_id: typeId } : {}
        return http.get('/prompt/list', { params })
    },

    /**
     * 批量创建提示词
     * @param {Array} prompts - 提示词数组
     * @returns {Promise} API响应
     */
    createPrompts(prompts) {
        return http.post('/prompt/batch', { prompts })
    },

    /**
     * 更新提示词
     * @param {string} promptId - 提示词ID
     * @param {string} title - 标题
     * @param {string} content - 内容
     * @returns {Promise} API响应
     */
    updatePrompt(promptId, title, content) {
        return http.post('/prompt/update', { prompt_id: promptId, title, content })
    },

    /**
     * 删除提示词
     * @param {string} promptId - 提示词ID
     * @returns {Promise} API响应
     */
    deletePrompt(promptId) {
        return http.delete('/prompt/delete', { data: { prompt_id: promptId } })
    },

    /**
     * 增加提示词使用次数
     * @param {string} promptId - 提示词ID
     * @returns {Promise} API响应
     */
    incrementUsage(promptId) {
        return http.post('/prompt/usage', { prompt_id: promptId })
    },
}
