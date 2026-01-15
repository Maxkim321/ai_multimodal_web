<template>
    <el-dialog v-model="visible" title="分享图片" width="600px" :before-close="handleClose" class="image-share-modal"
        align-center>
        <div class="share-content">
            <!-- 分享卡片容器 -->
            <div class="share-card" ref="shareCardRef">
                <!-- 图片 -->
                <div class="share-image-wrapper">
                    <img :src="conversation?.imageUrl" alt="分享图片" v-if="conversation?.imageUrl" />
                </div>

                <!-- 图片信息 -->
                <div class="share-info">
                    <div class="info-item">
                        <span class="info-label">提示词：</span>
                        <span class="info-value">{{ conversation?.userMessage || '暂无' }}</span>
                    </div>
                    <div class="info-item" v-if="displayStyle">
                        <span class="info-label">风格：</span>
                        <span class="info-value">{{ displayStyle }}</span>
                    </div>
                    <div class="info-item" v-if="displaySize">
                        <span class="info-label">尺寸：</span>
                        <span class="info-value">{{ displaySize }}</span>
                    </div>
                    <div class="info-item" v-if="displayTime">
                        <span class="info-label">创建时间：</span>
                        <span class="info-value">{{ displayTime }}</span>
                    </div>
                </div>
            </div>
        </div>

        <template #footer>
            <div class="dialog-footer">
                <el-button @click="handleClose">取消</el-button>
                <el-button type="primary" @click="handleCopy" :loading="isProcessing">
                    <el-icon>
                        <CopyDocument v-if="!isProcessing" />
                        <Loading v-else />
                    </el-icon>
                    复制图片
                </el-button>
            </div>
        </template>
    </el-dialog>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { CopyDocument, Loading } from '@element-plus/icons-vue'
import html2canvas from 'html2canvas'
import { copyImageToClipboard } from '@/utils/fileUtil'
import { formatDate } from '@/utils/dateUtil'
import { formatSize, formatStyle } from '@/stores/image.js'

const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false
    },
    conversation: {
        type: Object,
        default: null
    }
})

const emit = defineEmits(['update:modelValue', 'close'])

const visible = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
})

const shareCardRef = ref(null)
const isProcessing = ref(false)

// 显示风格
const displayStyle = computed(() => {
    return formatStyle(props.conversation?.style)
})

// 显示尺寸
const displaySize = computed(() => {
    return formatSize(props.conversation?.size)
})

// 显示时间
const displayTime = computed(() => {
    if (!props.conversation?.timestamp) return ''
    return formatDate(new Date(props.conversation.timestamp), 'YYYY-MM-DD HH:mm:ss')
})

const handleClose = () => {
    emit('close')
}

// 复制图片
const handleCopy = async () => {
    if (!shareCardRef.value || !props.conversation?.imageUrl) {
        ElMessage.warning('请等待图片加载完成')
        return
    }

    try {
        isProcessing.value = true

        // 等待图片加载完成
        await new Promise((resolve) => {
            const img = shareCardRef.value.querySelector('img')
            if (img && img.complete) {
                resolve()
            } else if (img) {
                img.onload = resolve
                img.onerror = resolve
                // 超时处理
                setTimeout(resolve, 3000)
            } else {
                resolve()
            }
        })

        await nextTick()

        // 使用 html2canvas 将卡片转换为图片
        const canvas = await html2canvas(shareCardRef.value, {
            backgroundColor: '#FFFFFF',
            scale: 2, // 提高清晰度
            useCORS: true,
            logging: false,
            allowTaint: true,
            width: shareCardRef.value.offsetWidth,
            height: shareCardRef.value.offsetHeight
        })

        // 复制图片到剪贴板
        const copySuccess = await copyImageToClipboard(canvas)
        if (copySuccess) {
            ElMessage.success('图片已复制到剪贴板')
        } else {
            ElMessage.error('复制失败，请重试')
        }
    } catch (error) {
        console.error('处理图片失败:', error)
        ElMessage.error('复制失败，请重试')
    } finally {
        isProcessing.value = false
    }
}
</script>

<style lang="scss" scoped>
.image-share-modal {
    :deep(.el-dialog__body) {
        padding: 24px;
    }

    .share-content {
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 400px;
        padding: 20px 0;

        .share-card {
            width: 100%;
            max-width: 500px;
            background: #FFFFFF;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            transition: transform 0.3s ease;

            .share-image-wrapper {
                width: 100%;
                background: #F9FAFB;
                overflow: hidden;

                img {
                    width: 100%;
                    height: auto;
                    display: block;
                    object-fit: contain;
                }
            }

            .share-info {
                padding: 24px;
                background: #FFFFFF;

                .info-item {
                    display: flex;
                    align-items: flex-start;
                    margin-bottom: 16px;
                    line-height: 24px;

                    &:last-child {
                        margin-bottom: 0;
                    }

                    .info-label {
                        flex-shrink: 0;
                        min-width: 80px;
                        font-size: 14px;
                        font-weight: 600;
                        color: #6B7280;
                        margin-right: 8px;
                    }

                    .info-value {
                        flex: 1;
                        font-size: 14px;
                        color: #1F2937;
                        word-break: break-word;
                        white-space: pre-wrap;
                    }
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
