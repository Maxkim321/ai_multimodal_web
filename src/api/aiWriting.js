// AI写作相关API

/**
 * AI写作助手流式接口
 * 后端已处理所有验证和流式数据解析，前端只需处理SSE连接
 * @param {Object} params - 请求参数
 * @param {string} params.operation_type - 操作类型: polish|summary|translate|continue
 * @param {string} params.content - 待处理的文本内容
 * @param {Function} onMessage - 消息回调函数
 * @param {Function} onError - 错误回调函数
 * @param {Function} onComplete - 完成回调函数
 * @returns {Object} 包含close方法的对象
 */
export const aiAssistStream = (params, { onMessage, onError, onComplete }) => {
    const { operation_type, content } = params
    const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
    const url = `${baseURL}/api/v1/notes/ai-assist/stream`
    const controller = new AbortController()

    // 启动SSE请求
    const fetchSSE = async () => {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'text/event-stream',
                    'Cache-Control': 'no-cache',
                },
                body: JSON.stringify({ operation_type, content }),
                signal: controller.signal,
                credentials: 'include',
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const reader = response.body.getReader()
            const decoder = new TextDecoder()

            while (true) {
                const { done, value } = await reader.read()
                if (done) break

                const chunk = decoder.decode(value, { stream: true })
                const lines = chunk.split('\n')

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6))

                            if (data.status === 0) {
                                if (data.data.status === 'completed') {
                                    onComplete?.()
                                    return
                                } else if (data.data.content) {
                                    onMessage?.(data.data.content)
                                }
                            } else {
                                onError?.(new Error(data.msg || 'AI处理失败'))
                                return
                            }
                        } catch (parseError) {
                            console.error('解析SSE数据失败:', parseError)
                        }
                    }
                }
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                onError?.(error)
            }
        }
    }

    fetchSSE()

    return {
        close: () => controller.abort(),
    }
}

/**
 * 获取AI写作操作类型的中文名称
 * @param {string} operationType - 操作类型
 * @returns {string} 中文名称
 */
export const getOperationTypeLabel = (operationType) => {
    const labelMap = {
        polish: '润色',
        summary: '总结',
        translate: '翻译',
        continue: '续写',
    }
    return labelMap[operationType] || '处理'
}

/**
 * 获取AI写作操作类型的描述
 * @param {string} operationType - 操作类型
 * @returns {string} 描述文本
 */
export const getOperationTypeDescription = (operationType) => {
    const descriptionMap = {
        polish: '优化语言表达，提升可读性和专业性',
        summary: '提取核心观点，生成简洁摘要',
        translate: '翻译为目标语言，保持原意和语境',
        continue: '基于现有内容智能续写，保持风格一致',
    }
    return descriptionMap[operationType] || 'AI智能处理'
}

export default {
    aiAssistStream,
    getOperationTypeLabel,
    getOperationTypeDescription,
}
