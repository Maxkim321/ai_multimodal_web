/**
 * 聊天API模块
 * 处理快速对话和深度思考的SSE流式响应
 */

const API_BASE_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}/api/v1`

/**
 * 解析SSE数据流
 * @param {string} data - SSE数据
 * @returns {Object|null} 解析后的数据对象
 */
function parseSSEData(data) {
    try {
        // SSE格式：data: {...}
        if (data.startsWith('data: ')) {
            const jsonStr = data.slice(6).trim()
            if (jsonStr === '[DONE]') {
                return { done: true }
            }
            return JSON.parse(jsonStr)
        }
        return null
    } catch (error) {
        console.error('解析SSE数据失败:', error)
        return null
    }
}

/**
 * 处理SSE流式响应的通用函数
 * @param {Response} response - Fetch响应对象
 * @param {Function} onChunk - 接收数据块的回调函数
 * @returns {Promise<void>}
 */
async function handleSSEStream(response, onChunk) {
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
        while (true) {
            const { done, value } = await reader.read()

            if (done) {
                onChunk({ type: 'done' })
                break
            }

            // 解码数据并添加到缓冲区
            buffer += decoder.decode(value, { stream: true })

            // 按行分割并处理
            const lines = buffer.split('\n')
            buffer = lines.pop() || '' // 保留最后一个不完整的行

            for (const line of lines) {
                if (line.trim()) {
                    const parsed = parseSSEData(line)
                    if (parsed) {
                        if (parsed.status === 0 && parsed.data) {
                            // 正常数据
                            if (parsed.data.status === 'completed') {
                                onChunk({ type: 'done' })
                            } else if (parsed.data.content) {
                                onChunk({
                                    type: 'content',
                                    content: parsed.data.content,
                                    contentType: parsed.data.type || 'answer',
                                })
                            }
                        } else if (parsed.status !== 0) {
                            // 错误信息
                            onChunk({
                                type: 'error',
                                error: parsed.msg || '请求失败',
                            })
                        }
                    }
                }
            }
        }
    } catch (error) {
        console.error('SSE流处理失败:', error)
        onChunk({
            type: 'error',
            error: error.message || '流处理失败',
        })
    }
}

/**
 * 发送聊天请求的通用函数
 * @param {string} endpoint - API端点
 * @param {Object} requestBody - 请求体
 * @param {Function} onChunk - 接收数据块的回调函数
 * @returns {Promise<void>}
 */
async function sendChatRequest(endpoint, requestBody, onChunk) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify(requestBody),
        })

        if (!response.ok) {
            const errorText = await response.text()
            console.error('API响应错误:', response.status, errorText)
            throw new Error(`HTTP error! status: ${response.status}`)
        }

        // 使用通用SSE流处理函数
        await handleSSEStream(response, onChunk)
    } catch (error) {
        console.error('聊天API调用失败:', error)
        onChunk({
            type: 'error',
            error: error.message || '网络请求失败',
        })
    }
}

/**
 * 快速对话API调用
 * @param {Object} params - 请求参数
 * @param {Array} params.messages - 消息列表
 * @param {string} params.session_id - 会话ID
 * @param {Function} onChunk - 接收数据块的回调函数
 * @returns {Promise<void>}
 */
export async function quickThink({ messages, session_id }, onChunk) {
    const requestBody = {
        messages,
        session_id,
        temperature: 0.7,
        max_tokens: 2000,
    }

    await sendChatRequest('/chat/quick-think', requestBody, onChunk)
}

/**
 * 深度思考API调用
 * @param {Object} params - 请求参数
 * @param {Array} params.messages - 消息列表
 * @param {string} params.session_id - 会话ID
 * @param {Function} onChunk - 接收数据块的回调函数
 * @returns {Promise<void>}
 */
export async function deepThink({ messages, session_id }, onChunk) {
    const requestBody = {
        messages,
        session_id,
        temperature: 0.7,
        max_output_tokens: 4096,
        thinking: {
            type: 'enabled',
        },
    }

    await sendChatRequest('/chat/deep-think', requestBody, onChunk)
}
