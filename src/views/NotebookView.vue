<template>
    <div class="notebook-view">
        <div class="main-content">
            <SidePanel :current-chat-id="currentNoteId" @select-chat="selectNote" @create-chat="createNote"
                @delete-chat="deleteNote" />

            <main class="notebook-main">
                <div class="notebook-container">
                    <div v-if="!currentNoteId" class="placeholder-content">
                        <el-icon class="placeholder-icon">
                            <Document />
                        </el-icon>
                        <p class="placeholder-title">点击左侧"新建笔记"按钮创建笔记</p>
                        <!-- <p class="placeholder-desc">点击左侧"新建笔记"按钮创建第一个笔记</p> -->
                    </div>
                    <div v-else class="editor-container">
                        <NoteEditor ref="noteEditorRef" @content-change="handleContentChange"
                            @title-change="handleTitleChange" />
                    </div>
                </div>
            </main>
        </div>
    </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SidePanel from '@/components/SidePanel.vue'
import NoteEditor from '@/components/NoteEditor.vue'
import { useSessionStore } from '@/stores/session.js'
import { noteApi } from '@/api/notes.js'
import { storageUtil } from '@/utils/storageUtil.js'

const sessionStore = useSessionStore()
const noteEditorRef = ref(null)

// 当前选中的笔记ID
const currentNoteId = ref('')

// 自动保存相关状态
const autoSaveTimer = ref(null)
const isAutoSaving = ref(false)
const hasUnsavedChanges = ref(false)

// 初始化标志，用于区分是初始化还是用户操作
const isInitialized = ref(false)

// 防抖定时器，避免路由快速切换时频繁调用接口
const loadDetailTimer = ref(null)

/**
 * 加载笔记详情
 * @param {string} sessionId - 会话ID
 */
const loadNoteDetail = async (sessionId) => {
    try {
        const response = await noteApi.getNote(sessionId)

        if (response.status === 0 && response.data) {
            const noteData = response.data

            // 设置编辑器内容
            if (noteEditorRef.value) {
                // 先设置内容，因为需要通过 handleCreated 自动设置
                noteEditorRef.value.setTitle(noteData.title || '')
                noteEditorRef.value.setHtml(noteData.content || '')

                // 然后调用 setNoteId 触发编辑器重新创建（会自动使用上面设置的内容）
                noteEditorRef.value.setNoteId(sessionId)
            }

            currentNoteId.value = sessionId
            hasUnsavedChanges.value = false
        } else {
            // 笔记不存在，清空编辑器
            if (noteEditorRef.value) {
                noteEditorRef.value.clear()
            }
            currentNoteId.value = sessionId
            hasUnsavedChanges.value = false
        }
    } catch (error) {
        console.error('加载笔记详情失败:', error)
        // 静默处理错误，清空编辑器
        if (noteEditorRef.value) {
            noteEditorRef.value.clear()
        }
        currentNoteId.value = sessionId
        hasUnsavedChanges.value = false
    }
}

/**
 * 监听当前选中的会话变化
 * 包括初始化时和模块切换时
 */
watch(() => sessionStore.currentModuleSelectedId, async (newSessionId, oldSessionId) => {
    // 只有当新值和旧值不同，且新值不为空时才处理
    if (newSessionId && newSessionId !== oldSessionId && newSessionId !== currentNoteId.value) {
        // 验证会话是否存在于当前模块的会话列表中
        const sessionExists = sessionStore.sessionList.some(s => s.session_id === newSessionId)
        const sessionListCount = sessionStore.sessionList.length

        // 如果会话不存在且会话列表不为空，说明这是一个无效的ID，直接返回
        if (!sessionExists && sessionListCount > 0) {
            // 清空编辑器
            currentNoteId.value = ''
            if (noteEditorRef.value) {
                noteEditorRef.value.clear()
            }
            return
        }

        // 清除之前的防抖定时器
        if (loadDetailTimer.value) {
            clearTimeout(loadDetailTimer.value)
        }

        // 使用防抖机制，避免快速切换时频繁调用接口
        loadDetailTimer.value = setTimeout(async () => {
            // 验证会话ID是否属于当前模块（NOTE）
            if (!sessionStore.isValidSessionForModule(newSessionId, 'NOTE')) {
                // 静默处理，不调用接口
                currentNoteId.value = ''
                if (noteEditorRef.value) {
                    noteEditorRef.value.clear()
                }
                return
            }

            // 如果有未保存的更改，先强制保存
            if (hasUnsavedChanges.value && currentNoteId.value) {
                try {
                    await autoSaveNote()
                } catch (error) {
                    console.error('强制保存失败:', error)
                }
            }

            // 更新当前笔记ID
            currentNoteId.value = newSessionId

            // 加载新笔记详情（loadNoteDetail 内部会处理编辑器的设置）
            await loadNoteDetail(newSessionId)

            // 标记为已初始化
            isInitialized.value = true
        }, 100) // 100ms 防抖延迟
    } else if (!newSessionId) {
        // 如果没有选中会话，清空编辑器
        currentNoteId.value = ''
        if (noteEditorRef.value) {
            noteEditorRef.value.clear()
        }
    }
}, { immediate: true })

/**
 * 选择笔记（用户主动点击选择）
 * @param {string} noteId - 笔记ID
 */
const selectNote = (noteId) => {
    // 直接更新 sessionStore 中的选中状态，watch 监听器会自动处理
    sessionStore.selectSession(noteId)
}

/**
 * 创建新笔记
 * @param {Object} noteData - 笔记数据
 */
const createNote = async (noteData) => {
    try {
        // 如果有未保存的更改，先保存当前笔记
        if (hasUnsavedChanges.value && currentNoteId.value) {
            try {
                await autoSaveNote()
            } catch (error) {
                console.error('保存当前笔记失败:', error)
            }
        }

        // 调用后端创建笔记接口
        const response = await noteApi.createNote({
            session_id: noteData.id,
            title: noteData.title || '笔记主题',
            content: ''
        })

        if (response.status === 0) {
            // 先重置状态，防止自动保存被触发
            hasUnsavedChanges.value = false
            isInitialized.value = false

            // 更新当前笔记ID
            currentNoteId.value = noteData.id

            // 清空编辑器内容，确保新建笔记时是空白状态
            if (noteEditorRef.value) {
                noteEditorRef.value.clear()
            }

            // 最后设置初始化标志，允许自动保存
            isInitialized.value = true

            ElMessage.success('笔记创建成功')
        } else {
            ElMessage.error(response.message || '创建笔记失败')
        }
    } catch (error) {
        console.error('创建笔记失败:', error)
        ElMessage.error('创建笔记失败，请稍后重试')
    }
}

/**
 * 删除笔记（处理UI更新）
 * @param {Object} note - 笔记对象
 */
const deleteNote = (note) => {
    // 如果删除的是当前笔记，清空编辑器
    if (currentNoteId.value === note.id) {
        currentNoteId.value = ''
        if (noteEditorRef.value) {
            noteEditorRef.value.clear()
        }
    }
}

/**
 * 处理内容变化
 */
const handleContentChange = () => {
    hasUnsavedChanges.value = true
    // 只有在笔记已创建且不是新建状态时才自动保存
    if (currentNoteId.value && isInitialized.value) {
        scheduleAutoSave()
    }
}

/**
 * 处理标题变化
 */
const handleTitleChange = () => {
    hasUnsavedChanges.value = true
    // 只有在笔记已创建且不是新建状态时才自动保存
    if (currentNoteId.value && isInitialized.value) {
        scheduleAutoSave()
    }
}

/**
 * 安排自动保存（防抖处理）
 */
const scheduleAutoSave = () => {
    // 清除之前的定时器
    if (autoSaveTimer.value) {
        clearTimeout(autoSaveTimer.value)
    }

    // 只有在笔记已创建且已初始化时才安排自动保存
    if (currentNoteId.value && isInitialized.value) {
        // 设置新的定时器，2秒后自动保存
        autoSaveTimer.value = setTimeout(() => {
            if (hasUnsavedChanges.value && currentNoteId.value && isInitialized.value) {
                autoSaveNote()
            }
        }, 2000)
    }
}

/**
 * 自动保存笔记
 */
const autoSaveNote = async () => {
    // 更严格的检查：确保笔记已创建且已初始化
    if (!currentNoteId.value || isAutoSaving.value || !isInitialized.value) {
        return
    }

    try {
        isAutoSaving.value = true
        const title = noteEditorRef.value?.getTitle() || '笔记主题'
        const content = noteEditorRef.value?.getHtml() || ''

        const response = await noteApi.updateNote(currentNoteId.value, { title, content })

        if (response.status === 0) {
            hasUnsavedChanges.value = false
        } else {
            throw new Error(response.message || '保存失败')
        }
    } catch (error) {
        console.error('自动保存失败:', error)
        // 如果是笔记不存在的错误，不抛出异常，避免影响用户体验
        if (error.message && error.message.includes('笔记不存在')) {
            hasUnsavedChanges.value = false
        } else {
            throw error
        }
    } finally {
        isAutoSaving.value = false
    }
}

/**
 * 组件销毁前清理
 */
onBeforeUnmount(() => {
    // 清除自动保存定时器
    if (autoSaveTimer.value) {
        clearTimeout(autoSaveTimer.value)
    }

    // 清除防抖定时器
    if (loadDetailTimer.value) {
        clearTimeout(loadDetailTimer.value)
    }

    // 如果有未保存的更改，进行最后一次保存
    if (hasUnsavedChanges.value && currentNoteId.value) {
        autoSaveNote()
    }
})
</script>

<style lang="scss" scoped>
.notebook-view {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: #F9FAFB;

    .main-content {
        flex: 1;
        display: flex;
        overflow: hidden;

        .notebook-main {
            flex: 1;
            display: flex;
            flex-direction: column;
            background: #F9FAFB;

            .notebook-container {
                flex: 1;
                padding: 20px 16px 100px;
                display: flex;
                align-items: center;
                justify-content: center;

                .editor-container {
                    width: 100%;
                    max-width: 1200px;
                    height: calc(100vh - 120px);
                    display: flex;
                    flex-direction: column;
                }

                .placeholder-content {
                    text-align: center;
                    max-width: 500px;

                    .placeholder-icon {
                        font-size: 80px;
                        color: #E5E7EB;
                        margin-bottom: 24px;
                    }

                    .placeholder-title {
                        font-size: 24px;
                        // font-weight: bold;
                        color: #ccc;
                        margin-bottom: 16px;
                    }

                    .placeholder-desc {
                        font-size: 16px;
                        color: #6B7280;
                        line-height: 24px;
                        margin-bottom: 40px;
                    }
                }
            }
        }
    }
}
</style>
