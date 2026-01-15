<template>
    <transition name="slide-left">
        <div v-if="show" class="download-panel">
            <div class="panel-header">
                <h3>{{ panelTitle }}</h3>
            </div>
            <div class="panel-content">
                <div class="selected-count">
                    已选择 <span class="count">{{ selectedCount }}</span> 条对话
                </div>
                <div class="panel-actions">
                    <el-button type="primary" @click="handlePreview" :disabled="selectedCount === 0">
                        <el-icon>
                            <component :is="buttonIcon" />
                        </el-icon>
                        {{ buttonText }}
                    </el-button>
                    <el-button @click="handleCancel">取消</el-button>
                </div>
            </div>
        </div>
    </transition>
</template>

<script setup>
import { computed } from 'vue'
import { View, Star } from '@element-plus/icons-vue'

const props = defineProps({
    show: {
        type: Boolean,
        default: false
    },
    selectedCount: {
        type: Number,
        default: 0
    },
    // 模式：download（下载）或 collect（收藏）
    mode: {
        type: String,
        default: 'download',
        validator: (value) => ['download', 'collect'].includes(value)
    }
})

const emit = defineEmits(['preview', 'cancel'])

// 根据模式显示不同的标题
const panelTitle = computed(() => {
    return props.mode === 'collect' ? '批量收藏' : '批量下载'
})

// 根据模式显示不同的按钮文本
const buttonText = computed(() => {
    return props.mode === 'collect' ? '确认收藏' : '下载预览'
})

// 根据模式显示不同的图标
const buttonIcon = computed(() => {
    return props.mode === 'collect' ? Star : View
})

const handlePreview = () => {
    emit('preview')
}

const handleCancel = () => {
    emit('cancel')
}
</script>

<style lang="scss" scoped>
.download-panel {
    position: fixed;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 280px;
    background: #FFFFFF;
    border-radius: 12px 0 0 12px;
    box-shadow: -4px 0 20px rgba(0, 0, 0, 0.1);
    padding: 24px;
    z-index: 1000;

    .panel-header {
        margin-bottom: 20px;

        h3 {
            margin: 0;
            font-size: 18px;
            font-weight: 600;
            color: #1F2937;
        }
    }

    .panel-content {
        .selected-count {
            font-size: 14px;
            color: #6B7280;
            margin-bottom: 20px;
            padding: 12px;
            background: #F3F4F6;
            border-radius: 8px;
            text-align: center;

            .count {
                font-size: 20px;
                font-weight: 600;
                color: #FF7F50;
                margin: 0 4px;
            }
        }

        .panel-actions {
            display: flex;
            flex-direction: column;
            gap: 12px;

            .el-button {
                width: 100%;

                &.el-button--primary {
                    background-color: #FF7F50;
                    border-color: #FF7F50;

                    &:hover {
                        background-color: #FF6347;
                        border-color: #FF6347;
                    }

                    &:disabled {
                        background-color: #FDB39E;
                        border-color: #FDB39E;
                    }
                }
            }
        }
    }
}

// 滑入滑出动画
.slide-left-enter-active,
.slide-left-leave-active {
    transition: transform 0.3s ease;
}

.slide-left-enter-from,
.slide-left-leave-to {
    transform: translateX(100%) translateY(-50%);
}

.slide-left-enter-to,
.slide-left-leave-from {
    transform: translateX(0) translateY(-50%);
}
</style>
