/**
 * 聊天历史服务
 * 管理多轮对话的本地历史记录
 */

import { storageUtil } from '@/utils/storageUtil.js'

// 存储键名常量
const HISTORY_PREFIX = 'chat_history_'

// 最大保留消息条数
const MAX_MESSAGES = 20

class ChatHistoryService {
    /**
     * 获取本地存储的聊天历史
     * @param {string} sessionId - 会话ID
     * @returns {Array} 聊天历史消息数组
     */
    getLocalHistory(sessionId) {
        return storageUtil.get(`${HISTORY_PREFIX}${sessionId}`, [])
    }

    /**
     * 保存聊天历史到本地存储
     * @param {string} sessionId - 会话ID
     * @param {Array} messages - 消息数组
     */
    saveLocalHistory(sessionId, messages) {
        storageUtil.set(`${HISTORY_PREFIX}${sessionId}`, messages)
    }

    /**
     * 检查是否存在本地历史记录
     * @param {string} sessionId - 会话ID
     * @returns {boolean} 是否存在本地历史
     */
    hasLocalHistory(sessionId) {
        return storageUtil.exists(`${HISTORY_PREFIX}${sessionId}`)
    }

    /**
     * 智能初始化会话历史
     * @param {string} sessionId - 会话ID
     * @param {Array} serverRecords - 服务器返回的聊天记录
     * @returns {Array} 初始化后的聊天历史
     */
    initializeSessionHistory(sessionId, serverRecords = []) {
        // 如果本地已有历史记录，直接使用
        if (this.hasLocalHistory(sessionId)) {
            return this.getLocalHistory(sessionId)
        }

        // 如果本地没有历史记录，从服务器截取最近20条
        const truncatedHistory = this.truncateServerRecords(serverRecords)
        this.saveLocalHistory(sessionId, truncatedHistory)
        return truncatedHistory
    }

    /**
     * 将服务器聊天记录转换为消息格式
     * @param {Array} serverRecords - 服务器聊天记录
     * @returns {Array} 转换后的消息数组
     */
    convertServerRecords(serverRecords) {
        const messages = []
        serverRecords.forEach((record) => {
            // 添加用户消息
            messages.push({
                role: 'user',
                content: record.request_text,
            })
            // 添加AI回复
            messages.push({
                role: 'assistant',
                content: record.response_text,
            })
        })
        return messages
    }

    /**
     * 截取服务器聊天记录（最近N条）
     * @param {Array} serverRecords - 服务器聊天记录
     * @returns {Array} 截取后的消息数组
     */
    truncateServerRecords(serverRecords) {
        // 每条记录包含1个user消息和1个assistant消息，所以截取条数为MAX_MESSAGES/2
        const recordsToKeep = Math.floor(MAX_MESSAGES / 2)
        const recentRecords = serverRecords.slice(-recordsToKeep)
        const messages = this.convertServerRecords(recentRecords)

        // 确保不超过MAX_MESSAGES条（双重保险）
        return this.limitMessages(messages)
    }

    /**
     * 批量追加消息（用于一次性添加用户消息和AI回复，也可单条追加）
     * @param {string} sessionId - 会话ID
     * @param {Array|Object} messages - 消息数组或单条消息对象
     */
    appendMessages(sessionId, messages) {
        const history = this.getLocalHistory(sessionId)
        if (Array.isArray(messages)) {
            history.push(...messages)
        } else if (messages) {
            history.push(messages)
        }
        // 限制历史记录条数
        const limitedHistory = this.limitMessages(history)
        this.saveLocalHistory(sessionId, limitedHistory)
    }

    /**
     * 限制消息数量
     * @param {Array} messages - 消息数组
     * @returns {Array} 限制后的消息数组
     */
    limitMessages(messages) {
        if (messages.length > MAX_MESSAGES) {
            return messages.slice(-MAX_MESSAGES)
        }
        return messages
    }

    /**
     * 清空聊天历史（保存空数组）
     * @param {string} sessionId - 会话ID
     */
    clearHistory(sessionId) {
        // 保存空数组到本地存储
        this.saveLocalHistory(sessionId, [])
    }

    /**
     * 构建发送给AI的消息数组
     * @param {string} sessionId - 会话ID
     * @param {string} userMessage - 用户当前输入的消息
     * @returns {Array} 构建好的消息数组
     */
    buildMessagesArray(sessionId, userMessage) {
        const history = this.getLocalHistory(sessionId)

        // 构建完整的上下文消息数组（包含历史记录 + 当前用户消息）
        const messages = [
            ...history,
            {
                role: 'user',
                content: userMessage,
            },
        ]

        return messages
    }

    /**
     * 删除会话相关的所有本地数据
     * @param {string} sessionId - 会话ID
     */
    removeSession(sessionId) {
        storageUtil.remove(`${HISTORY_PREFIX}${sessionId}`)
    }
}

export default new ChatHistoryService()
