<template>
    <div class="prompts-panel" :class="{ 'panel-open': isOpen }">
        <!-- 面板头部 -->
        <div class="panel-header">
            <h3 class="panel-title">我的【提示词】列表</h3>
            <button class="close-btn" @click="closePanel" type="button">
                <el-icon>
                    <Close />
                </el-icon>
            </button>
        </div>

        <!-- 搜索区域 -->
        <div class="search-section">
            <div class="search-input-wrapper">
                <el-icon class="search-icon">
                    <Search />
                </el-icon>
                <input v-model="searchQuery" type="text" placeholder="请输入搜索内容" class="search-input"
                    @input="handleSearchInput" />
            </div>
            <button class="new-btn" @click="createNewPrompt" type="button">
                + 新建
            </button>
        </div>

        <!-- 分组筛选区域 -->
        <div class="filter-section">
            <div class="filter-buttons">
                <button v-for="type in allPromptTypes" :key="type.prompt_type_id" class="filter-btn"
                    :class="{ active: activeTypeId === type.prompt_type_id }" @click="selectType(type.prompt_type_id)">
                    {{ type.type_name }}
                    <el-icon v-if="type.prompt_type_id !== 'all'" class="delete-icon"
                        @click.stop="deleteType(type.prompt_type_id)">
                        <Close />
                    </el-icon>
                </button>
                <button class="add-group-btn" @click="showAddTypeDialog" type="button">
                    <el-icon>
                        <Plus />
                    </el-icon>
                </button>
            </div>
        </div>

        <!-- 提示词列表 -->
        <div class="prompts-list" v-loading="promptsLoading">
            <div v-for="prompt in filteredPrompts" :key="prompt.prompt_id" class="prompt-item">
                <div class="prompt-content" @click="selectPrompt(prompt)">
                    <h4 class="prompt-title">{{ prompt.title }}</h4>
                    <p class="prompt-description">{{ prompt.prompt }}</p>
                </div>
                <div class="prompt-meta">
                    <span class="prompt-group">{{ promptStore.getTypeName(prompt.prompt_type_id) }}</span>
                    <span class="prompt-time">{{ formatDate(Number(prompt.create_time)) }}</span>
                </div>
                <div class="prompt-actions">
                    <el-button size="small" text @click="editPrompt(prompt)" title="编辑">
                        <el-icon>
                            <Edit />
                        </el-icon>
                    </el-button>
                    <el-button size="small" text type="danger" @click="deletePrompt(prompt)" title="删除">
                        <el-icon>
                            <Delete />
                        </el-icon>
                    </el-button>
                </div>
            </div>

            <div v-if="filteredPrompts.length === 0 && !promptsLoading" class="empty-state">
                <el-icon class="empty-icon">
                    <Document />
                </el-icon>
                <p class="empty-text">暂无提示词</p>
            </div>
        </div>

        <!-- 添加分类弹窗 -->
        <PromptTypeDialog v-model="showTypeDialog" @confirm="handleCreateType" />

        <!-- 提示词编辑弹窗 -->
        <PromptDialog v-model="showPromptDialog" :prompt-data="editingPrompt" @success="handlePromptSuccess" />
    </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePromptStore } from '@/stores/prompt.js'
import PromptTypeDialog from './PromptTypeDialog.vue'
import { formatDate } from '@/utils/dateUtil.js'
import PromptDialog from './PromptDialog.vue'

// Props
const props = defineProps({
    isOpen: {
        type: Boolean,
        default: false
    }
})

// Emits
const emit = defineEmits(['update:isOpen', 'select-prompt'])

// 使用 Pinia store
const promptStore = usePromptStore()

// 响应式数据
const showTypeDialog = ref(false)
const showPromptDialog = ref(false)
const editingPrompt = ref(null)

// 从 store 获取响应式状态和计算属性
const {
    searchQuery,
    activeTypeId,
    promptsLoading,
    allPromptTypes,
    filteredPrompts
} = storeToRefs(promptStore)

// 方法
const handleSearchInput = () => {
    promptStore.setSearchQuery(searchQuery.value)
}

const selectType = (typeId) => {
    promptStore.selectType(typeId)
}

const selectPrompt = async (prompt) => {
    const selectedPrompt = await promptStore.selectPrompt(prompt)
    if (selectedPrompt) {
        ElMessage.success(`已选择: ${prompt.title}`)
        // 触发选择提示词事件，传递提示词内容
        emit('select-prompt', selectedPrompt)
        // 不关闭面板，保持面板打开状态
    }
}

const createNewPrompt = () => {
    editingPrompt.value = null
    showPromptDialog.value = true
}

const deleteType = async (typeId) => {
    if (typeId === 'all') {
        ElMessage.warning('不能删除"全部"分类')
        return
    }

    try {
        await ElMessageBox.confirm(
            '确定要删除这个分类吗？删除后该分类下的所有提示词也将被删除。',
            '删除确认',
            {
                confirmButtonText: '确定',
                cancelButtonText: '取消',
                type: 'warning',
            }
        )

        const success = await promptStore.deletePromptType(typeId)
        if (success) {
            ElMessage.success('分类删除成功')
        }
    } catch (error) {
        if (error !== 'cancel') {
            console.error('删除分类失败:', error)
        }
    }
}

const showAddTypeDialog = () => {
    showTypeDialog.value = true
}

const handleCreateType = async (formData) => {
    const success = await promptStore.createPromptType(formData.name)
    if (success) {
        ElMessage.success('分类创建成功')
        showTypeDialog.value = false
    }
}

// 编辑提示词
const editPrompt = (prompt) => {
    editingPrompt.value = prompt
    showPromptDialog.value = true
}

// 删除提示词
const deletePrompt = async (prompt) => {
    try {
        await ElMessageBox.confirm(
            `确定要删除提示词"${prompt.title}"吗？`,
            '删除确认',
            {
                confirmButtonText: '确定',
                cancelButtonText: '取消',
                type: 'warning',
            }
        )

        const success = await promptStore.deletePrompt(prompt.prompt_id)
        if (success) {
            ElMessage.success('提示词删除成功')
        }
    } catch (error) {
        if (error !== 'cancel') {
            console.error('删除提示词失败:', error)
        }
    }
}

// 提示词操作成功回调
const handlePromptSuccess = () => {
    // 重新获取提示词列表
    promptStore.fetchPrompts(promptStore.activeTypeId === 'all' ? null : promptStore.activeTypeId)
}

const closePanel = () => {
    emit('update:isOpen', false)
}





// 监听面板打开状态
watch(() => props.isOpen, async (newVal) => {
    if (newVal) {
        // 获取分类列表和提示词列表
        await promptStore.fetchPromptTypes()
        // 根据当前选中的分类获取提示词（不重置筛选状态，保持持久化的选中状态）
        await promptStore.fetchPrompts(promptStore.activeTypeId === 'all' ? null : promptStore.activeTypeId)
    }
})

// 组件挂载时获取数据
onMounted(async () => {
    if (props.isOpen) {
        await promptStore.fetchPromptTypes()
        // 根据当前选中的分类获取提示词（保持持久化的选中状态）
        await promptStore.fetchPrompts(promptStore.activeTypeId === 'all' ? null : promptStore.activeTypeId)
    }
})
</script>

<style lang="scss" scoped>
.prompts-panel {
    position: fixed;
    top: 0;
    right: -400px;
    width: 400px;
    height: 100vh;
    background: white;
    box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
    display: flex;
    flex-direction: column;
    transition: right 0.3s ease;
    z-index: 1000;

    &.panel-open {
        right: 0;
    }
}

.panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 24px;
    border-bottom: 1px solid #f0f0f0;
    background: #fafafa;
}

.panel-title {
    font-size: 18px;
    font-weight: 600;
    color: #000;
    margin: 0;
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
        background: #f0f0f0;
    }

    .el-icon {
        font-size: 16px;
        color: #666;
    }
}

.search-section {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 24px;
    border-bottom: 1px solid #f0f0f0;
}

.search-input-wrapper {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
}

.search-icon {
    position: absolute;
    left: 12px;
    font-size: 16px;
    color: #999;
    z-index: 1;
}

.search-input {
    width: 100%;
    height: 36px;
    padding: 0 12px 0 36px;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    font-size: 14px;
    outline: none;
    transition: border-color 0.2s ease;

    &:focus {
        border-color: #409eff;
    }

    &::placeholder {
        color: #999;
    }
}

.new-btn {
    height: 36px;
    padding: 0 16px;
    background: #ff6b35;
    color: white;
    border: none;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.2s ease;
    white-space: nowrap;

    &:hover {
        background: #e55a2b;
    }
}

.filter-section {
    padding: 16px 24px;
    border-bottom: 1px solid #f0f0f0;
}

.filter-buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.filter-btn {
    position: relative;
    padding: 6px 16px;
    background: #f5f5f5;
    border: 1px solid #e0e0e0;
    border-radius: 20px;
    font-size: 14px;
    color: #666;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    gap: 8px;

    &:hover {
        background: #ff6b35;
        color: white;
        border-color: #ff6b35;
    }

    &.active {
        background: #ff6b35;
        color: white;
        border-color: #ff6b35;
    }

    .type-count {
        font-size: 12px;
        opacity: 0.8;
        margin-left: 4px;
    }

    .delete-icon {
        font-size: 12px;
        cursor: pointer;
        opacity: 0.7;
        transition: opacity 0.2s ease;
        margin-left: 4px;

        &:hover {
            opacity: 1;
        }
    }
}

.add-group-btn {
    padding: 6px 16px;
    background: #f0f0f0;
    border: 1px solid #d0d0d0;
    border-radius: 20px;
    font-size: 14px;
    color: #666;
    cursor: pointer;
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    gap: 6px;

    &:hover {
        background: #e0e0e0;
        border-color: #c0c0c0;
    }

    .el-icon {
        font-size: 12px;
    }
}

.prompts-list {
    flex: 1;
    overflow-y: auto;
    padding: 16px 24px;
}

.prompt-item {
    background: white;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 12px;
    transition: all 0.2s ease;
    position: relative;

    &:hover {
        border-color: #ff6b35;
        box-shadow: 0 2px 8px rgba(255, 107, 53, 0.1);
        transform: translateY(-1px);

        .prompt-actions {
            opacity: 1;
        }
    }

    &:last-child {
        margin-bottom: 0;
    }
}

.prompt-content {
    margin-bottom: 12px;
    cursor: pointer;
}

.prompt-title {
    font-size: 16px;
    font-weight: 600;
    color: #000;
    margin: 0 0 8px 0;
    line-height: 1.4;
    // 省略号处理
    display: -webkit-box;
    -webkit-line-clamp: 1;
    line-clamp: 1;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
}

.prompt-description {
    font-size: 14px;
    color: #666;
    margin: 0;
    line-height: 1.5;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
}

.prompt-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    color: #999;
}

.prompt-group {
    background: #f0f0f0;
    padding: 2px 8px;
    border-radius: 12px;
}

.prompt-actions {
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    opacity: 0;
    transition: opacity 0.2s ease;

    .el-button {
        padding: 4px;
        min-height: auto;
        width: 20px;
        height: 20px;
    }
}

.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
    color: #999;
}

.empty-icon {
    font-size: 48px;
    margin-bottom: 16px;
    opacity: 0.5;
}

.empty-text {
    font-size: 16px;
    margin: 0;
}

// 响应式设计
@media (max-width: 768px) {
    .prompts-panel {
        width: 100%;
        right: -100%;
    }

    .panel-header {
        padding: 16px 20px;
    }

    .search-section {
        padding: 12px 20px;
        flex-direction: column;
        align-items: stretch;
    }

    .search-input-wrapper {
        margin-bottom: 8px;
    }

    .new-btn {
        align-self: flex-start;
    }

    .filter-section {
        padding: 12px 20px;
    }

    .prompts-list {
        padding: 12px 20px;
    }
}
</style>
