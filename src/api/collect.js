/**
 * 聊天记录收藏相关 API
 * @module api/collect
 */

import request from '@/utils/request'

/**
 * 批量收藏聊天记录
 * @param {Array<String>} chatIds - 聊天记录ID数组，每项为response_id
 * @returns {Promise<{collect_batch_id: string, collected_count: number, message: string}>} 收藏结果
 *
 * @example
 * const result = await collectChatRecords(['resp_123', 'resp_456'])
 * console.log('收藏批次ID:', result.collect_batch_id)
 * console.log('收藏数量:', result.collected_count)
 */
export function collectChatRecords(chatIds) {
    return request({
        url: '/chat/collect',
        method: 'post',
        data: {
            chat_ids: chatIds,
        },
    })
}

/**
 * 批量取消收藏聊天记录
 * @param {Array<String>} chatIds - 聊天记录ID数组，每项为response_id
 * @returns {Promise<{uncollected_count: number, message: string}>} 取消收藏结果
 *
 * @example
 * const result = await uncollectChatRecords(['resp_123', 'resp_456'])
 * console.log('取消收藏数量:', result.uncollected_count)
 */
export function uncollectChatRecords(chatIds) {
    return request({
        url: '/chat/collect',
        method: 'delete',
        data: {
            chat_ids: chatIds,
        },
    })
}

/**
 * 获取用户收藏的聊天记录列表
 * @param {Number} page - 页码，默认 1
 * @param {Number} limit - 每页记录数，默认 20
 * @returns {Promise<{records: Array, pagination: {page: number, limit: number, total: number, total_pages: number, has_next: boolean, has_prev: boolean}}>} 收藏列表和分页信息
 *
 * @example
 * const { records, pagination } = await getCollectedRecords(1, 20)
 * console.log('收藏列表:', records)
 * console.log('总页数:', pagination.total_pages)
 * console.log('总记录数:', pagination.total)
 */
export function getCollectedRecords(page = 1, limit = 20) {
    return request({
        url: '/chat/collect',
        method: 'get',
        params: {
            page,
            limit,
        },
    })
}
