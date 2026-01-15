<template>
    <div class="image-input-panel">
        <div class="input-container">
            <!-- 输入框 -->
            <el-input v-model="imagePrompt" type="textarea" :rows="3" placeholder="请输入图片描述..." resize="none"
                @keydown.enter.prevent="handleEnter" class="prompt-input" />

            <!-- 右侧配置和按钮 -->
            <div class="config-panel">
                <!-- 尺寸选择 -->
                <el-select v-model="selectedSize" placeholder="选择尺寸" class="size-select"
                    popper-class="image-config-select">
                    <el-option v-for="size in sizeOptions" :key="size.value" :label="size.label" :value="size.value" />
                </el-select>

                <!-- 风格选择 -->
                <el-select v-model="selectedStyle" placeholder="选择风格" class="style-select"
                    popper-class="image-config-select">
                    <el-option v-for="style in styleOptions" :key="style.value" :label="style.label"
                        :value="style.value" />
                </el-select>

                <!-- 生成按钮 -->
                <el-button type="primary" class="generate-btn" :loading="isGenerating"
                    :disabled="!imagePrompt.trim() || isGenerating" @click="handleGenerate">
                    {{ isGenerating ? '生成中...' : '生成图片' }}
                </el-button>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, defineExpose } from 'vue'

const emit = defineEmits(['generate'])

const imagePrompt = ref('')
const selectedSize = ref('1024x1024')
const selectedStyle = ref('')
const isGenerating = ref(false)

// 尺寸选项
const sizeOptions = [
    { label: '1024 x 1024（1:1）', value: '1024x1024' },
    { label: '864 x 1152（3:4）', value: '864x1152' },
    { label: '1280 x 720（16:9）', value: '1280x720' },
    { label: '1152 x 864（4:3）', value: '1152x864' }
]

// 风格选项
const styleOptions = [
    { label: '写实风格', value: 'realistic' },
    { label: '科幻风格', value: 'sci-fi' },
    { label: '现代风格', value: 'modern' },
    { label: '幻想风格', value: 'fantasy' }
]

// 处理 Enter 键
const handleEnter = (e) => {
    if (e.shiftKey) {
        // Shift + Enter 换行
        return
    }
    // Enter 生成图片
    handleGenerate()
}

// 生成图片
const handleGenerate = () => {
    if (!imagePrompt.value.trim() || isGenerating.value) return

    emit('generate', {
        prompt: imagePrompt.value.trim(),
        size: selectedSize.value,
        style: selectedStyle.value
    })

    // 清空输入框
    imagePrompt.value = ''
}

// 设置生成状态
const setGeneratingState = (generating) => {
    isGenerating.value = generating
}

// 暴露方法给父组件
defineExpose({
    setGeneratingState
})
</script>

<style lang="scss" scoped>
.image-input-panel {
    position: fixed;
    bottom: 0;
    left: 50%;
    transform: translateX(calc(-50% + 200px));
    width: 100%;
    background: #FFFFFF;
    padding: 16px;
    z-index: 100;
    box-sizing: border-box;

    .input-container {
        display: flex;
        gap: 16px;
        max-width: 896px;
        margin: 0 auto;
        align-items: flex-end;

        .prompt-input {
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

        .config-panel {
            display: flex;
            flex-direction: column;
            gap: 8px;
            min-width: 160px;

            .size-select,
            .style-select {
                width: 100%;

                :deep(.el-input__inner) {
                    border-color: #E5E7EB;
                    border-radius: 8px;

                    &:focus,
                    &:hover {
                        border-color: #FF7F50;
                    }
                }
            }

            .generate-btn {
                width: 100%;
                height: 40px;
                background: #FF7F50;
                border: none;
                border-radius: 10px;
                font-size: 16px;
                font-weight: 500;
                transition: all 0.3s ease;

                &:hover:not(:disabled) {
                    background: #E65A3A;
                }

                &:disabled {
                    background: #E5E7EB;
                    color: #9CA3AF;
                    cursor: not-allowed;
                }
            }
        }
    }
}

// 下拉菜单样式
:deep(.image-config-select) {
    .el-select-dropdown__item {
        padding: 10px 12px;
        font-size: 14px;

        &:hover {
            background: #F9FAFB;
            color: #FF7F50;
        }

        &.selected {
            color: #FF7F50;
            font-weight: 500;
        }
    }
}
</style>
