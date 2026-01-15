<template>
    <el-dialog v-model="visible" :title="isEdit ? '编辑提示词' : '新建提示词'" width="600px" :before-close="handleClose" center>
        <div class="prompt-form">
            <!-- 提示词列表 -->
            <div v-for="(prompt, index) in prompts" :key="index" class="prompt-item">
                <div class="prompt-header">
                    <span class="prompt-index">{{ index + 1 }}</span>
                </div>

                <el-form :model="prompt" :rules="rules" label-width="80px">
                    <el-form-item label="*类别" prop="type_id">
                        <el-select v-model="prompt.type_id" placeholder="请选择" class="type-select">
                            <el-option v-for="type in promptTypes" :key="type.prompt_type_id" :label="type.type_name"
                                :value="type.prompt_type_id" />
                        </el-select>
                    </el-form-item>

                    <el-form-item label="标题" prop="title">
                        <el-input v-model="prompt.title" placeholder="请输入标题" maxlength="500" show-word-limit
                            clearable />
                    </el-form-item>

                    <el-form-item label="*提示词" prop="prompt">
                        <el-input v-model="prompt.prompt" type="textarea" :rows="4" placeholder="请输入提示词"
                            maxlength="10000" show-word-limit clearable />
                    </el-form-item>
                </el-form>
            </div>

            <!-- 添加更多提示词 -->
            <div class="add-more" v-if="!isEdit">
                <span>...</span>
                <el-button v-if="prompts.length > 1" size="small" circle @click="removeLastPrompt">
                    <el-icon>
                        <Minus />
                    </el-icon>
                </el-button>
                <el-button v-if="prompts.length < 10" circle @click="addPrompt">
                    <el-icon>
                        <Plus />
                    </el-icon>
                </el-button>
            </div>

            <div v-if="prompts.length === 0" class="empty-state">
                <el-icon class="empty-icon">
                    <Document />
                </el-icon>
                <p class="empty-text">点击"+"按钮开始创建提示词</p>
            </div>
        </div>

        <template #footer>
            <div class="dialog-footer">
                <el-button @click="handleClose" native-type="button">取消</el-button>
                <el-button type="primary" @click="handleSubmit" :loading="loading" native-type="button">
                    确认
                </el-button>
            </div>
        </template>
    </el-dialog>
</template>

<script setup>
import { ref, reactive, watch, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { usePromptStore } from '@/stores/prompt.js'
import { storeToRefs } from 'pinia'

// Props
const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false
    },
    promptData: {
        type: Object,
        default: null
    }
})

// Emits
const emit = defineEmits(['update:modelValue', 'success'])

// 使用 Pinia store
const promptStore = usePromptStore()
const { promptTypes } = storeToRefs(promptStore)

// 响应式数据
const visible = ref(false)
const loading = ref(false)
const prompts = ref([])

// 计算属性
const isEdit = computed(() => props.promptData !== null)

// 表单验证规则
const rules = {
    type_id: [
        { required: true, message: '请选择分类', trigger: 'change' }
    ],
    title: [
        { max: 500, message: '标题长度不能超过500个字符', trigger: 'blur' }
    ],
    prompt: [
        { required: true, message: '请输入提示词内容', trigger: 'blur' },
        { min: 1, max: 10000, message: '内容长度在1到10000个字符', trigger: 'blur' }
    ]
}

// 监听modelValue变化
watch(() => props.modelValue, (newVal) => {
    visible.value = newVal
    if (newVal) {
        initForm()
    }
})

// 监听visible变化
watch(visible, (newVal) => {
    emit('update:modelValue', newVal)
})

// 初始化表单
const initForm = () => {
    if (isEdit.value && props.promptData) {
        // 编辑模式：单个提示词
        prompts.value = [{
            prompt_id: props.promptData.prompt_id,
            type_id: props.promptData.prompt_type_id,
            title: props.promptData.title,
            prompt: props.promptData.prompt
        }]
    } else {
        // 新建模式：默认一个空表单
        prompts.value = [{
            type_id: promptStore.activeTypeId === 'all' ? '' : promptStore.activeTypeId,
            title: '',
            prompt: ''
        }]
    }
}

// 添加提示词
const addPrompt = () => {
    if (prompts.value.length < 10) {
        prompts.value.push({
            type_id: '',
            title: '',
            prompt: ''
        })
    }
}

// 移除最后一个提示词
const removeLastPrompt = () => {
    if (prompts.value.length > 1) {
        prompts.value.pop()
    }
}

// 关闭弹窗
const handleClose = () => {
    visible.value = false
}

// 提交表单
const handleSubmit = async () => {
    // 验证所有表单
    const validPrompts = prompts.value.filter(p => p.type_id && p.prompt.trim())

    if (validPrompts.length === 0) {
        ElMessage.warning('请至少填写一个完整的提示词')
        return
    }

    try {
        loading.value = true

        if (isEdit.value) {
            // 编辑模式：更新单个提示词
            const prompt = validPrompts[0]
            const success = await promptStore.updatePrompt(prompt.prompt_id, prompt.title.trim(), prompt.prompt.trim())
            if (success) {
                ElMessage.success('提示词更新成功')
                emit('success')
                handleClose()
            }
        } else {
            // 新建模式：批量创建
            const success = await promptStore.createPrompts(validPrompts[0].type_id, validPrompts)
            if (success) {
                ElMessage.success(`成功创建 ${validPrompts.length} 个提示词`)
                emit('success')
                handleClose()
            }
        }
    } catch (error) {
        console.error('操作失败:', error)
    } finally {
        loading.value = false
    }
}
</script>

<style lang="scss" scoped>
.prompt-form {
    .prompt-item {
        background: #fafafa;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        padding: 16px;
        margin-bottom: 16px;

        &:last-child {
            margin-bottom: 0;
        }

        .prompt-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 16px;

            .prompt-index {
                font-weight: 500;
                color: #666;
                font-size: 14px;
            }
        }

        .type-select {
            width: 100%;
        }
    }

    .add-more {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        margin-top: 16px;
        color: #999;

        span {
            font-size: 18px;
        }

        .el-button {
            width: 32px;
            height: 32px;
        }
    }

    .empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 40px 20px;
        color: #999;
        border: 1px solid #e0e0e0;
        border-radius: 8px;
        background: #fafafa;

        .empty-icon {
            font-size: 48px;
            margin-bottom: 16px;
            opacity: 0.5;
        }

        .empty-text {
            margin: 0;
            font-size: 14px;
        }
    }
}

.dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
}

:deep(.el-dialog__header) {
    padding: 20px 20px 10px;
    border-bottom: 1px solid #f0f0f0;
}

:deep(.el-dialog__body) {
    padding: 20px;
}

:deep(.el-dialog__footer) {
    padding: 10px 20px 20px;
    border-top: 1px solid #f0f0f0;
}

:deep(.el-textarea__inner) {
    resize: vertical;
}
</style>
