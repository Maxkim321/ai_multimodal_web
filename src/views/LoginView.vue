<template>
    <div class="login-container">
        <div class="login-card">
            <!-- Logo 区域 -->
            <div class="logo-section">
                <div class="logo">
                    <span class="logo-text">智能汇</span>
                    <span class="logo-ai">Ai</span>
                </div>
            </div>

            <!-- 头像区域 -->
            <div class="avatar-section">
                <el-upload class="avatar-uploader" :auto-upload="false" :show-file-list="false"
                    :on-change="handleAvatarChange" :before-upload="beforeAvatarUpload">
                    <img v-if="avatarUrl" :src="avatarUrl" class="avatar" />
                    <el-icon v-else class="avatar-uploader-icon">
                        <Plus />
                    </el-icon>
                </el-upload>
            </div>

            <!-- 选项卡区域 -->
            <div class="tab-section">
                <div class="tabs">
                    <div class="tab-item" :class="{ active: activeTab === 'login' }" @click="switchTab('login')">
                        登录
                    </div>
                    <div class="tab-item" :class="{ active: activeTab === 'register' }" @click="switchTab('register')">
                        注册
                    </div>
                </div>
            </div>

            <!-- 表单区域 -->
            <div class="form-section">
                <el-form ref="formRef" :model="formData" :rules="formRules" label-width="0" size="large">
                    <!-- 用户名或邮箱 -->
                    <el-form-item prop="username">
                        <el-input v-model="formData.username" placeholder="用户名" prefix-icon="User" clearable />
                    </el-form-item>

                    <!-- 密码 -->
                    <el-form-item prop="password">
                        <el-input v-model="formData.password" type="password" placeholder="密码" prefix-icon="Lock"
                            show-password clearable />
                    </el-form-item>

                    <!-- 确认密码（仅注册时显示） -->
                    <el-form-item v-if="activeTab === 'register'" prop="confirmPassword">
                        <el-input v-model="formData.confirmPassword" type="password" placeholder="确认密码"
                            prefix-icon="Lock" show-password clearable />
                    </el-form-item>

                </el-form>
            </div>

            <!-- 按钮区域 -->
            <div class="button-section">
                <el-button type="primary" size="large" :loading="isLoading" @click="handleSubmit" class="submit-button">
                    {{ activeTab === 'login' ? '登录' : '注册' }}
                </el-button>
            </div>

        </div>
    </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

// 响应式数据
const activeTab = ref('login')
const isLoading = ref(false)
const formRef = ref()
const avatarUrl = ref('')

// 表单数据
const formData = reactive({
    username: '',
    password: '',
    confirmPassword: ''
})

// 头像文件存储
const avatarFile = ref(null)

// 表单验证规则（根据API文档的验证规则）
const formRules = computed(() => {
    const baseRules = {
        username: [
            { required: true, message: '用户名是必填项', trigger: 'blur' },
            {
                validator: (rule, value, callback) => {
                    if (!value) {
                        callback(new Error('用户名是必填项'))
                    } else if (value.length < 2) {
                        callback(new Error('用户名至少2个字符'))
                    } else if (value.length > 20) {
                        callback(new Error('用户名不能超过20个字符'))
                    } else {
                        // API文档规则：可包含中文、字母和数字
                        const usernamePattern = /^[\u4e00-\u9fa5a-zA-Z0-9]+$/
                        if (!usernamePattern.test(value)) {
                            callback(new Error('用户名只能包含中文、字母和数字'))
                        } else {
                            callback()
                        }
                    }
                },
                trigger: 'blur'
            }
        ],
        password: [
            { required: true, message: '密码是必填项', trigger: 'blur' },
            {
                validator: (rule, value, callback) => {
                    if (!value) {
                        callback(new Error('密码是必填项'))
                    } else if (value.length < 6) {
                        callback(new Error('密码至少6个字符'))
                    } else if (value.length > 30) {
                        callback(new Error('密码不能超过30个字符'))
                    } else {
                        // 注册时的密码复杂度要求
                        if (activeTab.value === 'register') {
                            const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/
                            if (!passwordPattern.test(value)) {
                                callback(new Error('密码必须包含大小写字母和数字'))
                            } else {
                                callback()
                            }
                        } else {
                            callback()
                        }
                    }
                },
                trigger: 'blur'
            }
        ]
    }

    if (activeTab.value === 'register') {
        baseRules.confirmPassword = [
            { required: true, message: '请确认密码', trigger: 'blur' },
            {
                validator: (rule, value, callback) => {
                    if (!value) {
                        callback(new Error('请确认密码'))
                    } else if (value !== formData.password) {
                        callback(new Error('两次输入密码不一致'))
                    } else {
                        callback()
                    }
                },
                trigger: 'blur'
            }
        ]
    }

    return baseRules
})

// 方法
const switchTab = (tab) => {
    activeTab.value = tab
    // 清空表单
    Object.keys(formData).forEach(key => {
        formData[key] = ''
    })
    // 清除验证
    formRef.value?.clearValidate()
}

const handleAvatarChange = (file) => {
    // 保存头像文件，用于提交时上传
    avatarFile.value = file.raw
    // 显示预览
    const mockAvatarUrl = URL.createObjectURL(file.raw)
    avatarUrl.value = mockAvatarUrl
    ElMessage.success('头像选择成功')
}

const beforeAvatarUpload = (file) => {
    // 根据API文档：支持JPG、PNG、GIF格式，最大2MB
    const isValidType = ['image/jpeg', 'image/png', 'image/gif'].includes(file.type)
    const isLt2M = file.size / 1024 / 1024 < 2

    if (!isValidType) {
        ElMessage.error('只支持 JPG、PNG、GIF 格式的图片')
        return false
    }
    if (!isLt2M) {
        ElMessage.error('文件大小不能超过2MB')
        return false
    }
    return true
}

const handleSubmit = async () => {
    if (!formRef.value) return

    try {
        // 验证表单
        await formRef.value.validate()

        isLoading.value = true

        if (activeTab.value === 'login') {
            await authStore.login({
                username: formData.username,
                password: formData.password,
                avatar: avatarFile.value // 可选的头像文件
            })
            router.push('/')
        } else {
            await authStore.register({
                username: formData.username,
                password: formData.password,
                avatar: avatarFile.value // 可选的头像文件
            })
            // 注册成功后自动登录，直接跳转到首页
            router.push('/')
        }
    } catch (error) {
        console.error('提交失败:', error)
        ElMessage.error(error.message || '操作失败')
    } finally {
        isLoading.value = false
    }
}

// 组件挂载时初始化
onMounted(() => {
    // 初始化逻辑（如果需要）
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables' as *;

.login-container {
    min-height: 100vh;
    background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: $spacing-md;
}

.login-card {
    background: $white;
    border-radius: 16px;
    box-shadow: $shadow-lg;
    padding: $spacing-xl;
    width: 100%;
    max-width: 400px;
    position: relative;
}

.logo-section {
    text-align: center;
    margin-bottom: $spacing-lg;

    .logo {
        display: inline-flex;
        align-items: center;
        gap: $spacing-sm;

        .logo-text {
            font-size: 28px;
            font-weight: 700;
            color: $primary;
        }

        .logo-ai {
            background: $primary;
            color: $white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 16px;
            font-weight: 600;
        }
    }
}

.avatar-section {
    display: flex;
    justify-content: center;
    margin-bottom: $spacing-lg;

    .avatar-uploader {
        :deep(.el-upload) {
            border: 2px dashed $border-color;
            border-radius: 50%;
            cursor: pointer;
            position: relative;
            overflow: hidden;
            transition: $transition-base;
            width: 80px;
            height: 80px;

            &:hover {
                border-color: $primary;
            }
        }

        .avatar {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            object-fit: cover;
            display: block;
        }

        .avatar-uploader-icon {
            font-size: 28px;
            color: $gray;
            width: 80px;
            height: 80px;
            line-height: 80px;
            text-align: center;
        }
    }
}

.tab-section {
    margin-bottom: $spacing-lg;

    .tabs {
        display: flex;
        border-bottom: 1px solid $border-color;

        .tab-item {
            flex: 1;
            text-align: center;
            padding: $spacing-md 0;
            cursor: pointer;
            font-size: $font-large;
            color: $gray;
            transition: $transition-base;
            position: relative;

            &.active {
                color: $primary;
                font-weight: 600;

                &::after {
                    content: '';
                    position: absolute;
                    bottom: -1px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 40px;
                    height: 3px;
                    background: $primary;
                    border-radius: 2px;
                }
            }

            &:hover {
                color: $primary;
            }
        }
    }
}

.form-section {
    margin-bottom: $spacing-lg;

    .el-form-item {
        margin-bottom: $spacing-lg;

    }

    :deep(.el-input__wrapper) {
        border-radius: 8px;
        box-shadow: none;
        border: 1px solid $border-color;
        transition: $transition-base;

        &:hover {
            border-color: $primary;
        }

        &.is-focus {
            border-color: $primary;
            box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.1);
        }
    }

    :deep(.el-checkbox) {
        .el-checkbox__label {
            color: $gray;
            font-size: $font-base;
        }

        .el-checkbox__input.is-checked .el-checkbox__inner {
            background-color: $primary;
            border-color: $primary;
        }
    }
}

.button-section {
    .submit-button {
        width: 100%;
        height: 48px;
        border-radius: 8px;
        font-size: $font-large;
        font-weight: 600;
        background: $primary;
        border: none;
        transition: $transition-base;

        &:hover {
            background: $primary-dark;
        }

        &:active {
            transform: translateY(1px);
        }
    }
}


// 响应式设计
@media (max-width: 480px) {
    .login-container {
        padding: $spacing-sm;
    }

    .login-card {
        padding: $spacing-lg;
    }

    .logo-section .logo {
        .logo-text {
            font-size: 24px;
        }

        .logo-ai {
            font-size: 14px;
            padding: 3px 6px;
        }
    }
}
</style>
