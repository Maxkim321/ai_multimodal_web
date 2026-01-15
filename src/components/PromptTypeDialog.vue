<template>
    <el-dialog v-model="visible" title="添加新分类" width="400px" :before-close="handleClose" center>
        <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
            <el-form-item label="分类名称" prop="name">
                <el-input v-model="form.name" @keydown.enter.prevent="handleSubmit" placeholder="请输入分类名称" maxlength="50"
                    show-word-limit clearable />
            </el-form-item>
        </el-form>

        <template #footer>
            <div class="dialog-footer">
                <el-button @click="handleClose" native-type="button">取消</el-button>
                <el-button type="primary" @click="handleSubmit" :loading="loading" native-type="button">
                    确定
                </el-button>
            </div>
        </template>
    </el-dialog>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'

// Props
const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false
    }
})

// Emits
const emit = defineEmits(['update:modelValue', 'confirm'])

// 响应式数据
const visible = ref(false)
const loading = ref(false)
const formRef = ref()

// 表单数据
const form = reactive({
    name: ''
})

// 表单验证规则
const rules = {
    name: [
        { required: true, message: '请输入分类名称', trigger: 'blur' },
        { min: 1, max: 50, message: '分类名称长度在1到50个字符', trigger: 'blur' }
    ]
}

// 监听modelValue变化
watch(() => props.modelValue, (newVal) => {
    visible.value = newVal
    if (newVal) {
        // 重置表单
        form.name = ''
        // 清除验证
        if (formRef.value) {
            formRef.value.clearValidate()
        }
    }
})

// 监听visible变化
watch(visible, (newVal) => {
    emit('update:modelValue', newVal)
})

// 方法
const handleClose = () => {
    visible.value = false
}

const handleSubmit = async () => {
    if (!formRef.value) return

    try {
        // 表单验证
        await formRef.value.validate()

        loading.value = true

        // 触发确认事件，传递表单数据
        emit('confirm', {
            name: form.name.trim()
        })

        // 注意：不在这里关闭弹窗，让父组件处理成功后的关闭逻辑

    } catch (error) {
        console.error('表单验证失败:', error)
    } finally {
        loading.value = false
    }
}
</script>

<style lang="scss" scoped>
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
</style>
