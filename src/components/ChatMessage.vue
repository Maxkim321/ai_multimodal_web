<template>
    <div class="chat-message" :class="{ 'ai-message': message.type === 'ai' }">
        <div class="message-avatar">
            <img :src="message.type === 'user' ? userAvatar : aiAvatar"
                :alt="message.type === 'user' ? '用户头像' : 'AI头像'" />
        </div>

        <div class="message-content">
            <!-- 思维链折叠面板（仅深度思考模型显示） -->
            <el-collapse v-if="message.type === 'ai' && message.thinking" class="thinking-collapse"
                v-model="activeNames">
                <el-collapse-item name="thinking">
                    <template #title>
                        <div class="thinking-title">
                            <el-icon>
                                <View />
                            </el-icon>
                            <span>思考过程</span>
                        </div>
                    </template>
                    <div class="thinking-content">{{ message.thinking }}</div>
                </el-collapse-item>
            </el-collapse>

            <!-- 用户消息：纯文本 -->
            <div v-if="message.type === 'user'" class="message-bubble user-bubble">
                <p class="message-text">{{ message.content }}</p>
            </div>

            <!-- AI 回复：Markdown 渲染 -->
            <AiAnswer v-if="message.type === 'ai' && message.content" :content="message.content" />

            <!-- AI 回复时的打字机效果 -->
            <div v-if="message.type === 'ai' && message.isTyping" class="message-bubble ai-bubble">
                <div class="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>

            <!-- AI回复的功能图标 -->
            <div v-if="message.type === 'ai' && message.content" class="message-actions">
                <!-- 批量下载模式：显示复选框 -->
                <template v-if="isSelectMode">
                    <el-checkbox :model-value="isSelected" @change="toggleSelect" class="select-checkbox">
                        选择此条对话
                    </el-checkbox>
                </template>
                <!-- 批量收藏模式：显示复选框 -->
                <template v-else-if="isCollectMode">
                    <el-checkbox :model-value="isSelected" @change="toggleSelect" class="select-checkbox">
                        选择此条对话
                    </el-checkbox>
                </template>
                <!-- 正常模式：显示功能图标 -->
                <template v-else>
                    <el-icon @click="copyMessage" class="action-icon" title="复制">
                        <CopyDocument />
                    </el-icon>
                    <el-icon @click="toggleVoice" class="action-icon" :class="{ 'playing': voiceStatus === 'playing' }"
                        :title="getVoiceTitle()">
                        <VideoPause v-if="voiceStatus === 'playing'" />
                        <VideoPlay v-else-if="voiceStatus === 'paused'" />
                        <Microphone v-else />
                    </el-icon>
                    <el-icon @click="handleCollectClick" class="action-icon"
                        :class="{ 'collected': message.isCollected }" :title="message.isCollected ? '取消收藏' : '收藏'">
                        <StarFilled v-if="message.isCollected" />
                        <Star v-else />
                    </el-icon>
                    <el-icon @click="downloadMessage" class="action-icon" title="下载">
                        <Download />
                    </el-icon>
                </template>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import userAvatarImg from '@/assets/user-avatar.png'
import aiAvatarImg from '@/assets/ai-avatar.png'
import AiAnswer from './AiAnswer.vue'
import aiVoiceManager from '@/utils/aiVoiceManager'
import { copyToClipboard } from '@/utils/fileUtil'

const props = defineProps({
    message: {
        type: Object,
        required: true
    },
    // 是否处于批量下载选择模式
    isSelectMode: {
        type: Boolean,
        default: false
    },
    // 是否处于批量收藏选择模式
    isCollectMode: {
        type: Boolean,
        default: false
    },
    // 是否被选中
    isSelected: {
        type: Boolean,
        default: false
    }
})

const emit = defineEmits(['toggle-select', 'enter-select-mode', 'enter-collect-mode', 'collect', 'uncollect'])

// 控制思考过程的展开状态
const activeNames = ref([])

// 监听思考内容变化，如果有内容则默认展开
watch(() => props.message.thinking, (newThinking) => {
    if (newThinking && newThinking.trim()) {
        activeNames.value = ['thinking']
    }
}, { immediate: true })

const authStore = useAuthStore()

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

// ============ 语音播放相关 ============
const voiceStatus = ref('idle') // idle: 未播放, playing: 播放中, paused: 暂停
let statusCheckInterval = null // 状态检查定时器

// 更新语音状态
const updateVoiceStatus = () => {
    voiceStatus.value = aiVoiceManager.getPlayStatus(props.message)
}

// 获取语音按钮标题
const getVoiceTitle = () => {
    if (voiceStatus.value === 'playing') return '暂停'
    if (voiceStatus.value === 'paused') return '继续播放'
    return 'AI语音朗读'
}

// 切换语音播放状态
const toggleVoice = async () => {
    try {
        if (!aiVoiceManager.isSupported()) {
            ElMessage.warning('当前浏览器不支持语音播放功能')
            return
        }

        await aiVoiceManager.playVoice(props.message)
        // 立即更新状态
        updateVoiceStatus()
    } catch (error) {
        console.error('语音播放失败:', error)
        ElMessage.error(error.message || '语音播放失败，请稍后重试')
    }
}

// 组件挂载时启动状态检查
onMounted(() => {
    // 每100ms检查一次播放状态
    statusCheckInterval = setInterval(() => {
        updateVoiceStatus()
    }, 100)
})

// 组件卸载前清理资源
onBeforeUnmount(() => {
    // 停止状态检查
    if (statusCheckInterval) {
        clearInterval(statusCheckInterval)
        statusCheckInterval = null
    }

    // 如果当前消息正在播放，停止播放
    if (aiVoiceManager.currentItem === props.message) {
        aiVoiceManager.stopVoice()
    }
})

// ============ 其他功能 ============
const copyMessage = async () => {
    try {
        const success = await copyToClipboard(props.message.content)
        if (success) {
            ElMessage.success('已复制')
        } else {
            ElMessage.error('复制失败，请重试')
        }
    } catch (err) {
        console.error('复制失败:', err)
        ElMessage.error('复制失败')
    }
}

// 点击收藏按钮
const handleCollectClick = () => {
    if (props.message.isCollected) {
        // 已收藏，直接取消收藏
        emit('uncollect', props.message)
    } else {
        // 未收藏，进入批量收藏选择模式
        emit('enter-collect-mode', props.message)
    }
}

// 点击下载按钮，进入批量下载选择模式
const downloadMessage = () => {
    emit('enter-select-mode', props.message)
}

// 切换选中状态
const toggleSelect = () => {
    emit('toggle-select', props.message)
}
</script>

<style lang="scss" scoped>
.chat-message {
    display: flex;
    gap: 12px;
    margin-bottom: 24px;
    animation: messageSlideIn 0.3s ease-out;

    &.ai-message {
        flex-direction: row;
    }

    .message-avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        overflow: hidden;
        flex-shrink: 0;

        img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }
    }

    .message-content {
        flex: 1;
        max-width: 844px;

        .thinking-collapse {
            margin-bottom: 12px;
            background: #F3F4F6;
            border-radius: 8px;
            border: none;

            :deep(.el-collapse-item__header) {
                background: transparent;
                border: none;
                padding: 8px 12px;
                color: #6B7280;
                font-size: 14px;

                .thinking-title {
                    display: flex;
                    align-items: center;
                    gap: 6px;

                    .el-icon {
                        font-size: 16px;
                    }
                }
            }

            :deep(.el-collapse-item__wrap) {
                background: transparent;
                border: none;
            }

            :deep(.el-collapse-item__content) {
                padding: 8px 12px 12px;
                color: #4B5563;
                font-size: 14px;
                line-height: 20px;
            }

            .thinking-content {
                white-space: pre-wrap;
                word-break: break-word;
            }
        }

        // 用户消息样式
        .message-bubble {
            padding: 8px 16px;
            border-radius: 10px;
            margin-bottom: 8px;

            &.user-bubble {
                background: #FF7F50;
                color: #FFFFFF;

                .message-text {
                    margin: 0;
                    font-size: 16px;
                    line-height: 24px;
                    white-space: pre-wrap;
                    word-break: break-word;
                }
            }

            &.ai-bubble {
                background: #FFFFFF;
                border: 1px solid #E5E7EB;

                .typing-indicator {
                    display: flex;
                    align-items: center;
                    gap: 4px;

                    span {
                        width: 8px;
                        height: 8px;
                        border-radius: 50%;
                        background: #6B7280;
                        animation: typing 1.4s infinite ease-in-out;

                        &:nth-child(1) {
                            animation-delay: -0.32s;
                        }

                        &:nth-child(2) {
                            animation-delay: -0.16s;
                        }

                        &:nth-child(3) {
                            animation-delay: 0s;
                        }
                    }
                }
            }
        }

        .message-actions {
            display: flex;
            gap: 16px;
            margin-top: 8px;
            align-items: center;

            .action-icon {
                font-size: 24px;
                color: #6B7280;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: all 0.3s ease;

                &:hover {
                    background: #F3F4F6;
                    color: #FF7F50;
                }

                &.playing {
                    color: #FF7F50;
                    animation: pulse 1.5s ease-in-out infinite;
                }

                &.collected {
                    color: #FFD700;
                }
            }

            .select-checkbox {
                :deep(.el-checkbox__label) {
                    color: #374151;
                    font-size: 14px;
                }

                :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
                    background-color: #FF7F50;
                    border-color: #FF7F50;
                }
            }
        }
    }
}

@keyframes typing {

    0%,
    80%,
    100% {
        transform: scale(0.8);
        opacity: 0.5;
    }

    40% {
        transform: scale(1);
        opacity: 1;
    }
}

@keyframes messageSlideIn {
    0% {
        opacity: 0;
        transform: translateY(20px);
    }

    100% {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes pulse {
    0% {
        opacity: 1;
    }

    50% {
        opacity: 0.6;
    }

    100% {
        opacity: 1;
    }
}
</style>
