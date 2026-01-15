import { http } from '@/utils/request.js'

/**
 * AI 图像生成 API
 */

/**
 * 生成图片
 * @param {Object} params - 生成参数
 * @param {string} params.prompt - 图片描述（已包含风格前缀）
 * @param {string} params.size - 图片尺寸 (如: '1024x1024')
 * @param {string} params.session_id - 会话ID
 * @returns {Promise} 返回生成的图片信息
 */
export const generateImage = (params) => {
    return http.post('/image/generate', params)
}

/**
 * 获取会话内图片列表（支持分页）
 * @param {Object} params - 查询参数
 * @param {string} params.session_id - 会话ID
 * @param {number} params.page - 页码，默认 1
 * @param {number} params.limit - 每页数量，默认 20
 * @param {Object} config - 请求配置
 * @returns {Promise} 返回图片列表和分页信息
 */
export const getSessionImages = (params, config = {}) => {
    return http.get('/image', params, config)
}

/**
 * 删除图片
 * @param {string} imageId - 图片ID
 * @returns {Promise} 返回删除结果
 */
export const deleteImage = (imageId) => {
    return http.delete(`/image/${imageId}`)
}

/**
 * 收藏图片
 * @param {string} imageId - 图片ID
 * @returns {Promise} 返回收藏结果
 */
export const collectImage = (imageId) => {
    return http.post('/image/collect', { image_id: imageId })
}

/**
 * 取消收藏图片
 * @param {string} imageId - 图片ID
 * @returns {Promise} 返回取消收藏结果
 */
export const uncollectImage = (imageId) => {
    return http.delete('/image/collect', { data: { image_id: imageId } })
}

/**
 * 获取收藏图片列表
 * @param {Object} params - 查询参数
 * @param {number} params.page - 页码，默认 1
 * @param {number} params.limit - 每页数量，默认 20
 * @param {Object} config - 请求配置
 * @returns {Promise} 返回收藏图片列表和分页信息
 */
export const getCollectedImages = (params = {}, config = {}) => {
    return http.get('/image/collected', params, config)
}

export default {
    generateImage,
    getSessionImages,
    deleteImage,
    collectImage,
    uncollectImage,
    getCollectedImages,
}
