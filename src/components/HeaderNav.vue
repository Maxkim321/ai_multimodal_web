<template>
    <nav class="header-nav" v-if="authStore.isLoggedIn">
        <div class="nav-left">
            <div class="logo">
                <img src="@/assets/logo.png" alt="AI智汇" class="logo-img" />
                <span class="logo-text">智能汇AI</span>
            </div>

            <div class="nav-menu">
                <router-link to="/chat" class="nav-item" :class="{ active: $route.path === '/chat' }">
                    <el-icon>
                        <ChatDotRound />
                    </el-icon>
                    <span>聊天室</span>
                </router-link>

                <router-link to="/notebook" class="nav-item" :class="{ active: $route.path === '/notebook' }">
                    <el-icon>
                        <Document />
                    </el-icon>
                    <span>笔记本</span>
                </router-link>

                <router-link to="/aiStudio" class="nav-item" :class="{ active: $route.path === '/aiStudio' }">
                    <el-icon>
                        <Picture />
                    </el-icon>
                    <span>AI 画室</span>
                </router-link>
            </div>
        </div>

        <div class="nav-right">
            <el-dropdown @command="handleCommand" trigger="click">
                <div class="user-info">
                    <img :src="userAvatar" alt="用户头像" class="user-avatar" @error="handleImageError" />
                    <span class="user-name">{{ authStore.user?.username || '用户' }}</span>
                    <el-icon>
                        <ArrowDown />
                    </el-icon>
                </div>
                <template #dropdown>
                    <el-dropdown-menu>
                        <!-- <el-dropdown-item command="profile">个人资料</el-dropdown-item> -->
                        <!-- <el-dropdown-item command="settings">设置</el-dropdown-item> -->
                        <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
                    </el-dropdown-menu>
                </template>
            </el-dropdown>
        </div>
    </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import userAvatarImg from '@/assets/user-avatar.png'

const router = useRouter()
const authStore = useAuthStore()

// 获取用户头像 - 使用computed确保响应式更新
const userAvatar = computed(() => {
    const avatar = authStore.user?.avatar
    if (avatar) {
        // 开发环境使用代理，直接使用相对路径
        // 生产环境需要完整URL
        const fullUrl = import.meta.env.DEV
            ? avatar  // 开发环境使用代理
            : `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}${avatar}` // 生产环境使用完整URL
        return fullUrl
    }
    // 使用默认头像
    return userAvatarImg
})

// 处理图片加载错误
const handleImageError = (event) => {
    console.warn('头像加载失败，使用默认头像')
    event.target.src = userAvatarImg
}

const handleCommand = (command) => {
    switch (command) {
        case 'logout':
            // logout函数内部已经处理了跳转到登录页面
            authStore.logout()
            break
        case 'profile':
            break
        case 'settings':
            break
    }
}
</script>

<style lang="scss" scoped>
.header-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 70px;
    padding: 0 24px;
    background: #FFFFFF;
    box-shadow: 0px 1px 2px 0px rgba(0, 0, 0, 0.05);
    border-bottom: 1px solid #E5E7EB;

    .nav-left {
        display: flex;
        align-items: center;
        gap: 148px;

        .logo {
            display: flex;
            align-items: center;
            gap: 12px;

            .logo-img {
                width: 40px;
                height: 40px;
                border-radius: 50%;
            }

            .logo-text {
                font-size: 20px;
                font-weight: bold;
                color: #1F2937;
                line-height: 28px;
            }
        }

        .nav-menu {
            display: flex;
            gap: 24px;

            .nav-item {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 8px 16px;
                border-radius: 10px;
                text-decoration: none;
                color: #000000;
                font-size: 16px;
                line-height: 24px;
                transition: all 0.3s ease;

                &:hover {
                    background: #FFF2ED;
                    color: #FF7F50;
                }

                &.active {
                    background: #FFF2ED;
                    color: #FF7F50;
                }

                .el-icon {
                    font-size: 16px;
                }
            }
        }
    }


    .nav-right {
        .user-info {
            display: flex;
            align-items: center;
            gap: 12px;
            cursor: pointer;
            padding: 4px 8px;
            border-radius: 8px;
            transition: background-color 0.3s ease;

            &:hover {
                background: #F9FAFB;
            }

            .user-avatar {
                width: 32px;
                height: 32px;
                border-radius: 50%;
            }

            .user-name {
                font-size: 16px;
                color: #374151;
                line-height: 24px;
            }

            .el-icon {
                font-size: 12px;
                color: #6B7280;
            }
        }
    }
}
</style>
