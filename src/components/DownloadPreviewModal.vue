<template>
    <el-dialog v-model="visible" title="下载预览" width="80%" :before-close="handleClose" class="download-preview-modal">
        <div class="preview-content" ref="previewRef">
            <div class="preview-header">
                <h2>对话记录</h2>
                <div class="preview-meta">
                    <span>共 {{ messages.length }} 条对话</span>
                    <span>{{ formatDate(new Date()) }}</span>
                </div>
            </div>

            <div class="preview-messages">
                <div v-for="msg in messages" :key="msg.id" class="preview-message-item">
                    <!-- 用户消息 -->
                    <div v-if="msg.userMessage" class="user-section">
                        <div class="user-content">{{ msg.userMessage }}</div>
                    </div>

                    <!-- AI回复 -->
                    <div v-if="msg.aiMessage" class="ai-section">
                        <!-- 思考过程 -->
                        <div v-if="msg.thinking" class="thinking-section">
                            <div class="thinking-label">思考过程：</div>
                            <div class="thinking-content">{{ msg.thinking }}</div>
                        </div>
                        <!-- AI回复内容 -->
                        <AiAnswer :content="msg.aiMessage" />
                    </div>

                    <div class="divider"></div>
                </div>
            </div>
        </div>

        <template #footer>
            <div class="dialog-footer">
                <el-button @click="handleClose">取消</el-button>
                <el-button type="primary" @click="downloadAsText" :loading="isDownloading">
                    <el-icon>
                        <Document />
                    </el-icon>
                    下载文本文档
                </el-button>
                <el-button type="primary" @click="downloadAsImage" :loading="isDownloading">
                    <el-icon>
                        <Picture />
                    </el-icon>
                    下载图片
                </el-button>
            </div>
        </template>
    </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onUnmounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import html2canvas from 'html2canvas'
import AiAnswer from './AiAnswer.vue'
import { downloadText, downloadFile } from '@/utils/fileUtil'
import { formatDate } from '@/utils/dateUtil'
import { createWatermark } from '@/utils/watermarkUtil'

const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false
    },
    messages: {
        type: Array,
        default: () => []
    }
})

const emit = defineEmits(['update:modelValue', 'close'])

const visible = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
})

const previewRef = ref(null)
const isDownloading = ref(false)
let destroyWatermark = null

// 初始化水印的函数
const initWatermark = async () => {
    // 先清理旧的水印
    if (destroyWatermark) {
        destroyWatermark()
        destroyWatermark = null
    }

    // 等待 DOM 更新
    await nextTick()

    // 再延迟一点，确保 el-dialog 的动画完成
    setTimeout(() => {
        if (previewRef.value) {
            destroyWatermark = createWatermark(previewRef.value, {
                text: '智能汇 AI',
                color: '#000000',
                opacity: 0.08,
                fontSize: 30,
                rotate: -20,
                density: 200
            })
        }
    }, 300)
}

// 监听弹窗打开，初始化水印
watch(visible, (newVal) => {
    if (newVal) {
        initWatermark()
    } else if (!newVal && destroyWatermark) {
        destroyWatermark()
        destroyWatermark = null
    }
})

// 组件卸载时清理
onUnmounted(() => {
    if (destroyWatermark) {
        destroyWatermark()
        destroyWatermark = null
    }
})

const handleClose = () => {
    emit('close')
}

// 下载为文本文档
const downloadAsText = async () => {
    try {
        isDownloading.value = true

        // 构建文本内容
        let content = '对话记录\n'
        content += `共 ${props.messages.length} 条对话\n`
        content += `导出时间：${formatDate(new Date())}\n`
        content += '='.repeat(50) + '\n\n'

        props.messages.forEach((msg, index) => {
            content += `对话 ${index + 1}\n`
            content += '-'.repeat(50) + '\n'

            if (msg.userMessage) {
                content += `用户提问：\n${msg.userMessage}\n\n`
            }

            if (msg.thinking) {
                content += `思考过程：\n${msg.thinking}\n\n`
            }

            if (msg.aiMessage) {
                content += `AI回答：\n${msg.aiMessage}\n\n`
            }

            content += '\n'
        })

        // 生成文件名
        const filename = `chat_history_${Date.now()}.txt`

        // 下载文本文件
        downloadText(content, filename)

        ElMessage.success('文本文档下载成功')
    } catch (error) {
        console.error('下载文本文档失败:', error)
        ElMessage.error('下载失败，请重试')
    } finally {
        isDownloading.value = false
    }
}

// 下载为图片
const downloadAsImage = async () => {
    try {
        isDownloading.value = true

        if (!previewRef.value) {
            throw new Error('预览内容未加载')
        }

        // 使用 html2canvas 将内容转换为图片
        const canvas = await html2canvas(previewRef.value, {
            backgroundColor: '#FFFFFF',
            scale: 2, // 提高清晰度
            useCORS: true,
            logging: false
        })

        // 转换为 Blob
        canvas.toBlob((blob) => {
            if (!blob) {
                throw new Error('图片生成失败')
            }

            // 生成下载链接
            const url = URL.createObjectURL(blob)
            const filename = `chat_history_${Date.now()}.png`

            // 下载图片
            downloadFile(url, filename)

            // 清理 URL
            setTimeout(() => URL.revokeObjectURL(url), 100)

            ElMessage.success('图片下载成功')
        }, 'image/png')
    } catch (error) {
        console.error('下载图片失败:', error)
        ElMessage.error('下载失败，请重试')
    } finally {
        isDownloading.value = false
    }
}
</script>

<style lang="scss" scoped>
.download-preview-modal {
    :deep(.el-dialog__body) {
        max-height: 70vh;
        overflow-y: auto;
        padding: 20px;
    }

    .preview-content {
        background: #FFFFFF;
        padding: 24px;

        .preview-header {
            margin-bottom: 24px;
            padding-bottom: 16px;
            border-bottom: 2px solid #E5E7EB;

            h2 {
                margin: 0 0 8px 0;
                font-size: 24px;
                font-weight: 600;
                color: #1F2937;
            }

            .preview-meta {
                display: flex;
                gap: 16px;
                font-size: 14px;
                color: #6B7280;

                span {
                    &:not(:last-child)::after {
                        content: '|';
                        margin-left: 16px;
                        color: #D1D5DB;
                    }
                }
            }
        }

        .preview-messages {
            .preview-message-item {
                margin-bottom: 24px;

                .message-label {
                    font-size: 14px;
                    font-weight: 600;
                    color: #374151;
                    margin-bottom: 8px;
                }

                .user-section {
                    margin-bottom: 16px;

                    .user-content {
                        background: #FF7F50;
                        color: #FFFFFF;
                        padding: 12px 16px;
                        border-radius: 8px;
                        font-size: 15px;
                        line-height: 22px;
                        white-space: pre-wrap;
                        word-break: break-word;
                    }
                }

                .ai-section {
                    .thinking-section {
                        margin-bottom: 12px;
                        padding: 12px;
                        background: #F3F4F6;
                        border-radius: 8px;

                        .thinking-label {
                            font-size: 13px;
                            font-weight: 600;
                            color: #6B7280;
                            margin-bottom: 8px;
                        }

                        .thinking-content {
                            font-size: 14px;
                            color: #4B5563;
                            line-height: 20px;
                            white-space: pre-wrap;
                            word-break: break-word;
                        }
                    }
                }

                .divider {
                    margin-top: 20px;
                    height: 1px;
                    background: #E5E7EB;
                }
            }
        }
    }

    .dialog-footer {
        display: flex;
        justify-content: flex-end;
        gap: 12px;

        .el-button--primary {
            background-color: #FF7F50;
            border-color: #FF7F50;

            &:hover {
                background-color: #FF6347;
                border-color: #FF6347;
            }
        }
    }
}
</style>

