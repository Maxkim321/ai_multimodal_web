<template>
    <div class="note-editor">
        <!-- 工具栏区域 -->
        <div class="editor-toolbar">
            <Toolbar :key="editorKey" :editor="editorRef" :defaultConfig="toolbarConfig" :mode="mode" />
        </div>

        <!-- 标题输入区域 -->
        <div class="title-section">
            <input v-model="noteTitle" type="text" placeholder="请输入标题..." class="title-input" />
        </div>

        <!-- 编辑器区域 -->
        <div class="editor-content">
            <Editor :key="editorKey" :defaultConfig="editorConfig" :mode="mode" :value="valueHtml"
                @onCreated="handleCreated" @onChange="handleChange" />
        </div>

        <!-- AI写作弹窗 -->
        <AIWritingPopup ref="aiPopupRef" :visible="aiPopupVisible" :position="aiPopupPosition" :editor="editorRef"
            :selected-text="selectedText" :before-cursor-text="beforeCursorText" @close="handleAIPopupClose"
            @insert-text="handleAIInsertText" @ai-action="handleAIAction" />


        <!-- 语音识别状态指示器 -->
        <div v-if="isSpeechRecording" class="speech-recording-indicator">
            <div class="recording-animation">
                <div class="pulse-ring"></div>
                <div class="pulse-ring-2"></div>
                <div class="pulse-ring-3"></div>
                <div class="microphone-icon">🎤</div>
            </div>
            <div class="recording-text">正在录音中...</div>
            <div class="recording-controls">
                <button @click="stopSpeechRecognition" class="stop-btn">
                    <span class="stop-icon">⏹️</span>
                    <span class="stop-text">停止录音</span>
                </button>
                <div class="esc-hint">按 ESC 键停止</div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, shallowRef, onBeforeUnmount, onMounted, watch, nextTick } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import { AIToolManager } from '@/utils/definedMenu.js'
import AIWritingPopup from './AIWritingPopup.vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth.js'
import { SimpleSpeech } from '@/utils/simpleSpeech.js'
import { SpeechConfigChecker } from '@/utils/speechConfigChecker.js'

// 定义emit事件
const emit = defineEmits(['content-change', 'title-change'])

// 编辑器实例，必须用 shallowRef
const editorRef = shallowRef(null)

// AI弹窗引用
const aiPopupRef = ref(null)

// 编辑器 key，用于强制重新渲染
const editorKey = ref(0)

// 内容 HTML
const valueHtml = ref('')

// 笔记标题
const noteTitle = ref('')

// AI 工具管理器
const aiToolManager = new AIToolManager()

// 语音识别相关状态
const speechRecognition = ref(null) // 语音识别实例
const isSpeechRecording = ref(false) // 是否正在录音
const speechStatus = ref('disconnected') // 连接状态：disconnected, connected, ready, recording


// AI弹窗相关状态
const aiPopupVisible = ref(false)
const aiPopupPosition = ref({ x: 200, y: 200 })
const selectedText = ref('')
const beforeCursorText = ref('') // 光标前的文本
const lastCaretPosition = ref(null) // 缓存上一次光标像素坐标
const selectedRange = ref(null) // 缓存选中范围，用于恢复选中状态
const boldWrapper = ref(null) // 加粗包装元素引用


// 模式
const mode = 'default'

// 工具栏配置
const toolbarConfig = {
    // 排除 group-video 默认菜单
    excludeKeys: ['group-video'],
    // 包含 AI 工具菜单和语音朗读菜单
    insertKeys: {
        index: 0, // 插入到最前面
        keys: ['myselectAiBar', 'voiceReadingMenu']
    }
}

// 编辑器配置
const editorConfig = {
    placeholder: '按 Ctrl + Alt 键唤出 AI 工具',
    // 排除 group-video 默认菜单
    excludeKeys: ['group-video'],
    // 添加更稳健的配置
    readOnly: false,
    // 启用自动聚焦，让光标在初始化后进入编辑区
    autoFocus: true,
    // 禁用一些可能导致状态冲突的功能
    MENU_CONF: {
        // 禁用可能导致状态冲突的菜单
        'uploadImage': {
            server: '/api/upload-image'
        }
    }
}


// 编辑器初始化标志
let editorInitialized = false
// 防止循环更新的标志
let isUpdatingFromCode = false

// 编辑器创建完成
const handleCreated = (editor) => {
    editorRef.value = editor // 记录 editor 实例，重要！

    // 初始化 AI 工具（只在第一次初始化）
    if (!editorInitialized) {
        aiToolManager.init(editor)
        editorInitialized = true
    }

    // 如果当前有内容，设置到编辑器
    if (valueHtml.value) {
        try {
            // 使用 nextTick 确保编辑器完全就绪
            nextTick(() => {
                if (editorRef.value && editorRef.value.setHtml && !editorRef.value.isDestroyed) {
                    isUpdatingFromCode = true
                    try {
                        editorRef.value.setHtml(valueHtml.value || '<p><br></p>')
                    } catch (setError) {
                        console.error('设置内容失败:', setError)
                    } finally {
                        isUpdatingFromCode = false
                    }
                }
            })
        } catch (error) {
            console.error('设置初始内容失败:', error)
        }
    }

    // 初始化完成后，主动聚焦到编辑区，确保光标可见
    try {
        setTimeout(() => {
            if (editorRef.value && !editorRef.value.isDestroyed) {
                editorRef.value.focus()
            }
        }, 50)
    } catch { }
}

// 编辑器内容变化处理 - 使用正确的同步方式
const handleChange = (editor) => {
    // 如果是从代码更新的，不触发内容变化事件
    if (isUpdatingFromCode) return

    // 使用 editor.getHtml() 获取编辑器生成的HTML格式
    const html = editor.getHtml()
    valueHtml.value = html
    emit('content-change')
}

// 监听标题变化
watch(noteTitle, () => {
    emit('title-change')
})

// 笔记ID，用于追踪笔记切换
let currentNoteId = ref('')

// 暴露方法用于父组件设置笔记ID
const setNoteId = (id) => {
    if (id !== currentNoteId.value) {
        currentNoteId.value = id
        editorKey.value++
    }
}

// 监听 AI 菜单点击事件，直接调用AI处理
const handleAskAiClick = async (e) => {
    const detail = e?.detail || {}
    const action = detail.value || '' // continue/summary | polish | translate

    const editor = editorRef.value
    if (!editor) return

    // 获取编辑器所有内容
    const allContent = editor.getText() || ''
    if (!allContent.trim()) {
        ElMessage.warning('编辑器中没有内容')
        return
    }

    // 显示AI弹窗
    showAIPopup()

    // 调用子组件处理（直接传入全文内容）
    if (aiPopupRef.value) {
        aiPopupRef.value.handleSubmit(action, allContent)
    }
}

// 语音识别菜单点击事件处理
const handleVoiceReadingClick = async (e) => {
    const detail = e?.detail || {}
    const action = detail.action || 'start'

    if (action === 'start') {
        if (isSpeechRecording.value) {
            stopSpeechRecognition() // 停止录音
        } else {
            await startSpeechRecognitionDirect() // 开始语音识别
        }
    }
}


// 初始化语音识别实例
const initSpeechRecognition = () => {
    if (speechRecognition.value) return

    speechRecognition.value = new SimpleSpeech({
        sampleRate: 16000,
        model: 'bigmodel',

        onReady: () => {
            speechStatus.value = 'ready'
        },

        onPartial: (result) => {
            insertSpeechText(result.text) // 实时插入识别结果
        },

        onFinal: (result) => {
            insertSpeechText(result.text) // 插入最终结果
        },

        onError: (error) => {
            console.error('语音识别错误:', error)
            handleSpeechError(error) // 处理错误
            speechStatus.value = 'disconnected'
            isSpeechRecording.value = false
        },

        onStatusChange: (status) => {
            speechStatus.value = status
        }
    })
}

// 开始语音识别
const startSpeechRecognitionDirect = async () => {
    try {
        if (!speechRecognition.value) {
            initSpeechRecognition()
        }

        await speechRecognition.value.connect() // 连接服务

        // 等待服务就绪（最多3秒）
        let retryCount = 0
        const maxRetries = 30
        while (retryCount < maxRetries && speechStatus.value !== 'ready') {
            await new Promise(resolve => setTimeout(resolve, 100))
            retryCount++
        }

        if (speechStatus.value !== 'ready') {
            throw new Error('语音识别服务连接超时，请稍后重试')
        }

        await speechRecognition.value.startRecording() // 开始录音
        isSpeechRecording.value = true
        speechStatus.value = 'recording'

        ElMessage.success({
            message: '🎤 开始语音识别',
            duration: 2000,
            showClose: false
        })
    } catch (error) {
        console.error('启动语音识别失败:', error)
        handleSpeechError(error)
        if (error.message.includes('连接失败') || error.message.includes('配置错误') || error.message.includes('连接超时')) {
            await runConfigCheck()
        }
    }
}


// 处理语音识别错误
const handleSpeechError = (error) => {
    if (error.includes('缺少语音识别服务配置')) {
        ElMessage.error({
            message: '语音识别服务配置错误',
            description: '后端缺少语音识别服务配置，请设置 ARK_APP_ID 和 ARK_ACCESS_TOKEN 环境变量',
            duration: 0,
            showClose: true
        })
    } else if (error.includes('无法连接到火山引擎')) {
        ElMessage.error({
            message: '语音识别服务连接失败',
            description: '无法连接到火山引擎语音识别服务，请检查网络连接和配置',
            duration: 0,
            showClose: true
        })
    } else {
        ElMessage.error('语音识别错误: ' + error)
    }
}

// 运行配置检查
const runConfigCheck = async () => {
    try {
        const checker = new SpeechConfigChecker()
        const results = await checker.runFullCheck()
        const report = checker.generateDiagnosticReport(results)

        if (!results.overall) {
            ElMessage.error({
                message: '语音识别配置检查失败',
                duration: 0,
                showClose: true,
                dangerouslyUseHTMLString: true,
                customClass: 'config-error-message'
            })
        }
    } catch (error) {
        console.error('配置检查失败:', error)
    }
}

// 停止语音识别
const stopSpeechRecognition = () => {
    if (speechRecognition.value && isSpeechRecording.value) {
        speechRecognition.value.stopRecording()
        isSpeechRecording.value = false
        speechStatus.value = 'ready'

        ElMessage.info({
            message: '⏹️ 语音识别已停止',
            duration: 2000,
            showClose: false
        })
    }
}


// 插入语音识别文本到编辑器
const insertSpeechText = (text) => {
    const editor = editorRef.value
    if (!editor || !text.trim()) return

    try {
        if (editor.isDisabled()) return

        editor.focus() // 聚焦编辑器
        editor.insertText(text) // 插入文本
    } catch (error) {
        console.error('插入语音识别文本失败:', error)
    }
}


// 处理全局快捷键
const handleGlobalKeydown = (event) => {
    // ESC键停止语音识别
    if (event.key === 'Escape' && isSpeechRecording.value) {
        event.preventDefault()
        stopSpeechRecognition()
        return
    }

    // Ctrl+Alt组合键唤出AI工具
    if (event.ctrlKey && event.altKey) {
        event.preventDefault()
        const editor = editorRef.value
        if (editor && editor.isFocused()) {
            showAIPopup()
        } else {
            showAITip()
        }
    }
}

// 获取选中的文本
const getSelectedText = () => {
    const selection = window.getSelection()
    if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0)
        return range.toString().trim()
    }
    return ''
}

// 获取光标像素坐标（考虑页面滚动）
const getCaretPixelPosition = () => {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return null
    const rect = selection.getRangeAt(0).getBoundingClientRect()
    return {
        x: rect.left + window.scrollX,
        y: rect.bottom + window.scrollY + 10,
    }
}

// 获取编辑器容器像素坐标
const getEditorContainerPosition = (editor) => {
    try {
        const container = editor.getEditableContainer ? editor.getEditableContainer() : editor.txt.$textElem[0]
        if (!container) return null
        const rect = container.getBoundingClientRect()
        return {
            x: rect.left + window.scrollX + 20,
            y: rect.top + window.scrollY + 20,
        }
    } catch {
        return null
    }
}

// 缓存光标位置：在编辑器聚焦且选择变化时记录像素坐标
const updateCaretPosition = () => {
    const editor = editorRef.value
    if (!editor || !editor.isFocused()) return
    const position = getCaretPixelPosition()
    if (position) lastCaretPosition.value = position
}

// 获取光标前的文本内容 - 使用wangEditor API
const getTextBeforeCursor = (editor) => {
    if (!editor) return ''

    try {
        const selection = window.getSelection()
        if (!selection || selection.rangeCount === 0) return ''

        const range = selection.getRangeAt(0)
        const container = editor.getEditableContainer ? editor.getEditableContainer() : editor.txt.$textElem[0]

        // 创建新范围：从容器开始到光标位置
        const preCaretRange = document.createRange()
        preCaretRange.setStart(container, 0)
        preCaretRange.setEnd(range.endContainer, range.endOffset)

        return preCaretRange.toString().trim()
    } catch (error) {
        console.error('获取光标前文本失败:', error)
        return ''
    }
}

// 标记选中文本（改进的高亮显示）
const markSelectedText = () => {
    const selection = window.getSelection()
    if (!selection?.rangeCount || selection.getRangeAt(0).collapsed) return

    const range = selection.getRangeAt(0)
    selectedRange.value = range.cloneRange()

    // 创建高亮包装元素
    const highlight = document.createElement('span')
    highlight.style.backgroundColor = '#FFE0B2'
    highlight.style.padding = '2px 4px'
    highlight.style.borderRadius = '4px'
    highlight.style.border = '2px solid #FFB74D'
    highlight.style.boxShadow = '0 2px 4px rgba(255, 183, 77, 0.3)'
    highlight.style.fontWeight = '500'
    highlight.className = 'ai-selected-highlight'

    try {
        // 提取选中内容并包装
        const contents = range.extractContents()
        highlight.appendChild(contents)
        range.insertNode(highlight)

        // 保存包装元素引用
        boldWrapper.value = highlight

        // 清除选择，避免影响后续操作
        selection.removeAllRanges()
    } catch (error) {
        console.warn('标记选中文本失败:', error)
    }
}

// 移除标记并恢复选中
const unmarkSelectedText = () => {
    if (!boldWrapper.value) return

    try {
        const strong = boldWrapper.value
        const parent = strong.parentNode

        // 将加粗元素的内容移回父节点
        while (strong.firstChild) {
            parent.insertBefore(strong.firstChild, strong)
        }

        // 移除加粗元素
        parent.removeChild(strong)

        // 恢复选中状态
        if (selectedRange.value) {
            const selection = window.getSelection()
            if (selection) {
                selection.removeAllRanges()
                selection.addRange(selectedRange.value)
            }
        }

        // 清理引用
        boldWrapper.value = null
        selectedRange.value = null
    } catch (error) {
        console.warn('移除标记失败:', error)
        boldWrapper.value = null
        selectedRange.value = null
    }
}

// 显示AI弹窗
const showAIPopup = () => {
    const editor = editorRef.value
    if (!editor) return

    // 获取文本内容
    selectedText.value = getSelectedText()
    beforeCursorText.value = getTextBeforeCursor(editor)

    // 标记选中文本
    if (selectedText.value.trim()) {
        markSelectedText()
    }

    // 确定弹窗位置：优先缓存坐标，其次容器位置，最后默认位置
    const position = lastCaretPosition.value ||
        getEditorContainerPosition(editor) ||
        { x: 100, y: 100 }

    aiPopupPosition.value = position
    aiPopupVisible.value = true
}

// 显示AI提示
const showAITip = () => {
    ElMessage.info('请先在编辑器中点击，然后按Ctrl+Alt唤出AI工具')
}




// AI弹窗关闭
const handleAIPopupClose = () => {
    unmarkSelectedText()
    // 清理缓存的选中文本
    selectedText.value = ''
    beforeCursorText.value = ''
    aiPopupVisible.value = false
}

// AI插入文本（保留选中文本，插入AI生成的内容）
const handleAIInsertText = (text) => {
    const editor = editorRef.value
    if (editor && text) {
        try {
            // 确保编辑器处于可编辑状态
            if (editor.isDisabled()) {
                return
            }

            // 获取缓存的选中文本
            const cachedSelectedText = selectedText.value || ''

            // 组合选中文本和AI生成的内容
            const finalText = cachedSelectedText + text

            // 先聚焦编辑器，确保光标位置正确
            editor.focus()

            setTimeout(() => {
                try {
                    // 方法1：尝试使用编辑器的insertText方法
                    editor.insertText(finalText)
                } catch (insertError) {
                    console.warn('insertText失败，尝试其他方法:', insertError)

                    try {
                        // 方法2：使用DOM操作在光标位置插入
                        const selection = window.getSelection()
                        if (selection && selection.rangeCount > 0) {
                            const range = selection.getRangeAt(0)
                            range.deleteContents()
                            range.insertNode(document.createTextNode(finalText))
                            range.collapse(false)
                            selection.removeAllRanges()
                            selection.addRange(range)
                        } else {
                            // 方法3：如果无法获取光标位置，追加到末尾
                            const currentText = editor.getText() || ''
                            const newText = currentText + finalText
                            editor.setHtml(`<p>${newText}</p>`)
                        }
                    } catch (domError) {
                        console.warn('DOM插入失败，使用末尾追加:', domError)
                        // 最后的fallback：追加到末尾
                        const currentText = editor.getText() || ''
                        const newText = currentText + finalText
                        editor.setHtml(`<p>${newText}</p>`)
                    }
                }
            }, 100) // 减少延迟，提高响应性

        } catch (error) {
            console.error('插入文本失败:', error)
        }
    }
}

// AI操作处理（现在由AIWritingPopup组件内部处理）
const handleAIAction = async (data) => {
    // AI处理逻辑已移至AIWritingPopup组件内部
    // 这里保留接口以兼容现有代码
}


onMounted(async () => {
    // 避免 HMR 或多次挂载导致重复绑定，造成重复发起请求
    if (!window.__askAiClickBound) {
        document.addEventListener('askAiClick', handleAskAiClick)
        window.__askAiClickBound = true
    }

    // 添加语音朗读事件监听
    if (!window.__voiceReadingClickBound) {
        document.addEventListener('voiceReadingClick', handleVoiceReadingClick)
        window.__voiceReadingClickBound = true
    }


    // 添加全局键盘事件监听
    document.addEventListener('keydown', handleGlobalKeydown)
    // 监听选择变化，缓存光标像素坐标
    document.addEventListener('selectionchange', updateCaretPosition)


    // 添加全局错误处理，抑制Slate相关错误
    if (!window.__slateErrorSuppressed) {
        // 捕获未处理的Promise错误
        window.addEventListener('unhandledrejection', (event) => {
            if (event.reason && event.reason.message) {
                const errorMessage = event.reason.message
                if (errorMessage.includes('Cannot resolve a DOM point from Slate point') ||
                    errorMessage.includes('Cannot resolve a DOM node from Slate node')) {
                    // 阻止这个错误显示在控制台
                    event.preventDefault()
                    return
                }
            }
        })

        // 捕获同步错误
        window.addEventListener('error', (event) => {
            if (event.error && event.error.message) {
                const errorMessage = event.error.message
                if (errorMessage.includes('Cannot resolve a DOM point from Slate point') ||
                    errorMessage.includes('Cannot resolve a DOM node from Slate node')) {
                    // 阻止这个错误显示在控制台
                    event.preventDefault()
                    return
                }
            }
        })

        // 重写console.error
        const originalError = console.error
        console.error = (...args) => {
            const errorMessage = args.join(' ')
            if (errorMessage.includes('Cannot resolve a DOM point from Slate point') ||
                errorMessage.includes('Cannot resolve a DOM node from Slate node')) {
                // 忽略这个错误，不打印到控制台
                return
            }
            // 其他错误正常打印
            originalError.apply(console, args)
        }

        window.__slateErrorSuppressed = true
    }
})

// 组件销毁时，也及时销毁编辑器
onBeforeUnmount(() => {
    // 清理标记
    unmarkSelectedText()

    // 移除 AI 事件监听（始终执行）
    document.removeEventListener('askAiClick', handleAskAiClick)
    window.__askAiClickBound = false

    // 移除语音朗读事件监听
    document.removeEventListener('voiceReadingClick', handleVoiceReadingClick)
    window.__voiceReadingClickBound = false


    // 移除全局事件监听
    document.removeEventListener('keydown', handleGlobalKeydown)
    document.removeEventListener('selectionchange', updateCaretPosition)


    const editor = editorRef.value
    if (editor == null) return
    editor.destroy()

    // 销毁 AI 工具管理器
    aiToolManager.destroy()

    // 清理语音识别资源
    if (speechRecognition.value) {
        speechRecognition.value.disconnect()
        speechRecognition.value = null
    }
})

// 暴露给父组件的方法
defineExpose({
    setNoteId,
    getHtml: () => valueHtml.value,
    setHtml: (html) => {
        // HTML解码函数：只解码 HTML 实体，保留 HTML 标签
        const decodeHtml = (html) => {
            if (!html) return ''
            const txt = document.createElement('textarea')
            txt.innerHTML = html
            return txt.value
        }

        // 解码HTML内容
        const decodedHtml = decodeHtml(html || '')

        // 更新 valueHtml
        valueHtml.value = decodedHtml || ''
    },
    getText: () => {
        return editorRef.value?.getText() || ''
    },
    getTitle: () => noteTitle.value,
    setTitle: (title) => {
        noteTitle.value = title
    },
    clear: () => {
        // 清空响应式数据
        valueHtml.value = ''
        noteTitle.value = ''

        // 更新 key 强制重新渲染编辑器
        editorKey.value++
    },
    // 测试方法：验证HTML设置
    testHtml: () => {
        if (editorRef.value) {
            return editorRef.value.getHtml()
        }
    },
})
</script>

<style lang="scss" scoped>
.note-editor {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: white;
    border: 1px solid #e1e1e1;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

    // 工具栏区域
    .editor-toolbar {
        border-bottom: 1px solid #e1e1e1;
        background: #fafafa;

        :deep(.w-e-toolbar) {
            border: none;
            background: transparent;
        }

        // 为 AI 工具按钮添加背景色
        :deep(button[data-menu-key="myselectAiBar"]) {
            background-color: #FFE0B2 !important;
            border: 1px solid #E0E0E0 !important;
            border-radius: 4px !important;
            color: #333 !important;
            font-size: 14px !important;
            font-weight: 500 !important;
            padding: 6px 12px !important;
            display: flex !important;
            align-items: center !important;
            gap: 6px !important;
            min-width: 80px !important;
            transition: all 0.2s ease !important;
        }

        // 为语音朗读按钮添加样式
        :deep(button[data-menu-key="voiceReadingMenu"]) {
            background-color: #FFE0B2 !important;
            border: 1px solid #E0E0E0 !important;
            border-radius: 4px !important;
            color: #1976D2 !important;
            font-size: 18px !important;
            font-weight: 500 !important;
            padding: 6px 8px !important;
            display: flex !important;
            align-items: center !important;
            gap: 4px !important;
            min-width: 60px !important;
            max-width: 80px !important;
            transition: all 0.2s ease !important;

            svg {
                height: 20px;
                width: 18px;
            }
        }

        :deep(button[data-menu-key="voiceReadingMenu"]:hover) {
            background-color: #BBDEFB !important;
            border-color: #90CAF9 !important;
            transform: translateY(-1px) !important;
            box-shadow: 0 2px 4px rgba(25, 118, 210, 0.2) !important;
        }



        // 面板样式美化（兼容 .w-e-panel 与 .w-e-drop-panel）
        :deep(.w-e-panel .w-e-panel-my-list),
        :deep(.w-e-drop-panel .w-e-panel-my-list) {
            padding: 6px 0 !important;
            margin: 0 !important;
            min-width: 140px !important;
        }

        :deep(.w-e-panel .w-e-panel-my-list li),
        :deep(.w-e-drop-panel .w-e-panel-my-list li) {
            list-style: none !important;
            padding: 8px 12px !important;
            font-size: 14px !important;
            color: #333 !important;
            cursor: pointer !important;
            transition: background-color 0.2s ease;
            display: flex !important;
            align-items: center !important;
            gap: 8px !important;
        }

        :deep(.w-e-panel .w-e-panel-my-list li:hover),
        :deep(.w-e-drop-panel .w-e-panel-my-list li:hover) {
            background-color: #FFF3E0 !important;
        }

        :deep(.w-e-panel),
        :deep(.w-e-drop-panel) {
            border-radius: 8px !important;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08) !important;
            border: 1px solid #E0E0E0 !important;
            overflow: hidden !important;
        }
    }

    // 标题输入区域
    .title-section {
        padding: 16px 20px;
        border-bottom: 1px solid #e1e1e1;
        background: white;

        .title-input {
            width: 100%;
            border: none;
            outline: none;
            font-size: 24px;
            font-weight: 600;
            color: #333;
            background: transparent;
            text-align: center;

            &::placeholder {
                color: #999;
                font-weight: 400;
            }

            &:focus {
                outline: none;
            }
        }
    }

    // 编辑器内容区域
    .editor-content {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-height: 400px;

        :deep(.w-e-text-container) {
            flex: 1;
            border: none;
            background: white;
        }

        :deep(.w-e-text) {
            padding: 20px;
            min-height: 400px;
            line-height: 1.6;
            font-size: 16px;
            color: #333;
        }
    }
}


// 语音识别状态指示器样式
.speech-recording-indicator {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 2000;
    background: rgba(255, 255, 255, 0.95);
    border: 2px solid #1976d2;
    border-radius: 20px;
    padding: 30px;
    text-align: center;
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
    backdrop-filter: blur(10px);
    min-width: 300px;

    .recording-animation {
        position: relative;
        width: 80px;
        height: 80px;
        margin: 0 auto 20px;

        .microphone-icon {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            font-size: 32px;
            z-index: 10;
            animation: microphonePulse 1.5s ease-in-out infinite;
        }

        .pulse-ring,
        .pulse-ring-2,
        .pulse-ring-3 {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            border: 3px solid #1976d2;
            border-radius: 50%;
            opacity: 0;
        }

        .pulse-ring {
            width: 60px;
            height: 60px;
            animation: pulseRing 2s ease-out infinite;
        }

        .pulse-ring-2 {
            width: 80px;
            height: 80px;
            animation: pulseRing 2s ease-out infinite 0.3s;
        }

        .pulse-ring-3 {
            width: 100px;
            height: 100px;
            animation: pulseRing 2s ease-out infinite 0.6s;
        }
    }

    .recording-text {
        font-size: 18px;
        font-weight: 600;
        color: #1976d2;
        margin-bottom: 20px;
        animation: textPulse 2s ease-in-out infinite;
    }

    .recording-controls {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;

        .stop-btn {
            background: #f44336;
            color: white;
            border: none;
            border-radius: 25px;
            padding: 12px 24px;
            font-size: 16px;
            font-weight: 600;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            transition: all 0.3s ease;
            box-shadow: 0 4px 12px rgba(244, 67, 54, 0.3);

            &:hover {
                background: #d32f2f;
                transform: translateY(-2px);
                box-shadow: 0 6px 16px rgba(244, 67, 54, 0.4);
            }

            &:active {
                transform: translateY(0);
            }

            .stop-icon {
                font-size: 18px;
            }

            .stop-text {
                font-size: 14px;
            }
        }

        .esc-hint {
            font-size: 12px;
            color: #666;
            font-style: italic;
        }
    }
}

// 动画定义
@keyframes microphonePulse {

    0%,
    100% {
        transform: translate(-50%, -50%) scale(1);
    }

    50% {
        transform: translate(-50%, -50%) scale(1.1);
    }
}

@keyframes pulseRing {
    0% {
        width: 60px;
        height: 60px;
        opacity: 1;
    }

    100% {
        width: 120px;
        height: 120px;
        opacity: 0;
    }
}

@keyframes textPulse {

    0%,
    100% {
        opacity: 1;
    }

    50% {
        opacity: 0.7;
    }
}
</style>

<style>
/* 引入 wangEditor 样式 */
@import '@wangeditor/editor/dist/css/style.css';

/* 确保加粗样式显示 */
.w-e-text b,
.w-e-text strong {
    font-weight: bold !important;
    background-color: #FFE0B2 !important;
    padding: 2px 4px !important;
    border-radius: 3px !important;
}

/* AI选中文本高亮样式 */
.ai-selected-highlight {
    background-color: #FFE0B2 !important;
    padding: 2px 4px !important;
    border-radius: 4px !important;
    border: 2px solid #FFB74D !important;
    box-shadow: 0 2px 4px rgba(255, 183, 77, 0.3) !important;
    font-weight: 500 !important;
    animation: highlightPulse 2s ease-in-out;
}

@keyframes highlightPulse {
    0% {
        box-shadow: 0 2px 4px rgba(255, 183, 77, 0.3);
    }

    50% {
        box-shadow: 0 4px 8px rgba(255, 183, 77, 0.5);
    }

    100% {
        box-shadow: 0 2px 4px rgba(255, 183, 77, 0.3);
    }
}
</style>
