<template>
    <div class="ai-studio-view">
        <div class="main-content">
            <SidePanel :current-chat-id="currentProjectId" @select-chat="selectProject" @create-chat="createProject"
                @edit-chat="editProject" @delete-chat="deleteProject" />

            <main class="ai-studio-main">
                <div class="ai-studio-container" ref="messagesContainer" @scroll="handleScroll">
                    <!-- 消息展示区 -->
                    <div class="messages-container">
                        <!-- 顶部加载提示 -->
                        <div class="load-more-bar" v-if="!isLoadingMore && hasMore">
                            <span class="no-more">滚动加载更多</span>
                        </div>

                        <!-- 对话消息列表 -->
                        <div v-for="conversation in conversations" :key="conversation.id" class="conversation-wrapper">
                            <ImageConversation :conversation="conversation" :is-collect-mode="isCollectMode"
                                @collect="handleCollect" @uncollect="handleUncollect" @share="handleShare" />
                        </div>

                        <!-- 空状态 -->
                        <div v-if="conversations.length === 0 && !isLoadingMore && !isGeneratingNewConversation"
                            class="empty-state">
                            <el-icon class="empty-icon">
                                <Picture />
                            </el-icon>
                            <h2 class="empty-title">开始创作你的AI画作</h2>
                            <p class="empty-desc">输入图片描述，选择尺寸和风格，AI将为你生成精美的画作</p>
                        </div>
                    </div>
                </div>
            </main>
        </div>

        <!-- 固定收藏按钮（右侧边缘） -->
        <div class="fixed-collect-btn" @click="toggleCollectMode">
            <el-icon>
                <StarFilled v-if="isCollectMode" />
                <Star v-else />
            </el-icon>
        </div>

        <!-- 输入操作区 -->
        <ImageInputPanel ref="inputPanelRef" @generate="handleGenerate" />

        <!-- 分享弹窗 -->
        <ImageShareModal v-model="showShareModal" :conversation="shareConversation" @close="handleCloseShare" />

        <!-- 收藏图片弹窗 -->
        <ImageFavoriteModal v-model="showFavoriteModal" @close="handleCloseFavorite" @share="handleShareFromFavorite"
            @uncollect="handleUncollectFromFavorite" />
    </div>
</template>

<script setup>
import { ref, onMounted, nextTick, watch } from 'vue'
import { ElMessage } from 'element-plus'
import SidePanel from '@/components/SidePanel.vue'
import ImageConversation from '@/components/aiStudio/ImageConversation.vue'
import ImageInputPanel from '@/components/aiStudio/ImageInputPanel.vue'
import ImageShareModal from '@/components/aiStudio/ImageShareModal.vue'
import ImageFavoriteModal from '@/components/aiStudio/ImageFavoriteModal.vue'
import { generateImage, getSessionImages } from '@/api/image.js'
import { useSessionStore } from '@/stores/session.js'
import { useImageStore, getImageFullUrl, STYLE_MAP } from '@/stores/image.js'

const sessionStore = useSessionStore()
const imageStore = useImageStore()

// 状态管理
const currentProjectId = ref('') // 当前选中的绘画会话ID
const conversations = ref([]) // 绘画对话列表
const messagesContainer = ref(null) // 消息容器引用
const inputPanelRef = ref(null) // 输入面板引用
const isCollectMode = ref(false) // 收藏模式
const hasMore = ref(false) // 是否有更多历史数据
const isLoadingMore = ref(false) // 是否正在加载更多
const isGeneratingNewConversation = ref(false) // 正在生成新对话（防止watch清空列表）
const showShareModal = ref(false) // 分享弹窗显示状态
const shareConversation = ref(null) // 要分享的对话
const showFavoriteModal = ref(false) // 收藏弹窗显示状态

// 分页参数
const currentPage = ref(1)
const pageSize = ref(20)

// 风格映射
const styleMap = STYLE_MAP

// 项目操作
const selectProject = (projectId) => {
    currentProjectId.value = projectId
    currentPage.value = 1
    conversations.value = []
    loadConversations(projectId, 1, false)
}

const createProject = (newProject) => {
    currentProjectId.value = newProject.id
    currentPage.value = 1
    conversations.value = []
    scrollToBottom()
}

const editProject = (project) => {
    // 编辑项目功能待实现
}

const deleteProject = (project) => {
    // 删除当前会话时，清空绘画信息
    if (project.id === currentProjectId.value) {
        currentProjectId.value = ''
        conversations.value = []
        currentPage.value = 1
        hasMore.value = false
    }
}

// 加载会话的绘画列表
const loadConversations = async (sessionId, page = 1, append = false) => {
    if (!sessionId) return

    if (!sessionStore.isValidSessionForModule(sessionId, 'IMAGE')) {
        return
    }

    // 正在生成新对话时，不加载历史数据（避免清空当前对话）
    if (!append && isGeneratingNewConversation.value) {
        return
    }

    try {
        isLoadingMore.value = true
        const response = await getSessionImages({
            session_id: sessionId,
            page: page,
            limit: pageSize.value
        }, { showLoading: false })

        if (response.status === 0 && response.data) {
            const { images, pagination } = response.data

            // 转换数据格式为前端需要的格式
            const newConversations = images.map(image => {
                // 获取第一张图片的 URL
                const imageUrl = image.image_url && image.image_url.length > 0
                    ? getImageFullUrl(image.image_url[0])
                    : ''

                return {
                    id: `conversation-${image.id || image.image_id}`,
                    userMessage: image.prompt || '',
                    imageUrl: imageUrl,
                    isGenerating: false,
                    isCollected: image.is_collect || false,
                    imageId: image.image_id,
                    timestamp: image.created_time || new Date(image.created_at).getTime(),
                    size: image.size || '',
                    style: image.style || ''
                }
            })

            if (append) {
                // 追加模式：加载更早的历史数据
                conversations.value = [...newConversations, ...conversations.value]
            } else {
                // 首次加载：如果正在生成新对话，合并而不是替换（避免清空当前对话）
                if (isGeneratingNewConversation.value && conversations.value.length > 0) {
                    const existingIds = new Set(conversations.value.map(c => c.id))
                    const filteredNewConversations = newConversations.filter(newConv => {
                        return !existingIds.has(newConv.id) &&
                            !conversations.value.some(existing => existing.imageId === newConv.imageId && existing.imageId)
                    })
                    conversations.value = [...conversations.value, ...filteredNewConversations]
                } else {
                    conversations.value = newConversations
                }
            }

            hasMore.value = pagination.has_next || false
            currentPage.value = page

            // 如果不是追加模式，滚动到底部
            if (!append) {
                await nextTick()
                scrollToBottom()
            }
        }
    } catch (error) {
        console.error('加载对话失败:', error)
        ElMessage.error('加载对话失败')
    } finally {
        isLoadingMore.value = false
    }
}

// 生成图片
const handleGenerate = async (params) => {
    // 设置标志，防止watch清空对话列表
    isGeneratingNewConversation.value = true

    // 如果没有会话，自动创建新会话
    if (!currentProjectId.value) {
        try {
            const newSession = await sessionStore.createSession({
                name: '新绘画',
                type: 'IMAGE'
            }, true)

            if (!newSession) {
                ElMessage.error('创建会话失败，请重试')
                isGeneratingNewConversation.value = false
                return
            }

            currentProjectId.value = newSession.session_id
            currentPage.value = 1
            await nextTick()
        } catch (error) {
            console.error('自动创建会话失败:', error)
            ElMessage.error('创建会话失败，请重试')
            isGeneratingNewConversation.value = false
            return
        }
    }

    try {
        inputPanelRef.value?.setGeneratingState(true)

        // 组合提示词：风格前缀 + 用户输入
        const stylePrefix = styleMap[params.style] ? `${styleMap[params.style]}，` : ''
        const finalPrompt = `${stylePrefix}${params.prompt}`

        // 创建加载中的对话项
        const newConversation = {
            id: `conversation-${Date.now()}`,
            userMessage: params.prompt,
            imageUrl: '',
            isGenerating: true,
            isCollected: false,
            timestamp: Date.now(),
            size: params.size,
            style: params.style
        }

        // 立即添加到列表，确保用户看到对话（避免显示空状态）
        conversations.value = [...conversations.value, newConversation]
        await nextTick()
        await nextTick()
        await scrollToBottom()

        // 调用生成图片 API
        try {
            const response = await generateImage({
                prompt: finalPrompt, // 发送组合后的提示词
                size: params.size,
                session_id: currentProjectId.value
            })

            if (response.status === 0 && response.data) {
                const data = response.data
                // 获取第一张图片的本地路径
                const imagePath = data.data && Array.isArray(data.data) && data.data.length > 0
                    ? data.data[0].localPath
                    : ''

                // 更新对话状态
                const index = conversations.value.findIndex(c => c.id === newConversation.id)
                if (index !== -1) {
                    conversations.value[index] = {
                        ...newConversation,
                        imageUrl: getImageFullUrl(imagePath),
                        isGenerating: false,
                        imageId: data.image_id,
                        size: params.size,
                        style: params.style
                    }
                }

                ElMessage.success('图片生成成功')

                // 如果对话被意外清空，重新添加（保护机制）
                if (conversations.value.length === 0) {
                    conversations.value = [{
                        ...newConversation,
                        imageUrl: getImageFullUrl(imagePath),
                        isGenerating: false,
                        imageId: data.image_id,
                        size: params.size,
                        style: params.style
                    }]
                }

                await scrollToBottom()
                await nextTick()
                await nextTick()

                // 图片生成完成后，重置标志（允许watch正常工作）
                if (conversations.value.length > 0) {
                    isGeneratingNewConversation.value = false
                }
            } else {
                throw new Error(response.message || '生成图片失败')
            }
        } catch (apiError) {
            console.error('生成图片接口失败:', apiError)
            throw apiError
        }
    } catch (error) {
        console.error('生成图片失败:', error)
        ElMessage.error(error.message || '生成图片失败，请重试')

        // 删除失败的对话项
        const index = conversations.value.findIndex(c => c.isGenerating)
        if (index !== -1) {
            conversations.value.splice(index, 1)
        }

        // 如果还有对话，重置标志；否则保持标志为true（避免显示空状态）
        if (conversations.value.length > 0) {
            await nextTick()
            isGeneratingNewConversation.value = false
        }
    } finally {
        inputPanelRef.value?.setGeneratingState(false)
        // 确保标志被正确重置
        if (isGeneratingNewConversation.value && conversations.value.length > 0) {
            await nextTick()
            isGeneratingNewConversation.value = false
        }
        await scrollToBottom()
    }
}

// 收藏图片
const handleCollect = async (conversation) => {
    if (!conversation.imageId) {
        ElMessage.error('图片ID不存在')
        return
    }

    const success = await imageStore.addFavorite(conversation.imageId)
    if (success) {
        conversation.isCollected = true
        // 如果收藏弹窗已打开，刷新收藏列表
        if (showFavoriteModal.value) {
            await imageStore.loadFavoriteImages(1, 20, false)
        }
    }
}

// 取消收藏
const handleUncollect = async (conversation) => {
    if (!conversation.imageId) {
        ElMessage.error('图片ID不存在')
        return
    }

    const success = await imageStore.removeFavorite(conversation.imageId)
    if (success) {
        conversation.isCollected = false
        // 如果收藏弹窗已打开，刷新收藏列表
        if (showFavoriteModal.value) {
            await imageStore.loadFavoriteImages(1, 20, false)
        }
    }
}

// 分享图片
const handleShare = (conversation) => {
    shareConversation.value = conversation
    showShareModal.value = true
}

// 关闭分享弹窗
const handleCloseShare = () => {
    showShareModal.value = false
    shareConversation.value = null
}

// 切换收藏模式（打开收藏弹窗）
const toggleCollectMode = () => {
    showFavoriteModal.value = true
}

// 关闭收藏弹窗
const handleCloseFavorite = () => {
    showFavoriteModal.value = false
}

// 从收藏弹窗分享图片
const handleShareFromFavorite = (conversation) => {
    shareConversation.value = conversation
    showShareModal.value = true
}

// 从收藏弹窗取消收藏后，同步更新聊天列表中的收藏状态
const handleUncollectFromFavorite = ({ imageId }) => {
    // 查找并更新对应图片的收藏状态
    const conversation = conversations.value.find((c) => c.imageId === imageId)
    if (conversation) {
        conversation.isCollected = false
    }
}

// 滚动处理：接近顶部时加载更多历史数据
const handleScroll = () => {
    const container = messagesContainer.value
    if (!container) return

    // 接近顶部时加载更多
    if (container.scrollTop <= 40 && hasMore.value && !isLoadingMore.value) {
        loadMore()
    }
}

// 加载更多历史绘画数据
const loadMore = async () => {
    if (!currentProjectId.value || isLoadingMore.value || !hasMore.value) {
        return
    }

    if (!sessionStore.isValidSessionForModule(currentProjectId.value, 'IMAGE')) {
        return
    }

    const nextPage = currentPage.value + 1
    await loadConversations(currentProjectId.value, nextPage, true)
}

// 滚动到底部：多次尝试，兼容图片异步加载导致高度改变
const scrollToBottom = async () => {
    await nextTick()
    if (!messagesContainer.value) return

    const el = messagesContainer.value
    const doScroll = () => {
        // 使用 scrollHeight - clientHeight 确保滚动到真正的底部
        const maxScroll = el.scrollHeight - el.clientHeight
        el.scrollTop = maxScroll
    }

    // 立即滚动一次
    doScroll()
    // 下一帧再滚动一次
    requestAnimationFrame(() => {
        doScroll()
        // 在动画帧中再延迟一次，确保DOM完全更新
        requestAnimationFrame(doScroll)
    })
    // 图片加载可能稍后才完成，多次延时滚动
    setTimeout(doScroll, 300)
}

// 组件挂载时初始化：加载已选中的会话数据
onMounted(async () => {
    if (sessionStore.currentModule === 'IMAGE' && sessionStore.currentModuleSelectedId) {
        const sessionId = sessionStore.currentModuleSelectedId
        currentProjectId.value = sessionId
        await loadConversations(sessionId, 1, false)
    }
})

// 监听会话切换：当store中的选中会话变化时，自动加载会话数据
watch(() => sessionStore.currentModuleSelectedId, async (newSessionId) => {
    if (sessionStore.currentModule === 'IMAGE' &&
        newSessionId &&
        newSessionId !== currentProjectId.value &&
        !isGeneratingNewConversation.value) {
        currentProjectId.value = newSessionId
        currentPage.value = 1
        conversations.value = []
        await loadConversations(newSessionId, 1, false)
    }
})
</script>

<style lang="scss" scoped>
.ai-studio-view {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: #F9FAFB;
    position: relative;

    .main-content {
        flex: 1;
        display: flex;
        overflow: hidden;

        .ai-studio-main {
            flex: 1;
            display: flex;
            flex-direction: column;
            background: #F9FAFB;

            .ai-studio-container {
                flex: 1;
                padding: 20px 0 200px;
                overflow-y: auto;

                .messages-container {
                    max-width: 896px;
                    margin: 0 auto;
                    padding: 0 16px;

                    .load-more-bar {
                        text-align: center;
                        padding: 12px 0;
                        color: #9CA3AF;
                        font-size: 12px;
                    }

                    .conversation-wrapper {
                        margin-bottom: 24px;
                    }

                    .empty-state {
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 120px 20px;
                        text-align: center;

                        .empty-icon {
                            font-size: 80px;
                            color: #E5E7EB;
                            margin-bottom: 24px;
                        }

                        .empty-title {
                            font-size: 24px;
                            font-weight: 600;
                            color: #374151;
                            margin-bottom: 12px;
                        }

                        .empty-desc {
                            font-size: 16px;
                            color: #6B7280;
                            line-height: 24px;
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

    // 固定收藏按钮（右侧边缘）
    .fixed-collect-btn {
        position: fixed;
        right: 32px;
        top: 50%;
        transform: translateY(-50%);
        width: 56px;
        height: 56px;
        background: #FFFFFF;
        border: 2px solid #E5E7EB;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 50;
        transition: all 0.3s ease;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);

        &:hover {
            background: #FF7F50;
            border-color: #FF7F50;
            transform: translateY(-50%) scale(1.1);

            .el-icon {
                color: #FFFFFF;
            }
        }

        .el-icon {
            font-size: 28px;
            color: #6B7280;
            transition: all 0.3s ease;
        }
    }
}
</style>
