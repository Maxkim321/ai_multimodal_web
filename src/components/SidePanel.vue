<template>
    <aside class="side-panel" :class="{ collapsed: isCollapsed }">
        <div class="panel-content">
            <div class="header-section">
                <!-- 展开状态：显示新建按钮 -->
                <button v-if="!isCollapsed" class="new-chat-btn" @click="createNewSession">
                    <el-icon>
                        <Plus />
                    </el-icon>
                    <span>{{ moduleConfig.createButtonText }}</span>
                </button>

                <!-- 折叠状态：显示展开图标 -->
                <button v-else class="expand-btn" @click="toggleCollapse" title="展开面板">
                    <el-icon>
                        <Expand />
                    </el-icon>
                </button>

                <!-- 展开状态：显示折叠按钮 -->
                <button v-if="!isCollapsed" class="collapse-btn" @click="toggleCollapse" title="收起面板">
                    <el-icon>
                        <Fold />
                    </el-icon>
                </button>
            </div>

            <div class="chat-list">
                <div v-for="session in sessionList" :key="session.id" class="chat-item"
                    :class="{ active: sessionStore.currentModuleSelectedId === session.id }"
                    @click="selectChat(session.id)" @mouseenter="showActions(session.id)"
                    @mouseleave="hideActions(session.id)">
                    <div class="chat-info">
                        <el-icon class="chat-icon">
                            <component :is="moduleConfig.icon" />
                        </el-icon>

                        <!-- 编辑模式：显示输入框 -->
                        <div v-if="editingChatId === session.id" class="edit-mode">
                            <el-input v-model="editingTitle" size="small" @keyup.enter="saveEdit" @blur="saveEdit"
                                ref="editInput" class="edit-input" />
                        </div>

                        <!-- 正常模式：显示标题和时间 -->
                        <div v-else class="normal-mode">
                            <span class="chat-title">{{ session.title }}</span>
                            <span v-if="hoveredChatId !== session.id" class="chat-time">{{ session.time }}</span>
                        </div>
                    </div>

                    <div v-if="hoveredChatId === session.id && editingChatId !== session.id" class="chat-actions">
                        <el-icon @click.stop="editChat(session)" class="action-icon">
                            <Edit />
                        </el-icon>
                        <el-icon @click.stop="downloadChat(session)" v-if="currentModuleType === 'CHAT'"
                            class="action-icon">
                            <Download />
                        </el-icon>
                        <el-icon @click.stop="deleteChat(session)" class="action-icon">
                            <Delete />
                        </el-icon>
                    </div>

                    <!-- 编辑模式下的操作按钮 -->
                    <div v-if="editingChatId === session.id" class="edit-actions">
                        <el-icon @click="saveEdit" class="action-icon save-icon">
                            <Check />
                        </el-icon>
                        <el-icon @click="cancelEdit" class="action-icon cancel-icon">
                            <Close />
                        </el-icon>
                    </div>
                </div>
            </div>
        </div>
    </aside>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { downloadText } from '@/utils/fileUtil'
import { useSessionStore } from '@/stores/session.js'
import { formatDate } from '@/utils/dateUtil.js'
import { useRoute } from 'vue-router'
import { ChatDotRound, Document, Picture } from '@element-plus/icons-vue'

const props = defineProps({
    currentChatId: {
        type: String,
        default: ''
    }
})

const emit = defineEmits(['select-chat', 'create-chat', 'edit-chat', 'delete-chat'])

const sessionStore = useSessionStore()
const route = useRoute()

const isCollapsed = ref(false)
const hoveredChatId = ref('')
const editingChatId = ref('')
const editingTitle = ref('')
const editInput = ref(null)

// 模块配置映射
const moduleConfigs = {
    CHAT: {
        createButtonText: '新建对话',
        icon: ChatDotRound,
        defaultName: '新对话'
    },
    NOTE: {
        createButtonText: '新建笔记',
        icon: Document,
        defaultName: '新笔记'
    },
    IMAGE: {
        createButtonText: '新建绘画',
        icon: Picture,
        defaultName: '新绘画'
    }
}

// 根据路由获取当前模块类型
const currentModuleType = computed(() => {
    const routeMap = {
        '/chat': 'CHAT',
        '/notebook': 'NOTE',
        '/aiStudio': 'IMAGE'
    }
    return routeMap[route.path] || 'CHAT'
})

// 当前模块配置
const moduleConfig = computed(() => {
    return moduleConfigs[currentModuleType.value] || moduleConfigs.CHAT
})

// 计算属性：从 store 获取会话列表
const sessionList = computed(() => {
    return sessionStore.sessionList.map(session => ({
        id: session.session_id,
        title: session.name,
        time: formatDate(session.created_at, 'MM-DD HH:mm'),
        type: session.type,
        messageCount: session.message_count || 0,
        noteCount: session.note_count || 0,
        createdAt: session.created_at,
        updatedAt: session.updated_at
    }))
})

// 监听路由变化，切换模块
watch(() => route.path, async (newPath) => {
    const moduleType = currentModuleType.value
    // 如果模块不同或者还没有初始化，则切换模块
    if (moduleType !== sessionStore.currentModule || !sessionStore.isInitialized) {
        await sessionStore.switchModule(moduleType)
    }
}, { immediate: true })

// 监听当前会话ID变化
watch(() => props.currentChatId, (newId) => {
    if (newId && newId !== sessionStore.currentSessionId) {
        sessionStore.selectSession(newId)
    }
})

// 监听模块切换，同步选中状态
watch(() => sessionStore.currentModuleSelectedId, (newId) => {
    if (newId && newId !== props.currentChatId) {
        emit('select-chat', newId)
    }
})

const createNewSession = async () => {
    try {
        const moduleType = currentModuleType.value
        const config = moduleConfig.value

        // 创建会话但不自动选中，避免触发获取详情接口
        const newSession = await sessionStore.createSession({
            name: config.defaultName,
            type: moduleType
        }, false) // 不自动选中

        if (newSession) {
            // 先发送创建事件，让NotebookView处理笔记创建
            emit('create-chat', {
                id: newSession.session_id,
                title: newSession.name,
                time: formatDate(newSession.created_at, 'MM-DD HH:mm'),
                type: newSession.type
            })

            // 笔记创建完成后再选中会话
            setTimeout(() => {
                sessionStore.selectSession(newSession.session_id)
            }, 100)
        }
    } catch (error) {
        console.error('创建新会话失败:', error)
    }
}

const selectChat = (chatId) => {
    sessionStore.selectSession(chatId)
    emit('select-chat', chatId)
}

const showActions = (chatId) => {
    if (editingChatId.value !== chatId) {
        hoveredChatId.value = chatId
    }
}

const hideActions = () => {
    hoveredChatId.value = ''
}

const editChat = async (session) => {
    editingChatId.value = session.id
    editingTitle.value = session.title

    // 等待DOM更新后聚焦输入框
    await nextTick()
    if (editInput.value) {
        // Element Plus 输入框的 ref 访问方式
        const inputRef = editInput.value
        if (inputRef.focus) {
            inputRef.focus()
        }
        if (inputRef.select) {
            inputRef.select()
        }
    }
}

const saveEdit = async () => {
    if (editingTitle.value.trim()) {
        try {
            const updatedSession = await sessionStore.updateSessionName(editingChatId.value, editingTitle.value.trim())
            if (updatedSession) {
                emit('edit-chat', {
                    id: updatedSession.session_id,
                    title: updatedSession.name,
                    oldTitle: sessionList.value.find(item => item.id === editingChatId.value)?.title
                })
            }
        } catch (error) {
            console.error('保存编辑失败:', error)
        }
    }
    cancelEdit()
}

const cancelEdit = () => {
    editingChatId.value = ''
    editingTitle.value = ''
}

const downloadChat = async (session) => {
    try {
        // 获取会话详情（包含聊天记录）
        const sessionDetail = await sessionStore.loadSessionDetail(session.id)

        if (!sessionDetail) {
            ElMessage.error('获取会话记录失败')
            return
        }

        // 构建会话记录内容
        let content = `会话标题: ${session.title}\n时间: ${session.time}\n\n会话内容:\n`

        if (sessionDetail.chat_records && sessionDetail.chat_records.length > 0) {
            sessionDetail.chat_records.forEach((record, index) => {
                content += `${index + 1}. 用户: ${record.request_text}\n\n`
                content += `   AI助手: ${record.response_text}\n\n`
            })
        } else {
            content += '暂无会话内容\n'
        }

        // 生成文件名
        const filename = `${session.title}_${session.time.replace(':', '-')}.txt`

        // 使用工具函数下载
        downloadText(content, filename)
        ElMessage.success('会话记录下载成功')
    } catch (error) {
        console.error('下载失败:', error)
        ElMessage.error('下载失败，请重试')
    }
}

const deleteChat = async (session) => {
    try {
        // 根据模块类型获取对应的提示词
        const moduleType = currentModuleType.value
        const moduleNames = {
            CHAT: '对话',
            NOTE: '笔记',
            IMAGE: '绘画'
        }
        const moduleName = moduleNames[moduleType] || '会话'

        await ElMessageBox.confirm(
            `确定要删除${moduleName}"${session.title}"吗？`,
            `确认删除${moduleName}`,
            {
                confirmButtonText: '确定',
                cancelButtonText: '取消',
                type: 'warning',
            }
        )

        const success = await sessionStore.deleteSession(session.id, false)
        if (success) {
            emit('delete-chat', session)
        }
    } catch {
        // 用户取消删除
    }
}

const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value
}
</script>

<style lang="scss" scoped>
.side-panel {
    width: 300px;
    height: calc(100vh - 70px);
    background: #FFFFFF;
    border-right: 1px solid #E5E7EB;
    display: flex;
    flex-direction: column;
    transition: width 0.3s ease;

    &.collapsed {
        width: 60px;

        .panel-content {
            .header-section {
                justify-content: center;
                margin-bottom: 0;
            }

            .new-chat-btn {
                display: none;
            }

            .expand-btn {
                height: 52px;
                width: 52px;
                border-radius: 14px;
                margin-left: auto; // 靠右

                .el-icon {
                    font-size: 20px;
                }
            }

            .collapse-btn {
                display: none;
            }

            .chat-list {
                .chat-item {
                    .chat-info {

                        .chat-title,
                        .chat-time {
                            display: none;
                        }
                    }

                    .chat-actions,
                    .edit-actions {
                        display: none;
                    }
                }
            }
        }
    }

    .panel-content {
        flex: 1;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 16px;

        .header-section {
            display: flex;
            align-items: center;
            margin-bottom: 8px;
            justify-content: center; // 新建对话按钮居中
            position: relative;
        }

        .new-chat-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 16px;
            height: 40px;
            min-width: 160px;
            padding: 0 36px;
            border: 2px dashed #FF7F50;
            background: linear-gradient(135deg, #FFF2ED 0%, #FFFFFF 100%);
            border-radius: 16px;
            color: #FF7F50;
            font-size: 18px;
            font-weight: 500;
            cursor: pointer;
            transition: all 0.3s ease;
            box-shadow: 0 2px 8px rgba(255, 127, 80, 0.1);
            margin: 0 auto; // 居中

            &:hover {
                background: linear-gradient(135deg, #FFE4D6 0%, #FFF2ED 100%);
                border-color: #FF6B35;
                color: #FF6B35;
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(255, 127, 80, 0.2);
            }

            &:active {
                transform: translateY(0);
                box-shadow: 0 2px 8px rgba(255, 127, 80, 0.1);
            }

            .el-icon {
                font-size: 18px;
                font-weight: bold;
            }

            span {
                font-weight: 500;
                letter-spacing: 0.5px;
            }
        }

        .expand-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 52px;
            width: 52px;
            border: 2px dashed #FF7F50;
            background: linear-gradient(135deg, #FFF2ED 0%, #FFFFFF 100%);
            border-radius: 14px;
            color: #FF7F50;
            cursor: pointer;
            transition: all 0.3s ease;
            box-shadow: 0 2px 8px rgba(255, 127, 80, 0.1);
            margin-left: auto; // 靠右

            &:hover {
                background: linear-gradient(135deg, #FFE4D6 0%, #FFF2ED 100%);
                border-color: #FF6B35;
                color: #FF6B35;
                transform: scale(1.05);
                box-shadow: 0 4px 12px rgba(255, 127, 80, 0.2);
            }

            &:active {
                transform: scale(0.95);
                box-shadow: 0 2px 8px rgba(255, 127, 80, 0.1);
            }

            .el-icon {
                font-size: 20px;
                font-weight: bold;
            }
        }

        .collapse-btn {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 44px;
            width: 44px;
            background: #FFFFFF;
            cursor: pointer;
            transition: all 0.3s ease;
            margin-left: 24px; // 靠右一点

            .el-icon {
                font-size: 24px;
                color: #6B7280;
                transition: all 0.3s ease;
            }

            &:hover {
                background: #F9FAFB;
                border-color: #D1D5DB;

                .el-icon {
                    color: #374151;
                }
            }

            &:active {
                background: #F3F4F6;
            }
        }

        .chat-list {
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 8px;

            .chat-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 12px;
                border-radius: 10px;
                cursor: pointer;
                transition: all 0.3s ease;
                position: relative;

                &:hover {
                    background: #F9FAFB;
                }

                &.active {
                    background: #FFF2ED;
                }

                .chat-info {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    flex: 1;

                    .chat-icon {
                        font-size: 16px;
                        color: #000000;
                    }

                    .edit-mode {
                        flex: 1;

                        .edit-input {
                            .el-input__wrapper {
                                padding: 4px 8px;
                                border-radius: 6px;
                            }
                        }
                    }

                    .normal-mode {
                        display: flex;
                        align-items: center;
                        gap: 8px;
                        flex: 1;

                        .chat-title {
                            font-size: 16px;
                            color: #000000;
                            line-height: 24px;
                            flex: 1;
                            overflow: hidden;
                            text-overflow: ellipsis;
                            white-space: nowrap;
                            max-width: 160px;
                        }

                        .chat-time {
                            font-size: 14px;
                            color: #9CA3AF;
                            line-height: 20px;
                        }
                    }
                }

                .chat-actions,
                .edit-actions {
                    display: flex;
                    gap: 4px;

                    .action-icon {
                        font-size: 20px;
                        grid: 10px;
                        color: #A6A6A6;
                        cursor: pointer;
                        padding: 2px;
                        border-radius: 4px;
                        transition: all 0.3s ease;

                        &:hover {
                            background: #E5E7EB;
                            color: #374151;
                        }

                        &.save-icon {
                            color: #67C23A;

                            &:hover {
                                background: #F0F9FF;
                                color: #67C23A;
                            }
                        }

                        &.cancel-icon {
                            color: #F56C6C;

                            &:hover {
                                background: #FEF0F0;
                                color: #F56C6C;
                            }
                        }
                    }
                }
            }
        }
    }
}
</style>
