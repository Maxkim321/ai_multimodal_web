<template>
    <div class="image-conversation">
        <!-- 用户消息 -->
        <div class="conversation-item user-item">
            <div class="message-avatar">
                <img :src="userAvatar" alt="用户头像" />
            </div>
            <div class="message-content">
                <div class="message-bubble user-bubble">
                    <p class="message-text">{{ conversation.userMessage }}</p>
                </div>
            </div>
        </div>

        <!-- AI 回复消息 -->
        <div class="conversation-item ai-item">
            <div class="message-avatar">
                <img :src="aiAvatar" alt="AI头像" />
            </div>
            <div class="message-content">
                <!-- AI 回复文本 -->
                <div class="reply-text">
                    <el-icon class="reply-icon">
                        <Picture />
                    </el-icon>
                    <span>已为您生成以下图片:</span>
                </div>

                <!-- 图片卡片容器 -->
                <div class="image-card" v-if="conversation.imageUrl">
                    <div class="image-wrapper">
                        <el-image :src="conversation.imageUrl" :preview-src-list="[conversation.imageUrl]"
                            :initial-index="0" fit="contain" preview-teleported hide-on-click-modal
                            class="generated-image">
                            <template #error>
                                <div class="image-error">
                                    <el-icon>
                                        <Picture />
                                    </el-icon>
                                    <span>图片加载失败</span>
                                </div>
                            </template>
                        </el-image>
                        <!-- 图片右上角操作图标 -->
                        <div class="image-actions" v-if="!isCollectMode">
                            <el-icon @click.stop="handleCollect"
                                :class="['action-icon', { 'collected': conversation.isCollected }]"
                                :title="conversation.isCollected ? '取消收藏' : '收藏'">
                                <StarFilled v-if="conversation.isCollected" />
                                <Star v-else />
                            </el-icon>
                            <el-icon @click.stop="handleShare" class="action-icon" title="分享">
                                <Share />
                            </el-icon>
                        </div>
                    </div>
                </div>

                <!-- 加载中的占位 -->
                <div v-else-if="conversation.isGenerating" class="loading-placeholder">
                    <el-icon class="loading-icon">
                        <Loading />
                    </el-icon>
                    <span>正在生成图片...</span>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Picture, Share, Star, StarFilled, Loading } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import userAvatarImg from '@/assets/user-avatar.png'
import aiAvatarImg from '@/assets/ai-avatar.png'

const props = defineProps({
    conversation: {
        type: Object,
        required: true
    },
    isCollectMode: {
        type: Boolean,
        default: false
    }
})

const emit = defineEmits(['collect', 'uncollect', 'share'])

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

// 收藏/取消收藏
const handleCollect = () => {
    if (props.conversation.isCollected) {
        emit('uncollect', props.conversation)
    } else {
        emit('collect', props.conversation)
    }
}

// 分享
const handleShare = () => {
    emit('share', props.conversation)
}
</script>

<style lang="scss" scoped>
.image-conversation {
    display: flex;
    flex-direction: column;
    gap: 24px;
    margin-bottom: 32px;
    animation: fadeInUp 0.3s ease-out;

    .conversation-item {
        display: flex;
        gap: 12px;
        max-width: 896px;
        padding-left: 20%;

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

            .message-bubble {
                padding: 12px 16px;
                border-radius: 10px;
                max-width: fit-content;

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
            }

            .reply-text {
                display: flex;
                align-items: center;
                gap: 8px;
                color: #FF7F50;
                font-size: 14px;
                margin-bottom: 12px;

                .reply-icon {
                    font-size: 18px;
                }
            }

            .image-card {
                .image-wrapper {
                    position: relative;
                    max-width: 350px;
                    border-radius: 12px;
                    overflow: hidden;
                    transition: all 0.3s ease;

                    .generated-image {
                        width: 100%;
                        display: block;
                        border-radius: 12px;
                        cursor: pointer;
                        transition: transform 0.3s ease;

                        :deep(.el-image__inner) {
                            width: 100%;
                            height: auto;
                            transition: transform 0.3s ease;
                        }

                        .image-error {
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            width: 100%;
                            height: 200px;
                            background: #F9FAFB;
                            color: #9CA3AF;
                            gap: 8px;

                            .el-icon {
                                font-size: 32px;
                            }
                        }
                    }

                    &:hover {
                        .generated-image :deep(.el-image__inner) {
                            transform: scale(1.02);
                        }

                        .image-actions {
                            opacity: 1;
                        }
                    }

                    .image-actions {
                        position: absolute;
                        top: 12px;
                        right: 12px;
                        display: flex;
                        gap: 8px;
                        opacity: 0;
                        transition: opacity 0.3s ease;

                        .action-icon {
                            width: 36px;
                            height: 36px;
                            background: rgba(255, 255, 255, 0.95);
                            border-radius: 50%;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            cursor: pointer;
                            font-size: 18px;
                            color: #6B7280;
                            transition: all 0.3s ease;
                            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

                            &:hover {
                                background: #FFFFFF;
                                color: #FF7F50;
                                transform: scale(1.1);
                            }

                            &.collected {
                                color: #FFD700;
                            }
                        }
                    }
                }
            }

            .loading-placeholder {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 16px;
                padding: 60px 40px;
                background: #F9FAFB;
                border-radius: 12px;
                border: 2px dashed #E5E7EB;
                max-width: 400px;

                .loading-icon {
                    font-size: 48px;
                    color: #FF7F50;
                    animation: spin 1.5s linear infinite;
                }

                span {
                    color: #6B7280;
                    font-size: 14px;
                }
            }
        }
    }
}

@keyframes fadeInUp {
    0% {
        opacity: 0;
        transform: translateY(20px);
    }

    100% {
        opacity: 1;
        transform: translateY(0);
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
