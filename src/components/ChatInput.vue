<template>
    <div class="chat-input">
        <div class="input-container">
            <!-- 快速提示词面板 -->
            <QuickPromptPanel :is-visible="showQuickPromptPanel" @select-prompt="handleSelectPrompt"
                @hide-panel="hideQuickPromptPanel" />

            <el-input v-model="inputMessage" type="textarea" :rows="3" placeholder="请输入您的问题..." resize="none"
                @keydown.enter.prevent="handleEnter" @input="handleInput" @keydown="handleKeydown"
                class="message-input" />

            <div class="action-buttons">
                <button :class="['model-btn', { 'active': modelType === 'deep' }]" @click="toggleModel">
                    深度思考
                </button>
                <div class="right-actions">
                    <button class="send-btn" @click="sendMessage" :disabled="!inputMessage.trim() || isSending">
                        <span v-if="!isSending">发送</span>
                        <span v-else class="loading-spinner">发送中...</span>
                    </button>
                    <button class="clear-btn" @click="handleClearHistory" title="清空历史上下文">
                        <el-icon :size="18">
                            <BrushFilled />
                        </el-icon>
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, defineExpose, nextTick } from 'vue'
import QuickPromptPanel from './QuickPromptPanel.vue'

const emit = defineEmits(['send-message', 'clear-history'])

const inputMessage = ref('')
const modelType = ref('quick') // 默认快速思考
const isSending = ref(false) // 发送状态
const showQuickPromptPanel = ref(false) // 快速提示词面板显示状态

// 切换模型类型
const toggleModel = () => {
    modelType.value = modelType.value === 'quick' ? 'deep' : 'quick'
}

const sendMessage = () => {
    const message = inputMessage.value.trim()
    if (message && !isSending.value) {
        isSending.value = true
        emit('send-message', message, modelType.value)
        inputMessage.value = ''
    }
}

// 暴露方法给父组件调用
const setSendingState = (sending) => {
    isSending.value = sending
}

const handleEnter = (e) => {
    if (e.shiftKey) {
        // Shift + Enter 换行
        return
    }
    // Enter 发送消息
    sendMessage()
}

// 处理输入变化
const handleInput = () => {
    // 检查是否输入了 / 且面板未显示
    if (inputMessage.value === '/' && !showQuickPromptPanel.value) {
        showQuickPromptPanel.value = true
    } else if (inputMessage.value !== '/' && showQuickPromptPanel.value) {
        // 如果输入内容不是以 / 开头，隐藏面板
        hideQuickPromptPanel()
    }
}

// 处理键盘事件
const handleKeydown = (e) => {
    // 如果面板显示且按下 ESC，隐藏面板
    if (showQuickPromptPanel.value && e.key === 'Escape') {
        hideQuickPromptPanel()
    }
}

// 接收提示词内容并填入输入框
const fillPrompt = (prompt) => {
    inputMessage.value = prompt.prompt || prompt.title
}

// 处理快速提示词选择
const handleSelectPrompt = (prompt) => {
    // 清理输入框中的 / 符号，插入提示词内容
    inputMessage.value = prompt.prompt || prompt.title
    // 隐藏面板
    hideQuickPromptPanel()
}

// 隐藏快速提示词面板
const hideQuickPromptPanel = () => {
    showQuickPromptPanel.value = false
    // 如果输入框只有 / 符号，清空输入框
    if (inputMessage.value === '/') {
        inputMessage.value = ''
    }
}

// 清空历史上下文
const handleClearHistory = async () => {
    emit('clear-history')
}

// 暴露方法给父组件调用
defineExpose({
    fillPrompt,
    setSendingState
})
</script>

<style lang="scss" scoped>
.chat-input {
    position: fixed;
    bottom: 0;
    left: 50%;
    transform: translateX(calc(-50% + 200px));
    background: #FFFFFF;
    padding: 16px;
    z-index: 100;
    width: 100%;
    box-sizing: border-box;

    .input-container {
        position: relative;
        display: flex;
        align-items: flex-end;
        gap: 16px;
        max-width: 896px;
        margin: 0 auto;

        .message-input {
            flex: 1;

            :deep(.el-textarea__inner) {
                border: 1px solid #E5E7EB;
                border-radius: 10px;
                padding: 12px;
                font-size: 14px;
                line-height: 21px;
                resize: none;

                &:focus {
                    border-color: #FF7F50;
                    box-shadow: 0 0 0 2px rgba(255, 127, 80, 0.1);
                }
            }
        }

        .action-buttons {
            display: flex;
            flex-direction: column;
            gap: 8px;
            // align-items: flex-end;

            .model-btn {
                padding: 4px 6px;
                font-size: 12px;
                width: 80px;
                border: none;
                background: #F3F4F6;
                color: #6B7280;
                cursor: pointer;
                border-radius: 6px;
                transition: all 0.3s ease;

                &:hover {
                    background: #E5E7EB;
                }

                &.active {
                    background: #FF7F50;
                    color: #FFFFFF;
                }
            }

            .right-actions {
                display: flex;
                gap: 8px;
                align-items: center;

                .clear-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 40px;
                    height: 40px;
                    background: #F3F4F6;
                    color: #6B7280;
                    border: none;
                    border-radius: 10px;
                    cursor: pointer;
                    transition: all 0.3s ease;

                    &:hover {
                        background: #E5E7EB;
                        color: #FF7F50;
                    }

                    &:active {
                        transform: scale(0.95);
                    }
                }

                .send-btn {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 80px;
                    height: 40px;
                    background: #FF7F50;
                    color: #FFFFFF;
                    border: none;
                    border-radius: 10px;
                    font-size: 16px;
                    line-height: 24px;
                    cursor: pointer;
                    transition: all 0.3s ease;

                    &:hover:not(:disabled) {
                        background: #E65A3A;
                    }

                    &:disabled {
                        background: #E5E7EB;
                        color: #9CA3AF;
                        cursor: not-allowed;
                    }

                    .loading-spinner {
                        display: flex;
                        align-items: center;
                        gap: 4px;

                        &::after {
                            content: '';
                            width: 12px;
                            height: 12px;
                            border: 2px solid #FFFFFF;
                            border-top: 2px solid transparent;
                            border-radius: 50%;
                            animation: spin 1s linear infinite;
                        }
                    }
                }
            }
        }
    }
}

@keyframes spin {
    0% {
        transform: rotate(0deg);
    }

    100% {
        transform: rotate(360deg);
    }
}
</style>
