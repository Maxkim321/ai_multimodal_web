<template>
    <div v-if="isVisible" class="quick-prompt-panel" ref="panelRef">
        <!-- 搜索框 -->
        <div class="search-section">
            <div class="search-input-wrapper">
                <el-icon class="search-icon">
                    <Search />
                </el-icon>
                <input v-model="searchQuery" type="text" placeholder="搜索提示词" class="search-input" @input="handleSearch"
                    @keydown.down="navigateDown" @keydown.up="navigateUp" @keydown.enter="selectCurrentPrompt"
                    @keydown.escape="hidePanel" ref="searchInputRef" />
            </div>
        </div>

        <!-- 提示词列表 -->
        <div class="prompts-list">
            <div v-for="(prompt, index) in filteredPrompts" :key="prompt.prompt_id" class="prompt-item"
                :class="{ 'active': index === selectedIndex }" @click="selectPrompt(prompt)"
                @mouseenter="selectedIndex = index">
                <div class="prompt-content">
                    <h4 class="prompt-title">{{ prompt.title }}</h4>
                    <p class="prompt-description">{{ prompt.prompt }}</p>
                </div>
                <div class="prompt-icon">
                    <el-icon>
                        <Document />
                    </el-icon>
                </div>
            </div>

            <div v-if="filteredPrompts.length === 0" class="empty-state">
                <el-icon class="empty-icon">
                    <Document />
                </el-icon>
                <p class="empty-text">未找到匹配的提示词</p>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import { usePromptStore } from '@/stores/prompt.js'

// Props
const props = defineProps({
    isVisible: {
        type: Boolean,
        default: false
    }
})

// Emits
const emit = defineEmits(['select-prompt', 'hide-panel'])

// 使用 Pinia store
const promptStore = usePromptStore()

// 响应式数据
const searchQuery = ref('')
const selectedIndex = ref(0)
const panelRef = ref(null)
const searchInputRef = ref(null)

// 从 store 获取数据
const { prompts, promptsLoading } = storeToRefs(promptStore)

// 计算属性：过滤后的提示词列表
const filteredPrompts = computed(() => {
    if (!prompts.value) return []

    let filtered = prompts.value

    // 按搜索内容筛选
    if (searchQuery.value) {
        const query = searchQuery.value.toLowerCase()
        filtered = filtered.filter(
            (prompt) =>
                prompt.title.toLowerCase().includes(query) ||
                prompt.prompt.toLowerCase().includes(query)
        )
    }

    // 限制显示数量，最多100条
    return filtered.slice(0, 100)
})

// 方法
const handleSearch = () => {
    selectedIndex.value = 0 // 重置选中索引
}

const navigateDown = () => {
    if (selectedIndex.value < filteredPrompts.value.length - 1) {
        selectedIndex.value++
    }
}

const navigateUp = () => {
    if (selectedIndex.value > 0) {
        selectedIndex.value--
    }
}

const selectCurrentPrompt = () => {
    if (filteredPrompts.value.length > 0 && selectedIndex.value >= 0) {
        const prompt = filteredPrompts.value[selectedIndex.value]
        selectPrompt(prompt)
    }
}

const selectPrompt = async (prompt) => {
    try {
        // 增加使用次数
        await promptStore.selectPrompt(prompt)
        // 触发选择事件
        emit('select-prompt', prompt)
        // 隐藏面板
        hidePanel()
    } catch (error) {
        console.error('选择提示词失败:', error)
    }
}

const hidePanel = () => {
    emit('hide-panel')
}

// 监听面板显示状态
watch(() => props.isVisible, async (newVal) => {
    if (newVal) {
        // 重置状态
        searchQuery.value = ''
        selectedIndex.value = 0

        // 获取提示词列表
        await promptStore.fetchPrompts()

        // 聚焦搜索框
        await nextTick()
        if (searchInputRef.value) {
            searchInputRef.value.focus()
        }
    }
})

// 点击外部隐藏面板
const handleClickOutside = (event) => {
    if (props.isVisible && panelRef.value && !panelRef.value.contains(event.target)) {
        hidePanel()
    }
}

// 键盘事件处理
const handleKeydown = (event) => {
    if (!props.isVisible) return

    if (event.key === 'Escape') {
        hidePanel()
    }
}

// 生命周期
onMounted(() => {
    document.addEventListener('click', handleClickOutside)
    document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
    document.removeEventListener('click', handleClickOutside)
    document.removeEventListener('keydown', handleKeydown)
})
</script>

<style lang="scss" scoped>
.quick-prompt-panel {
    position: absolute;
    bottom: 100%;
    left: 0;
    right: 0;
    background: white;
    border: 1px solid #E5E7EB;
    border-radius: 12px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
    z-index: 1000;
    max-height: 400px;
    overflow: hidden;
    margin-bottom: 8px;

    .search-section {
        padding: 16px;
        border-bottom: 1px solid #F3F4F6;
        background: #FAFAFA;

        .search-input-wrapper {
            position: relative;
            display: flex;
            align-items: center;

            .search-icon {
                position: absolute;
                left: 12px;
                font-size: 16px;
                color: #9CA3AF;
                z-index: 1;
            }

            .search-input {
                width: 100%;
                height: 36px;
                padding: 0 12px 0 36px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                outline: none;
                transition: border-color 0.2s ease;

                &:focus {
                    border-color: #FF7F50;
                    box-shadow: 0 0 0 2px rgba(255, 127, 80, 0.1);
                }

                &::placeholder {
                    color: #9CA3AF;
                }
            }
        }
    }

    .prompts-list {
        max-height: 300px;
        overflow-y: auto;
        padding: 8px 0;

        &::-webkit-scrollbar {
            width: 4px;
        }

        &::-webkit-scrollbar-track {
            background: transparent;
        }

        &::-webkit-scrollbar-thumb {
            background: #E5E7EB;
            border-radius: 2px;
        }

        &::-webkit-scrollbar-thumb:hover {
            background: #D1D5DB;
        }
    }

    .prompt-item {
        display: flex;
        align-items: center;
        padding: 12px 16px;
        cursor: pointer;
        transition: all 0.2s ease;
        border-bottom: 1px solid #F9FAFB;

        &:hover,
        &.active {
            background: #F8FAFC;
            border-left: 3px solid #FF7F50;
        }

        &:last-child {
            border-bottom: none;
        }

        .prompt-content {
            flex: 1;
            min-width: 0;

            .prompt-title {
                font-size: 14px;
                font-weight: 600;
                color: #1F2937;
                margin: 0 0 4px 0;
                line-height: 1.4;
                display: -webkit-box;
                -webkit-line-clamp: 1;
                line-clamp: 1;
                -webkit-box-orient: vertical;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .prompt-description {
                font-size: 12px;
                color: #6B7280;
                margin: 0;
                line-height: 1.4;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }
        }

        .prompt-icon {
            margin-left: 12px;
            color: #9CA3AF;
            font-size: 16px;
        }
    }

    .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 32px 16px;
        color: #9CA3AF;

        .empty-icon {
            font-size: 32px;
            margin-bottom: 8px;
            opacity: 0.5;
        }

        .empty-text {
            font-size: 14px;
            margin: 0;
        }
    }
}

// 响应式设计
@media (max-width: 768px) {
    .quick-prompt-panel {
        .search-section {
            padding: 12px;
        }

        .prompt-item {
            padding: 10px 12px;

            .prompt-content {
                .prompt-title {
                    font-size: 13px;
                }

                .prompt-description {
                    font-size: 11px;
                }
            }
        }
    }
}
</style>
