<template>
    <div class="chat-view">
        <div class="main-content">
            <SidePanel :current-chat-id="currentChatId" @select-chat="selectChat" @create-chat="createChat"
                @edit-chat="editChat" @delete-chat="deleteChat" />

            <main class="chat-main">
                <div class="chat-container">
                    <div class="chat-messages" ref="messagesContainer" @scroll="handleScroll">
                        <!-- 空状态提示 -->
                        <div v-if="!currentChatId || currentMessages.length === 0" class="empty-state">
                            <div class="empty-content">
                                <el-icon :size="64" class="empty-icon">
                                    <ChatDotRound />
                                </el-icon>
                                <p class="empty-text">请输入你的问题</p>
                            </div>
                        </div>

                        <!-- 顶部加载更多（粘性显示） -->
                        <div class="load-more-bar" v-if="currentChatId && currentMessages.length > 0">
                            <span v-if="!pagination.hasMore && !isLoadingMore" class="no-more">没有更多数据了</span>
                            <span v-else-if="isLoadingMore" class="loading-text">正在加载...</span>
                        </div>

                        <!-- 顶部占位 -->
                        <div v-if="currentMessages.length > 0" :style="{ height: paddingTop + 'px' }"></div>

                        <!-- 可见区域渲染（虚拟列表） -->
                        <template v-if="visibleItems.length > 0">
                            <div v-for="message in visibleItems" :key="message.id" :ref="setItemRef(message.id)"
                                class="virtual-row">
                                <ChatMessage :message="message" :is-select-mode="isSelectMode"
                                    :is-collect-mode="isCollectMode" :is-selected="isMessageSelected(message)"
                                    @enter-select-mode="enterSelectMode" @enter-collect-mode="enterCollectMode"
                                    @toggle-select="toggleSelectMessage" @uncollect="handleUncollectSingle" />
                            </div>
                        </template>

                        <!-- 底部占位 -->
                        <div v-if="currentMessages.length > 0" :style="{ height: paddingBottom + 'px' }"></div>
                    </div>
                </div>

                <ChatInput ref="chatInputRef" @send-message="sendMessage" @clear-history="handleClearHistory" />
            </main>
        </div>

        <FloatingButtons @toggle-prompts-panel="togglePromptsPanel"
            @refresh-collect-status="handleRefreshCollectStatus" />

        <!-- 提示词面板 -->
        <PromptsPanel :is-open="showPromptsPanel" @update:is-open="showPromptsPanel = $event"
            @select-prompt="handleSelectPrompt" />

        <!-- 下载浮窗 -->
        <DownloadPanel v-if="!isCollectMode" :show="isSelectMode" :selected-count="selectedMessages.size"
            @preview="showPreviewModal" @cancel="exitSelectMode" />

        <!-- 收藏浮窗 -->
        <DownloadPanel v-if="!isSelectMode" :show="isCollectMode" :selected-count="selectedMessages.size" mode="collect"
            @preview="handleBatchCollect" @cancel="exitCollectMode" />

        <!-- 下载预览弹窗 -->
        <DownloadPreviewModal v-model="showDownloadPreview" :messages="previewMessages" @close="closePreviewModal" />
    </div>
</template>

<script setup>
import { ref, computed, reactive, nextTick, watch, onMounted, onUnmounted } from 'vue'
import { createVirtualScroller } from '@/utils/virtualScrollUtil.js'
import SidePanel from '@/components/SidePanel.vue'
import ChatMessage from '@/components/ChatMessage.vue'
import ChatInput from '@/components/ChatInput.vue'
import FloatingButtons from '@/components/FloatingButtons.vue'
import PromptsPanel from '@/components/PromptsPanel.vue'
import DownloadPanel from '@/components/DownloadPanel.vue'
import DownloadPreviewModal from '@/components/DownloadPreviewModal.vue'
import { ElMessage } from 'element-plus'
import { useSessionStore } from '@/stores/session.js'
import { quickThink, deepThink } from '@/api/chat.js'
import chatHistoryService from '@/services/chatHistoryService.js'
import { collectChatRecords, uncollectChatRecords } from '@/api/collect.js'

const sessionStore = useSessionStore()

const currentChatId = ref('')
const messagesContainer = ref(null)
const chatInputRef = ref(null)
// 标志：是否正在 sendMessage 中创建会话（防止 watch 触发时覆盖消息）
const isCreatingSessionInSendMessage = ref(false)

// 提示词面板状态
const showPromptsPanel = ref(false)

// 聊天消息数据
const chatMessages = ref({})
// 记录每个会话已加载的聊天记录ID用于去重
const seenRecordIdsMap = ref({}) // { [sessionId: string]: Set<number> }

const getSeenSet = (sessionId) => {
    if (!seenRecordIdsMap.value[sessionId]) {
        // 使用 Set 存储记录ID，仅用于逻辑去重
        seenRecordIdsMap.value[sessionId] = new Set()
    }
    return seenRecordIdsMap.value[sessionId]
}

// 当前会话全部消息列表
const currentMessages = computed(() => chatMessages.value[currentChatId.value] || [])

// 分页信息（来自 store）
const pagination = computed(() => sessionStore.getPaginationState(currentChatId.value))

// 虚拟滚动：使用工具封装
const scroller = createVirtualScroller({ estimateItemHeight: 120, pageSize: 20, toRowCountPerRecord: 2, bufferMultiplier: 0.75 })
const paddingTop = scroller.paddingTop
const paddingBottom = scroller.paddingBottom
const visibleItems = scroller.visibleItems
const setItemRef = scroller.setItemRef
// 自定义滚动处理：先更新虚拟范围，再在顶部阈值自动加载
const handleScroll = () => {
    scroller.onScroll()
    const container = messagesContainer.value
    if (!container || isLoadingMore.value) return
    const nearTop = container.scrollTop <= 40
    if (nearTop && pagination.value?.hasMore) {
        loadOlder()
    }
}
const computeVisibleRange = scroller.computeVisibleRange
const measureAndUpdate = scroller.measureVisible
const scrollToBottomUtil = scroller.scrollToBottom
const rememberScrollForPrepend = scroller.rememberScrollForPrepend
const restoreScrollAfterPrepend = scroller.restoreScrollAfterPrepend
const isLoadingMore = ref(false)

// 加载聊天消息
const loadChatMessages = async (sessionId) => {
    // 验证会话ID是否属于当前模块（CHAT）
    if (!sessionStore.isValidSessionForModule(sessionId, 'CHAT')) {
        // 静默处理，不调用接口
        return
    }

    // 如果正在 sendMessage 中创建会话，且有消息，则跳过加载
    if (isCreatingSessionInSendMessage.value && chatMessages.value[sessionId] && chatMessages.value[sessionId].length > 0) {
        return
    }

    try {
        const sessionDetail = await sessionStore.loadSessionDetail(sessionId)
        if (sessionDetail && sessionDetail.chat_records) {
            // 初始化会话历史（用于多轮对话上下文）
            chatHistoryService.initializeSessionHistory(sessionId, sessionDetail.chat_records)

            // 转换聊天记录格式（用于页面显示）
            const messages = []
            const seen = getSeenSet(sessionId)
            seen.clear()
            sessionDetail.chat_records.forEach((record, index) => {
                seen.add(record.id)
                // 添加用户消息
                messages.push({
                    id: `${sessionId}-user-${record.id}`,
                    type: 'user',
                    content: record.request_text,
                    timestamp: record.create_time
                })

                // 添加AI回复，包含收藏状态
                messages.push({
                    id: `${sessionId}-ai-${record.id}`,
                    type: 'ai',
                    content: record.response_text,
                    thinking: record.think_text || '', // 包含思考过程
                    timestamp: record.create_time + 1000, // AI回复稍晚一点
                    isCollected: !!record.collection_time, // 根据 collection_time 判断是否已收藏
                    responseId: record.response_id // 保存 response_id 用于收藏操作
                })
            })

            chatMessages.value[sessionId] = messages
            await scroller.setItems(messages)
            // 初次加载滚动到底部
            await scrollToBottomUtil()
        } else {
            // 如果正在 sendMessage 中创建会话，不要清空已有消息
            if (isCreatingSessionInSendMessage.value && chatMessages.value[sessionId] && chatMessages.value[sessionId].length > 0) {
                return
            }
            chatMessages.value[sessionId] = []
        }
    } catch (error) {
        console.error('加载聊天消息失败:', error)
        chatMessages.value[sessionId] = []
    }
}

// 监听当前会话变化，加载对应的聊天记录
watch(() => sessionStore.currentSessionId, async (newSessionId) => {
    if (newSessionId && newSessionId !== currentChatId.value) {
        // 如果正在 sendMessage 中创建会话，直接跳过加载，让 sendMessage 自己管理消息
        if (isCreatingSessionInSendMessage.value) {
            // 只更新 currentChatId，不加载消息，让 sendMessage 继续执行
            currentChatId.value = newSessionId
            return
        }

        currentChatId.value = newSessionId

        // 检查是否已有显示消息
        const hasDisplayMessages = chatMessages.value[newSessionId] && chatMessages.value[newSessionId].length > 0

        if (hasDisplayMessages) {
            // 如果已有显示消息，直接滚动到底部
            await scroller.setItems(chatMessages.value[newSessionId])
            await scrollToBottomUtil()
        } else {
            // 如果没有显示消息，调用API获取聊天记录
            await loadChatMessages(newSessionId)
        }
    }
})

// 组件挂载时初始化
onMounted(async () => {
    // 绑定虚拟滚动容器
    scroller.attachContainer(messagesContainer.value)

    // 等待会话 store 初始化完成
    if (sessionStore.currentSessionId) {
        currentChatId.value = sessionStore.currentSessionId

        // 检查是否已有显示消息
        const hasDisplayMessages = chatMessages.value[sessionStore.currentSessionId] && chatMessages.value[sessionStore.currentSessionId].length > 0

        if (!hasDisplayMessages) {
            // 如果没有显示消息，调用API获取聊天记录
            await loadChatMessages(sessionStore.currentSessionId)
        } else {
            // 初始化虚拟范围
            await scroller.setItems(chatMessages.value[sessionStore.currentSessionId])
        }
    }
})

const selectChat = (chatId) => {
    sessionStore.selectSession(chatId)
}

const createChat = (newChat) => {
    // 新会话创建后，SidePanel 会自动更新 currentSessionId
    // 这里只需要确保消息容器为空
    chatMessages.value[newChat.id] = []
    scrollToBottom()
}

const editChat = (chat) => {
    // 编辑功能已在 SidePanel 中实现
    console.log('编辑聊天:', chat)
}

const deleteChat = (chat) => {
    // 删除功能已在 SidePanel 中实现
    // 这里需要清理本地消息缓存和历史记录
    delete chatMessages.value[chat.id]
    delete seenRecordIdsMap.value[chat.id]
    chatHistoryService.removeSession(chat.id)

    // 如果删除的是当前会话，清空当前会话状态和虚拟滚动器
    if (currentChatId.value === chat.id) {
        currentChatId.value = ''
        scroller.setItems([])
    }
}

const sendMessage = async (content, modelType = 'quick') => {
    // 如果没有当前会话，自动创建新会话
    if (!currentChatId.value) {
        // 设置标志，防止 watch 触发时覆盖消息
        isCreatingSessionInSendMessage.value = true
        try {
            const newSession = await sessionStore.createSession({
                name: '新对话',
                type: 'CHAT'
            })
            if (newSession) {
                // 先初始化消息数组，避免 watch 触发时覆盖
                chatMessages.value[newSession.session_id] = []
                // 然后设置 currentChatId，这时 watch 会触发，但 hasDisplayMessages 会是 false
                // 我们需要在 watch 中检查 isCreatingSessionInSendMessage 标志
                currentChatId.value = newSession.session_id
                // 等待响应式更新完成，确保当前会话ID已设置
                await nextTick()
            } else {
                isCreatingSessionInSendMessage.value = false
                ElMessage.error('创建会话失败，请稍后重试')
                return
            }
        } catch (error) {
            isCreatingSessionInSendMessage.value = false
            console.error('创建会话失败:', error)
            ElMessage.error('创建会话失败，请稍后重试')
            return
        }
    }

    // 添加用户消息到本地缓存
    const userMessage = {
        id: `${currentChatId.value}-user-${Date.now()}`,
        type: 'user',
        content,
        timestamp: Date.now()
    }

    if (!chatMessages.value[currentChatId.value]) {
        chatMessages.value[currentChatId.value] = []
    }

    chatMessages.value[currentChatId.value].push(userMessage)

    // 清除标志，允许正常的 watch 触发
    if (isCreatingSessionInSendMessage.value) {
        isCreatingSessionInSendMessage.value = false
    }

    // 立即更新虚拟滚动器，确保空状态消失
    await scroller.setItems(chatMessages.value[currentChatId.value])
    await scrollToBottomUtil()

    // 创建AI消息占位符
    const aiMessageId = `${currentChatId.value}-ai-${Date.now()}`
    const aiMessage = {
        id: aiMessageId,
        type: 'ai',
        content: '',
        thinking: '', // 用于深度思考模型的思维链
        isTyping: true, // 显示打字机效果
        timestamp: Date.now()
    }
    chatMessages.value[currentChatId.value].push(aiMessage)
    // 更新虚拟范围与高度
    await scroller.setItems(chatMessages.value[currentChatId.value])

    // 添加标志防止重复处理done事件
    let isDoneProcessed = false

    // 构建包含历史上下文的消息数组
    const messages = chatHistoryService.buildMessagesArray(currentChatId.value, content)

    // 调用对应的API
    const apiCall = modelType === 'deep' ? deepThink : quickThink

    try {
        // 设置发送状态
        if (chatInputRef.value) {
            chatInputRef.value.setSendingState(true)
        }

        await apiCall(
            {
                messages,
                session_id: currentChatId.value
            },
            (chunk) => {
                if (chunk.type === 'content') {
                    // 流式更新消息内容
                    const messageIndex = chatMessages.value[currentChatId.value].findIndex(
                        msg => msg.id === aiMessageId
                    )

                    if (messageIndex !== -1) {
                        // 使用 Vue 3 的响应式更新方式
                        const currentMessages = chatMessages.value[currentChatId.value]
                        const targetMessage = currentMessages[messageIndex]

                        if (chunk.contentType === 'thinking') {
                            // 思维链内容
                            targetMessage.thinking += chunk.content
                        } else {
                            // 最终回答内容
                            targetMessage.content += chunk.content
                            // 开始接收内容时隐藏打字机效果
                            if (targetMessage.isTyping) {
                                targetMessage.isTyping = false
                            }
                        }

                        // 使用 nextTick 优化性能，避免频繁更新
                        nextTick(() => {
                            scrollToBottom()
                            measureAndUpdate()
                        })
                    }
                } else if (chunk.type === 'error') {
                    ElMessage.error(chunk.error)
                } else if (chunk.type === 'done') {
                    // 防止重复处理done事件
                    if (isDoneProcessed) {
                        return
                    }
                    isDoneProcessed = true

                    // 完成，保存用户消息和AI回复到本地历史
                    const messageIndex = chatMessages.value[currentChatId.value].findIndex(
                        msg => msg.id === aiMessageId
                    )
                    if (messageIndex !== -1) {
                        const aiResponse = chatMessages.value[currentChatId.value][messageIndex].content

                        // 同时添加用户消息和AI回复
                        chatHistoryService.appendMessages(currentChatId.value, [
                            { role: 'user', content: content },
                            { role: 'assistant', content: aiResponse }
                        ])
                    }
                }
            }
        )
    } catch (error) {
        console.error('发送消息失败:', error)

        // 根据错误类型显示不同的提示
        if (error.message.includes('Failed to fetch')) {
            ElMessage.error('网络连接失败，请检查网络连接')
        } else if (error.message.includes('401')) {
            ElMessage.error('登录已过期，请重新登录')
        } else {
            ElMessage.error('发送消息失败，请重试')
        }
    } finally {
        // 重置发送状态
        if (chatInputRef.value) {
            chatInputRef.value.setSendingState(false)
        }
    }
}

// 加载更早消息（向上翻页）
const loadOlder = async () => {
    if (!currentChatId.value || !pagination.value?.hasMore || isLoadingMore.value) return
    const container = messagesContainer.value
    if (!container) return

    // 验证会话ID是否属于当前模块（CHAT）
    if (!sessionStore.isValidSessionForModule(currentChatId.value, 'CHAT')) {
        // 静默处理，不调用接口
        return
    }

    isLoadingMore.value = true
    const prevScrollHeight = rememberScrollForPrepend()
    try {
        const data = await sessionStore.loadMoreMessages(currentChatId.value)
        if (data && data.chat_records) {
            const newMsgs = []
            const seen = getSeenSet(currentChatId.value)
            data.chat_records.forEach((record) => {
                if (seen.has(record.id)) return
                seen.add(record.id)
                newMsgs.push({
                    id: `${currentChatId.value}-user-${record.id}-old`,
                    type: 'user',
                    content: record.request_text,
                    timestamp: record.create_time,
                })
                newMsgs.push({
                    id: `${currentChatId.value}-ai-${record.id}-old`,
                    type: 'ai',
                    content: record.response_text,
                    thinking: record.think_text || '',
                    timestamp: record.create_time + 1000,
                    isCollected: !!record.collection_time, // 根据 collection_time 判断是否已收藏
                    responseId: record.response_id // 保存 response_id 用于收藏操作
                })
            })
            // 预置到当前会话消息前面
            const list = chatMessages.value[currentChatId.value] || []
            chatMessages.value[currentChatId.value] = [...newMsgs, ...list]
            // 维护滚动位置不跳动并更新虚拟区
            await scroller.setItems(chatMessages.value[currentChatId.value])
            await restoreScrollAfterPrepend(prevScrollHeight)
        }
    } catch (e) {
        console.error('加载更多失败:', e)
        ElMessage.error('加载更多失败，请稍后重试')
    } finally {
        isLoadingMore.value = false
    }
}

// 防抖滚动函数（仅用于发送消息后滚动到底部）
let scrollTimeout = null
const scrollToBottom = async () => {
    await nextTick()
    if (messagesContainer.value) {
        // 清除之前的定时器
        if (scrollTimeout) {
            clearTimeout(scrollTimeout)
        }
        // 防抖处理，避免频繁滚动
        scrollTimeout = setTimeout(() => {
            messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
            computeVisibleRange()
        }, 50)
    }
}

// 是否接近底部（仅接近底部时才自动滚动，避免上翻加载时跳到底部）
const isNearBottom = () => {
    const c = messagesContainer.value
    if (!c) return false
    const delta = c.scrollHeight - (c.scrollTop + c.clientHeight)
    return delta <= 80 // 阈值：80px 内视为接近底部
}

// 监听消息变化：仅在接近底部时，自动滚动到底部
watch(currentMessages, () => {
    if (isNearBottom()) {
        scrollToBottom()
    }
}, { deep: true })


// 初始化时滚动到底部
nextTick(() => {
    scrollToBottom()
})

// 组件卸载时清理定时器
onUnmounted(() => {
    if (scrollTimeout) {
        clearTimeout(scrollTimeout)
        scrollTimeout = null
    }
    // 清理虚拟滚动内部资源
    scroller.cleanup?.()
})

// 提示词面板相关方法
const togglePromptsPanel = () => {
    showPromptsPanel.value = !showPromptsPanel.value
}

const handleSelectPrompt = (prompt) => {
    // 将选中的提示词填入输入框
    if (chatInputRef.value) {
        chatInputRef.value.fillPrompt(prompt)
    }
    // 关闭提示词面板
    showPromptsPanel.value = false
}

// 清空历史上下文
const handleClearHistory = () => {
    if (!currentChatId.value) {
        ElMessage.warning('请先选择一个对话')
        return
    }

    // 清空本地历史记录（保存空数组，设置清空标识）
    chatHistoryService.clearHistory(currentChatId.value)
    ElMessage.success('历史上下文已清空，AI将开始新的对话')
}

// ============ 批量下载功能 ============
// 批量下载选择模式
const isSelectMode = ref(false)
// 已选择的消息（使用 Set 存储消息 ID）
const selectedMessages = ref(new Set())
// 下载预览弹窗状态
const showDownloadPreview = ref(false)

// ============ 批量收藏功能 ============
// 批量收藏选择模式
const isCollectMode = ref(false)

// 进入下载选择模式
const enterSelectMode = (message) => {
    isSelectMode.value = true
    isCollectMode.value = false
    // 默认选中触发的消息
    selectedMessages.value.clear()
    selectedMessages.value.add(message.id)
}

// 退出下载选择模式
const exitSelectMode = () => {
    isSelectMode.value = false
    selectedMessages.value.clear()
}

// 进入收藏选择模式
const enterCollectMode = (message) => {
    isCollectMode.value = true
    isSelectMode.value = false
    // 默认选中触发的消息
    selectedMessages.value.clear()
    selectedMessages.value.add(message.id)
}

// 退出收藏选择模式
const exitCollectMode = () => {
    isCollectMode.value = false
    selectedMessages.value.clear()
}

// 判断消息是否被选中
const isMessageSelected = (message) => {
    return selectedMessages.value.has(message.id)
}

// 切换消息选中状态
const toggleSelectMessage = (message) => {
    if (selectedMessages.value.has(message.id)) {
        selectedMessages.value.delete(message.id)
    } else {
        selectedMessages.value.add(message.id)
    }
}

// 显示下载预览弹窗
const showPreviewModal = () => {
    if (selectedMessages.value.size === 0) {
        ElMessage.warning('请至少选择一条对话')
        return
    }
    showDownloadPreview.value = true
}

// 关闭下载预览弹窗
const closePreviewModal = () => {
    showDownloadPreview.value = false
    // 关闭预览后退出选择模式
    exitSelectMode()
}

// 准备预览消息数据
const previewMessages = computed(() => {
    const messages = []
    const allMessages = currentMessages.value

    // 获取所有选中的消息
    const selectedIds = Array.from(selectedMessages.value)

    // 按照消息顺序处理
    for (let i = 0; i < allMessages.length; i++) {
        const msg = allMessages[i]

        // 只处理被选中的 AI 消息
        if (msg.type === 'ai' && selectedIds.includes(msg.id)) {
            // 查找对应的用户消息（前一条）
            const userMsg = i > 0 ? allMessages[i - 1] : null

            messages.push({
                id: msg.id,
                userMessage: userMsg?.type === 'user' ? userMsg.content : '',
                aiMessage: msg.content,
                thinking: msg.thinking || ''
            })
        }
    }

    return messages
})

// ============ 收藏功能实现 ============
// 获取消息的 response_id
const getResponseId = (messageId) => {
    const sessionId = currentChatId.value
    if (sessionId && chatMessages.value[sessionId]) {
        const message = chatMessages.value[sessionId].find(msg => msg.id === messageId)
        if (message && message.responseId && typeof message.responseId === 'string') {
            return message.responseId.trim()
        }
    }
    return null
}

// 单条取消收藏
const handleUncollectSingle = async (message) => {
    const responseId = getResponseId(message.id)
    if (!responseId) {
        ElMessage.error('无法获取消息ID')
        return
    }

    try {
        await uncollectChatRecords([responseId])
        // 更新消息的收藏状态
        updateMessageCollectStatus(message.id, false)
        ElMessage.success('取消收藏成功')
    } catch (error) {
        console.error('取消收藏失败:', error)
        ElMessage.error(error.message || '取消收藏失败')
    }
}

// 批量收藏
const handleBatchCollect = async () => {
    if (selectedMessages.value.size === 0) {
        ElMessage.warning('请至少选择一条对话')
        return
    }

    // 获取所有选中消息的 response_id（只处理AI回复消息）
    const responseIds = []
    const sessionId = currentChatId.value
    const allMessages = chatMessages.value[sessionId] || []

    for (const messageId of selectedMessages.value) {
        // 只处理AI回复消息
        const message = allMessages.find(msg => msg.id === messageId)
        if (message && message.type === 'ai') {
            const responseId = getResponseId(messageId)
            if (responseId) {
                responseIds.push(responseId)
            }
        }
    }

    if (responseIds.length === 0) {
        ElMessage.error('未找到可收藏的消息，请确保选择的是已保存的AI回复消息')
        return
    }

    try {
        const result = await collectChatRecords(responseIds)
        // 更新所有选中消息的收藏状态
        for (const messageId of selectedMessages.value) {
            updateMessageCollectStatus(messageId, true)
        }
        ElMessage.success(result.message || `成功收藏 ${result.collected_count} 条记录`)
        // 退出收藏模式
        exitCollectMode()
    } catch (error) {
        console.error('批量收藏失败:', error)
        ElMessage.error(error.message || '批量收藏失败')
    }
}

// 更新消息的收藏状态
const updateMessageCollectStatus = (messageId, isCollected) => {
    const sessionId = currentChatId.value
    if (!sessionId || !chatMessages.value[sessionId]) return

    const messages = chatMessages.value[sessionId]
    const messageIndex = messages.findIndex(msg => msg.id === messageId)

    if (messageIndex !== -1) {
        messages[messageIndex].isCollected = isCollected
    }
}

// 处理从收藏列表取消收藏后的状态刷新
const handleRefreshCollectStatus = (responseIds) => {
    const sessionId = currentChatId.value
    if (!sessionId || !chatMessages.value[sessionId]) return

    // 遍历所有消息，根据 responseId 更新收藏状态
    chatMessages.value[sessionId].forEach(message => {
        if (message.responseId && responseIds.includes(message.responseId)) {
            message.isCollected = false
        }
    })
}
</script>

<style lang="scss" scoped>
.chat-view {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: #F9FAFB;

    .main-content {
        flex: 1;
        display: flex;
        overflow: hidden;

        .chat-main {
            flex: 1;
            display: flex;
            flex-direction: column;
            background: #F9FAFB;

            .chat-container {
                flex: 1;
                padding-top: 20px;
                padding-bottom: 200px; // 增加底部间距，为输入框和模型切换按钮留出更多空间
                overflow-y: auto;

                .chat-messages {
                    max-width: 896px;
                    margin: 0 auto;
                    height: 100%;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 0 16px;

                    .load-more-bar {
                        position: sticky;
                        top: 0;
                        z-index: 2;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 36px;
                        background: linear-gradient(180deg, rgba(249, 250, 251, 1) 70%, rgba(249, 250, 251, 0));

                        .no-more {
                            color: #9CA3AF;
                            font-size: 12px;
                        }

                        .loading-text {
                            color: #6B7280;
                            font-size: 12px;
                        }
                    }

                    .virtual-row {
                        display: block;
                    }

                    .empty-state {
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        height: 100%;
                        min-height: 400px;

                        .empty-content {
                            text-align: center;
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            gap: 16px;

                            .empty-icon {
                                color: #D1D5DB;
                            }

                            .empty-text {
                                color: #9CA3AF;
                                font-size: 20px;
                                margin: 0;
                                font-weight: 400;
                            }
                        }
                    }

                    &::-webkit-scrollbar {
                        width: 6px;
                    }

                    &::-webkit-scrollbar-track {
                        background: transparent;
                    }

                    &::-webkit-scrollbar-thumb {
                        background: #E5E7EB;
                        border-radius: 3px;
                    }

                    &::-webkit-scrollbar-thumb:hover {
                        background: #D1D5DB;
                    }
                }
            }
        }
    }
}
</style>
