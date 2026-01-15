<template>
    <div v-if="visible" class="ai-writing-popup" :style="popupStyle" @click.stop>
        <!-- 输入区域 -->
        <div class="input-section">
            <div class="input-wrapper">
                <input ref="inputRef" v-model="inputText" type="text" placeholder="输入或选择问题" class="text-input"
                    @keydown.enter="handleSubmit" @keydown.esc="handleClose" />
                <button class="send-button" :disabled="!inputText.trim() || isLoading" @click="handleSubmit">
                    <el-icon v-if="!isLoading" class="send-icon">
                        <Promotion />
                    </el-icon>
                    <el-icon v-else class="loading-icon">
                        <Loading />
                    </el-icon>
                </button>
            </div>
        </div>

        <!-- 下拉菜单：加载中时不显示 -->
        <div v-if="dropdownVisible" class="dropdown-menu">
            <div v-for="action in quickActions" :key="action.value" class="dropdown-item"
                @click="handleActionSelect(action.value)">
                {{ action.label }}
            </div>
        </div>

        <!-- 状态显示区域 -->
        <div v-if="isLoading" class="status-section">
            <div class="loading-content">
                <el-icon class="loading-spinner">
                    <Loading />
                </el-icon>
                <span class="loading-text">{{ loadingText }}</span>
                <button class="interrupt-button" @click="handleInterrupt">
                    中断
                </button>
            </div>
        </div>

        <!-- AI生成结果区域 -->
        <div v-if="(aiResult || displayText) && !isLoading" class="result-section">
            <div class="result-content">

                <div class="result-text" :class="{ 'typing': typewriterInterval }" v-html="displayText || aiResult">
                </div>
                <div class="result-actions">
                    <button class="insert-button" @click="handleInsertResult">
                        插入到编辑器
                    </button>
                    <button class="copy-button" @click="handleCopyResult">
                        复制结果
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { Promotion, Loading } from '@element-plus/icons-vue'
import { aiAssistStream, getOperationTypeLabel } from '@/api/aiWriting.js'
import { ElMessage } from 'element-plus'

// Props
const props = defineProps({
    visible: {
        type: Boolean,
        default: false
    },
    position: {
        type: Object,
        default: () => ({ x: 0, y: 0 })
    },
    editor: {
        type: Object,
        default: null
    },
    selectedText: {
        type: String,
        default: ''
    },
    beforeCursorText: {
        type: String,
        default: ''
    }
})

// Emits
const emit = defineEmits(['close', 'insert-text', 'ai-action'])

// 响应式数据
const inputRef = ref(null)
const inputText = ref('')
const selectedAction = ref('')
const isLoading = ref(false)
const showDropdown = ref(true)
const aiResult = ref('')
const displayText = ref('') // 用于打字机效果的显示文本
const typewriterInterval = ref(null) // 打字机效果定时器
const streamController = ref(null) // 流式请求控制器
const ignoreOutsideClick = ref(false) // 打开后短时间内忽略第一次外点

// 快捷操作菜单
const quickActions = [
    { label: '续写', value: 'continue' },
    { label: '润色', value: 'polish' },
    { label: '总结', value: 'summary' },
    { label: '翻译', value: 'translate' }
]

// 计算属性
const popupStyle = computed(() => {
    const { x, y } = props.position
    return {
        position: 'absolute',
        left: `${x}px`,
        top: `${y}px`,
        zIndex: 9999
    }
})

const loadingText = computed(() => {
    const action = selectedAction.value
    return `${getOperationTypeLabel(action)}中...`
})

// 加载中不显示下拉菜单，加载完成后也不显示
const dropdownVisible = computed(() => {
    return showDropdown.value && !isLoading.value && !aiResult.value
})

// 获取要处理的内容 - 支持外部传入内容
const getContentToProcess = (externalContent = null) => {
    // 如果外部传入了内容，优先使用外部内容
    if (externalContent) {
        return externalContent
    }

    // 获取选中文本和用户输入文本
    const selected = props.selectedText?.trim() || ''
    const input = inputText.value?.trim() || ''

    // 如果有选中文本，将选中文本和用户输入组合发送给后端
    if (selected) {
        return input ? `${selected} ${input}` : selected
    }

    // 如果没有选中文本，只发送用户输入
    return input
}




// 方法
const handleActionSelect = (action) => {
    selectedAction.value = action
    showDropdown.value = false
    // 自动聚焦输入框
    nextTick(() => {
        inputRef.value?.focus()
        // 自动触发API调用
        handleSubmit()
    })
}

// 打字机效果
const startTypewriter = (text) => {
    displayText.value = ''
    let index = 0

    typewriterInterval.value = setInterval(() => {
        const currentTargetText = aiResult.value

        if (index < currentTargetText.length) {
            displayText.value += currentTargetText[index]
            index++
        } else {
            // 如果当前显示的内容已经达到目标长度，检查是否还有新内容
            if (aiResult.value && aiResult.value.length > index) {
                // 继续循环，让上面的逻辑处理新内容
            } else {
                clearInterval(typewriterInterval.value)
                typewriterInterval.value = null
            }
        }
    }, 30) // 每30ms显示一个字符
}

// 停止打字机效果
const stopTypewriter = () => {
    if (typewriterInterval.value) {
        clearInterval(typewriterInterval.value)
        typewriterInterval.value = null
    }
}



// 支持外部调用的提交方法
const handleSubmit = async (externalAction = null, externalContent = null) => {
    const content = getContentToProcess(externalContent)
    if (!content) {
        ElMessage.warning('请输入要处理的内容')
        return
    }
    // 如果已有请求在进行，直接忽略新的触发，避免并发冲突
    if (isLoading.value && !streamController.value) {
        return
    }

    // 检查是否有正确的操作类型
    const validActions = ['continue', 'polish', 'summary', 'translate']
    const action = externalAction || selectedAction.value

    // 如果没有有效的操作类型，设置为null
    const finalAction = validActions.includes(action) ? action : null

    // 确保外部触发时也更新本地选中动作，以复用原有加载中文案与动效
    selectedAction.value = action
    isLoading.value = true
    showDropdown.value = false
    aiResult.value = ''
    displayText.value = ''

    try {
        // 构建请求参数，如果没有有效操作类型则不传递operation_type字段
        const requestParams = { content }
        if (finalAction) {
            requestParams.operation_type = finalAction
        }

        // 调用真实的AI API
        streamController.value = aiAssistStream(
            requestParams,
            {
                onMessage: (content) => {
                    // 实时更新AI结果
                    aiResult.value += content

                    // 一旦收到内容，立即隐藏加载动画
                    isLoading.value = false

                    // 如果打字机效果还没开始，启动它
                    if (!typewriterInterval.value) {
                        startTypewriter(aiResult.value)
                    }
                },
                onError: (error) => {
                    console.error('AI处理失败:', error)
                    ElMessage.error(error.message || 'AI处理失败，请重试')
                    isLoading.value = false
                    stopTypewriter()
                },
                onComplete: () => {
                    isLoading.value = false
                    // 确保完整内容显示
                    displayText.value = aiResult.value
                    // 停止打字机效果
                    stopTypewriter()
                }
            }
        )

    } catch (error) {
        console.error('AI处理失败:', error)
        ElMessage.error('AI处理失败，请重试')
        isLoading.value = false
    }
}

// 中断AI处理
const handleInterrupt = () => {
    if (streamController.value) {
        streamController.value.close()
        streamController.value = null
    }
    stopTypewriter()
    isLoading.value = false
    ElMessage.info('已中断AI处理')
}

const handleInsertResult = () => {
    const content = aiResult.value || displayText.value
    if (content) {
        // 移除HTML标签，只保留纯文本
        const textContent = content.replace(/<[^>]*>/g, '')

        // 直接插入AI生成的内容，不拼接选中文本
        emit('insert-text', textContent)
        ElMessage.success('内容已插入到编辑器')
    }
    handleClose()
}

const handleCopyResult = async () => {
    const content = aiResult.value || displayText.value
    if (content) {
        const textContent = content.replace(/<[^>]*>/g, '')
        try {
            await navigator.clipboard.writeText(textContent)
            ElMessage.success('内容已复制到剪贴板')
        } catch (error) {
            console.error('复制失败:', error)
            ElMessage.error('复制失败，请重试')
        }
    }
}

const handleClose = () => {
    // 中断正在进行的请求
    if (streamController.value) {
        streamController.value.close()
        streamController.value = null
    }

    // 停止打字机效果
    stopTypewriter()

    // 重置状态
    inputText.value = ''
    selectedAction.value = ''
    isLoading.value = false
    showDropdown.value = true
    aiResult.value = ''
    displayText.value = ''

    emit('close')
}

// 键盘事件处理
const handleKeydown = (e) => {
    if (!props.visible) return

    if (e.key === 'Escape') {
        if (isLoading.value) {
            handleInterrupt()
        } else {
            handleClose()
        }
    }
}

// 外部点击关闭
const handleOutsideClick = (e) => {
    if (!props.visible) return

    // 弹窗刚打开时，忽略首次外部点击（避免因工具栏点击而立刻关闭）
    if (ignoreOutsideClick.value) return

    const target = e.target
    // 忽略点击 wangEditor 面板（工具栏下拉）
    if (target.closest('.w-e-panel') || target.closest('.w-e-drop-panel')) return

    if (!target.closest('.ai-writing-popup')) {
        handleClose()
    }
}

// 监听visible变化，自动聚焦
watch(() => props.visible, (newVisible) => {
    if (newVisible) {
        showDropdown.value = true
        // 打开后 250ms 内忽略外部点击
        ignoreOutsideClick.value = true
        setTimeout(() => {
            ignoreOutsideClick.value = false
        }, 250)
        // 不自动填充选中文本到输入框，保持选中状态
        nextTick(() => {
            inputRef.value?.focus()
        })
    }
})

// 生命周期
onMounted(() => {
    document.addEventListener('keydown', handleKeydown)
    document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
    // 清理资源
    if (streamController.value) {
        streamController.value.close()
    }
    stopTypewriter()

    document.removeEventListener('keydown', handleKeydown)
    document.removeEventListener('click', handleOutsideClick)
})

// 暴露方法给父组件调用
defineExpose({
    handleSubmit
})
</script>

<style lang="scss" scoped>
.ai-writing-popup {
    position: fixed;
    background: white;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    min-width: 300px;
    z-index: 9999;
    animation: popupFadeIn 0.2s ease-out;

    .input-section {
        .input-wrapper {
            display: flex;
            align-items: center;
            border: 2px solid #ff6b35;
            border-radius: 8px;
            padding: 8px 12px;
            background: white;
            transition: border-color 0.2s ease;

            &:focus-within {
                border-color: #ff8c42;
                box-shadow: 0 0 0 3px rgba(255, 107, 53, 0.1);
            }

            .text-input {
                flex: 1;
                border: none;
                outline: none;
                font-size: 16px;
                color: #333;
                background: transparent;

                &::placeholder {
                    color: #999;
                }
            }

            .send-button {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 32px;
                height: 32px;
                border: none;
                background: #ff6b35;
                color: white;
                border-radius: 6px;
                cursor: pointer;
                transition: all 0.2s ease;
                margin-left: 8px;

                &:hover:not(:disabled) {
                    background: #ff8c42;
                    transform: translateY(-1px);
                }

                &:disabled {
                    background: #ccc;
                    cursor: not-allowed;
                }

                .send-icon,
                .loading-icon {
                    font-size: 16px;
                }

                .loading-icon {
                    animation: spin 1s linear infinite;
                }
            }
        }
    }

    .dropdown-menu {
        background: white;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        margin-top: 4px;
        overflow: hidden;

        .dropdown-item {
            padding: 12px 16px;
            cursor: pointer;
            font-size: 14px;
            color: #333;
            transition: background-color 0.2s ease;
            border-bottom: 1px solid #f0f0f0;

            &:last-child {
                border-bottom: none;
            }

            &:hover {
                background-color: #f8f9fa;
            }
        }
    }

    .status-section {
        padding: 16px;
        background: #f8f9fa;
        border-radius: 8px;
        margin-top: 8px;

        .loading-content {
            display: flex;
            align-items: center;
            gap: 12px;
            color: #666;

            .loading-spinner {
                font-size: 18px;
                animation: spin 1s linear infinite;
            }

            .loading-text {
                font-size: 14px;
                flex: 1;
            }

            .interrupt-button {
                padding: 4px 8px;
                border: 1px solid #ff6b35;
                background: white;
                color: #ff6b35;
                border-radius: 4px;
                cursor: pointer;
                font-size: 12px;
                transition: all 0.2s ease;

                &:hover {
                    background: #ff6b35;
                    color: white;
                }
            }
        }
    }

    .result-section {
        margin-top: 8px;

        .result-content {
            .result-text {
                background: #f8f9fa;
                border: 1px solid #e9ecef;
                border-radius: 8px;
                padding: 16px;
                margin-bottom: 12px;
                line-height: 1.6;
                color: #333;
                white-space: pre-wrap;
                position: relative;

                &.typing::after {
                    content: '|';
                    color: #ff6b35;
                    animation: blink 1s infinite;
                    font-weight: bold;
                }
            }

            .result-actions {
                display: flex;
                gap: 8px;

                .skip-button,
                .insert-button,
                .copy-button {
                    padding: 8px 16px;
                    border: 1px solid #e0e0e0;
                    background: white;
                    color: #333;
                    border-radius: 6px;
                    cursor: pointer;
                    font-size: 14px;
                    transition: all 0.2s ease;

                    &:hover {
                        background: #f5f5f5;
                    }
                }

                .skip-button {
                    background: #f8f9fa;
                    color: #666;
                    border-color: #dee2e6;

                    &:hover {
                        background: #e9ecef;
                    }
                }

                .insert-button {
                    background: #ff6b35;
                    color: white;
                    border-color: #ff6b35;

                    &:hover {
                        background: #ff8c42;
                    }
                }
            }
        }
    }
}

@keyframes popupFadeIn {
    from {
        opacity: 0;
        transform: translateY(-10px) scale(0.95);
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

@keyframes blink {

    0%,
    50% {
        opacity: 1;
    }

    51%,
    100% {
        opacity: 0;
    }
}
</style>
