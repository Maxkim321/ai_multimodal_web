<template>
    <div v-if="visible" class="modal-overlay" @click="handleOverlayClick">
        <div class="modal-container" @click.stop>
            <!-- 头部区域 -->
            <div class="modal-header">
                <h2 class="modal-title">收藏问答</h2>
                <div class="header-right">
                    <div class="search-input-wrapper">
                        <el-icon class="search-icon">
                            <Search />
                        </el-icon>
                        <input v-model="searchQuery" type="text" placeholder="搜索问题..." class="search-input" />
                    </div>
                    <button class="close-btn" @click="closeModal">
                        <el-icon>
                            <Close />
                        </el-icon>
                    </button>
                </div>
            </div>

            <!-- 加载状态 -->
            <div v-if="loading" class="loading-wrapper">
                <el-icon class="loading-icon">
                    <Loading />
                </el-icon>
                <span>加载中...</span>
            </div>

            <!-- 空状态 -->
            <div v-else-if="filteredGroups.length === 0" class="empty-state">
                <el-icon class="empty-icon">
                    <Document />
                </el-icon>
                <p>{{ searchQuery ? '未找到匹配的收藏' : '暂无收藏记录' }}</p>
            </div>

            <!-- 问答列表区域 -->
            <div v-else class="qa-list">
                <el-collapse v-model="activeGroups" accordion>
                    <el-collapse-item v-for="group in filteredGroups" :key="group.batchId" :name="group.batchId">
                        <!-- 自定义标题 -->
                        <template #title>
                            <div class="group-header">
                                <div class="group-info">
                                    <span class="group-title">{{ group.title }}</span>
                                    <div class="group-meta">
                                        <span class="group-count">共{{ group.records.length }}条对话</span>
                                        <span class="group-time">{{ formatTime(group.collectionTime) }}</span>
                                    </div>
                                </div>
                                <el-icon class="uncollect-icon" @click.stop="handleUncollectGroup(group)" title="取消收藏">
                                    <StarFilled />
                                </el-icon>
                            </div>
                        </template>

                        <!-- 组内对话详情 -->
                        <div class="group-content">
                            <div v-for="(record, index) in group.records" :key="record.id" class="qa-item">
                                <!-- 用户问题 -->
                                <div class="user-question">
                                    <div class="avatar">
                                        <img :src="userAvatar" alt="用户头像" />
                                    </div>
                                    <div class="question-content">
                                        <p class="question-text">{{ record.request_text }}</p>
                                    </div>
                                </div>

                                <!-- AI回答 -->
                                <div class="ai-response">
                                    <div class="avatar">
                                        <img :src="aiAvatar" alt="AI头像" />
                                    </div>
                                    <div class="response-content">
                                        <!-- 思考过程（如果有） -->
                                        <el-collapse v-if="record.think_text" class="thinking-collapse"
                                            v-model="record.thinkingExpanded">
                                            <el-collapse-item name="thinking">
                                                <template #title>
                                                    <div class="thinking-title">
                                                        <el-icon>
                                                            <View />
                                                        </el-icon>
                                                        <span>思考过程</span>
                                                    </div>
                                                </template>
                                                <div class="thinking-content">{{ record.think_text }}</div>
                                            </el-collapse-item>
                                        </el-collapse>

                                        <!-- AI回答内容 -->
                                        <AiAnswer :content="record.response_text" />

                                        <!-- 元信息 -->
                                        <div class="record-meta">
                                            <span class="model-name">{{ record.model || 'AI模型' }}</span>
                                            <span class="record-time">{{ formatTime(record.create_time) }}</span>
                                        </div>
                                    </div>
                                </div>

                                <!-- 分隔线 -->
                                <div v-if="index < group.records.length - 1" class="record-divider"></div>
                            </div>
                        </div>
                    </el-collapse-item>
                </el-collapse>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getCollectedRecords, uncollectChatRecords } from '@/api/collect'
import { formatDate } from '@/utils/dateUtil'
import AiAnswer from './AiAnswer.vue'
import userAvatarImg from '@/assets/user-avatar.png'
import aiAvatarImg from '@/assets/ai-avatar.png'

// Props
const props = defineProps({
    visible: {
        type: Boolean,
        default: false
    }
})

// Emits
const emit = defineEmits(['update:visible', 'refresh-collect-status'])

const authStore = useAuthStore()

// 响应式数据
const searchQuery = ref('')
const loading = ref(false)
const collectedRecords = ref([])
const activeGroups = ref([])

// 获取用户头像
const userAvatar = computed(() => {
    const avatar = authStore.user?.avatar
    if (avatar) {
        return import.meta.env.DEV
            ? avatar
            : `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}${avatar}`
    }
    return userAvatarImg
})

const aiAvatar = aiAvatarImg

// 按 collect_batch_id 分组
const groupedRecords = computed(() => {
    if (!collectedRecords.value || collectedRecords.value.length === 0) {
        return []
    }

    // 按批次ID分组
    const groupMap = new Map()

    collectedRecords.value.forEach(record => {
        const batchId = record.collect_batch_id
        if (!groupMap.has(batchId)) {
            groupMap.set(batchId, {
                batchId,
                collectionTime: record.collection_time,
                records: []
            })
        }
        groupMap.get(batchId).records.push({
            ...record,
            thinkingExpanded: [] // 用于控制思考过程的展开状态
        })
    })

    // 转换为数组并排序（按收藏时间倒序），并添加标题
    return Array.from(groupMap.values())
        .sort((a, b) => b.collectionTime - a.collectionTime)
        .map(group => ({
            ...group,
            title: group.records[0]?.request_text || '未命名对话'
        }))
})

// 搜索过滤后的分组
const filteredGroups = computed(() => {
    if (!searchQuery.value.trim()) {
        return groupedRecords.value
    }

    const query = searchQuery.value.toLowerCase()

    return groupedRecords.value
        .map(group => {
            // 过滤组内的记录
            const filteredRecords = group.records.filter(record => {
                return (
                    record.request_text?.toLowerCase().includes(query) ||
                    record.response_text?.toLowerCase().includes(query) ||
                    record.think_text?.toLowerCase().includes(query)
                )
            })

            // 如果有匹配的记录，返回新的组
            if (filteredRecords.length > 0) {
                return {
                    ...group,
                    records: filteredRecords
                }
            }
            return null
        })
        .filter(group => group !== null)
})

// 格式化时间
const formatTime = (timestamp) => {
    if (!timestamp) return ''
    const numTimestamp = typeof timestamp === 'string' ? Number(timestamp) : timestamp
    return isNaN(numTimestamp) ? '' : formatDate(numTimestamp, 'YYYY/MM/DD HH:mm:ss')
}

// 加载收藏列表
const loadCollectedRecords = async () => {
    loading.value = true
    try {
        const response = await getCollectedRecords(1, 100)
        collectedRecords.value = response.data?.records || []
    } catch (error) {
        console.error('加载收藏列表失败:', error)
        ElMessage.error(error.message || '加载收藏列表失败')
        collectedRecords.value = []
    } finally {
        loading.value = false
    }
}

// 取消收藏整组
const handleUncollectGroup = async (group) => {
    try {
        await ElMessageBox.confirm(
            `确定要取消收藏这${group.records.length}条对话吗？`,
            '确认取消收藏',
            {
                confirmButtonText: '确定',
                cancelButtonText: '取消',
                type: 'warning'
            }
        )

        // 获取该组所有记录的 response_id
        const responseIds = group.records.map(record => record.response_id)

        // 调用取消收藏接口
        await uncollectChatRecords(responseIds)

        // 从本地列表中移除这些记录
        collectedRecords.value = collectedRecords.value.filter(
            record => !responseIds.includes(record.response_id)
        )

        ElMessage.success('取消收藏成功')

        // 通知父组件刷新收藏状态
        emit('refresh-collect-status', responseIds)
    } catch (error) {
        if (error !== 'cancel') {
            console.error('取消收藏失败:', error)
            ElMessage.error(error.message || '取消收藏失败')
        }
    }
}

// 关闭弹窗
const closeModal = () => {
    emit('update:visible', false)
}

const handleOverlayClick = () => {
    closeModal()
}

// 监听 visible 变化，打开时加载数据
watch(() => props.visible, (newVal) => {
    if (newVal) {
        searchQuery.value = ''
        activeGroups.value = []
        loadCollectedRecords()
    }
})
</script>

<style lang="scss" scoped>
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    animation: fadeIn 0.3s ease-out;
}

.modal-container {
    background: white;
    border-radius: 12px;
    width: 90%;
    max-width: 900px;
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    animation: slideIn 0.3s ease-out;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 24px;
    border-bottom: 1px solid #E5E7EB;
}

.modal-title {
    font-size: 20px;
    font-weight: 600;
    color: #1F2937;
    margin: 0;
}

.header-right {
    display: flex;
    align-items: center;
    gap: 16px;
}

.search-input-wrapper {
    position: relative;
    display: flex;
    align-items: center;
}

.search-icon {
    position: absolute;
    left: 12px;
    font-size: 16px;
    color: #9CA3AF;
    z-index: 1;
}

.search-input {
    width: 280px;
    height: 36px;
    padding: 0 12px 0 40px;
    border: 1px solid #E5E7EB;
    border-radius: 8px;
    font-size: 14px;
    outline: none;
    transition: border-color 0.2s ease;

    &:focus {
        border-color: #FF7F50;
    }

    &::placeholder {
        color: #9CA3AF;
    }
}

.close-btn {
    width: 32px;
    height: 32px;
    border: none;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    transition: background-color 0.2s ease;

    &:hover {
        background: #F3F4F6;
    }

    .el-icon {
        font-size: 18px;
        color: #6B7280;
    }
}

.loading-wrapper {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 24px;
    color: #6B7280;

    .loading-icon {
        font-size: 32px;
        margin-bottom: 12px;
        animation: spin 1s linear infinite;
    }
}

.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 24px;
    color: #9CA3AF;

    .empty-icon {
        font-size: 48px;
        margin-bottom: 16px;
        color: #D1D5DB;
    }

    p {
        margin: 0;
        font-size: 14px;
    }
}

.qa-list {
    flex: 1;
    overflow-y: auto;
    padding: 16px 24px;

    :deep(.el-collapse) {
        border: none;
    }

    :deep(.el-collapse-item) {
        margin-bottom: 16px;
        border: 1px solid #E5E7EB;
        border-radius: 12px;
        overflow: hidden;
        background: #FFFFFF;
        transition: box-shadow 0.2s ease;

        &:hover {
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }

        &:last-child {
            margin-bottom: 0;
        }
    }

    :deep(.el-collapse-item__header) {
        height: auto;
        padding: 16px 20px;
        background: #FAFAFA;
        border: none;
        border-bottom: 1px solid #E5E7EB;
        line-height: 1.5;

        &.is-active {
            border-bottom: 1px solid #E5E7EB;
        }
    }

    :deep(.el-collapse-item__wrap) {
        border: none;
        background: #FFFFFF;
    }

    :deep(.el-collapse-item__content) {
        padding: 0;
    }
}

.group-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    width: 100%;
    gap: 16px;
}

.group-info {
    flex: 1;
    min-width: 0;
}

.group-title {
    display: block;
    font-size: 16px;
    font-weight: 500;
    color: #1F2937;
    margin-bottom: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.group-meta {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 13px;
    color: #6B7280;
}

.group-count {
    color: #FF7F50;
    font-weight: 500;
}

.uncollect-icon {
    font-size: 20px;
    color: #FFD700;
    cursor: pointer;
    flex-shrink: 0;
    transition: transform 0.2s ease;
    margin-right: 10px;
    margin-top: 13px;

    &:hover {
        transform: scale(1.1);
        color: #FFA500;
    }
}

.group-content {
    padding: 20px;
}

.qa-item {
    margin-bottom: 0;
}

.user-question,
.ai-response {
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
}

.avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.question-content,
.response-content {
    flex: 1;
    min-width: 0;
}

.question-text {
    margin: 0;
    padding: 10px 16px;
    background: #FF7F50;
    color: #FFFFFF;
    border-radius: 10px;
    font-size: 15px;
    line-height: 1.6;
    word-wrap: break-word;
}

.thinking-collapse {
    margin-bottom: 12px;
    background: #F3F4F6;
    border-radius: 8px;
    border: none;

    :deep(.el-collapse-item__header) {
        background: transparent;
        border: none;
        padding: 8px 12px;
        height: auto;
    }

    :deep(.el-collapse-item__wrap) {
        background: transparent;
        border: none;
    }

    :deep(.el-collapse-item__content) {
        padding: 8px 12px 12px;
    }
}

.thinking-title {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #6B7280;
    font-size: 14px;

    .el-icon {
        font-size: 16px;
    }
}

.thinking-content {
    white-space: pre-wrap;
    word-break: break-word;
    color: #4B5563;
    font-size: 14px;
    line-height: 1.6;
}

.record-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid #F3F4F6;
    font-size: 12px;
    color: #9CA3AF;
}

.model-name {
    font-weight: 500;
}

.record-divider {
    height: 1px;
    background: #E5E7EB;
    margin: 20px 0;
}

// 动画效果
@keyframes fadeIn {
    from {
        opacity: 0;
    }

    to {
        opacity: 1;
    }
}

@keyframes slideIn {
    from {
        opacity: 0;
        transform: translateY(-20px) scale(0.95);
    }

    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

@keyframes spin {
    from {
        transform: rotate(0deg);
    }

    to {
        transform: rotate(360deg);
    }
}

// 响应式设计
@media (max-width: 768px) {
    .modal-container {
        width: 95%;
        max-width: 100%;
        margin: 20px;
    }

    .modal-header {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
        padding: 16px 20px;
    }

    .header-right {
        width: 100%;
        justify-content: space-between;
    }

    .search-input {
        flex: 1;
        width: auto;
    }

    .qa-list {
        padding: 12px 16px;
    }

    .group-content {
        padding: 16px;
    }
}
</style>
