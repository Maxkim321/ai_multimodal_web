<template>
    <div class="ai-answer" ref="answerRef" v-html="renderedContent"></div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import markdownIt from '@/utils/markdownUtil.js'
import { bindCodeCopyEvents } from '@/utils/codeCopyUtil.js'

const props = defineProps({
    content: {
        type: String,
        default: ''
    }
})

const answerRef = ref(null)

// 渲染 Markdown 内容
const renderedContent = computed(() => {
    if (props.content) {
        return markdownIt(props.content, 'copy-code')
    }
    return ''
})

// 绑定代码复制事件
const bindEvents = () => {
    nextTick(() => {
        bindCodeCopyEvents()
    })
}

// 监听内容变化，重新绑定事件（支持流式更新）
watch(() => props.content, () => {
    bindEvents()
}, { flush: 'post' })

// 组件挂载时绑定事件
onMounted(() => {
    bindEvents()
})
</script>

<style lang="scss" scoped>
.ai-answer {
    padding: 0.6rem;
    border-radius: 0.5rem;
    background-color: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
    line-height: 1.6;
    color: #1F2937;
    word-wrap: break-word;
    overflow-wrap: break-word;
    max-width: 100%;
    overflow-x: auto;

    // 段落样式
    :deep(p) {
        margin: 0.2rem 0;
        font-size: 0.95rem;
        line-height: 1.6;

        &:first-child {
            margin-top: 0;
        }

        &:last-child {
            margin-bottom: 0;
        }
    }

    // 标题样式
    :deep(h1),
    :deep(h2),
    :deep(h3),
    :deep(h4),
    :deep(h5),
    :deep(h6) {
        margin: 1rem 0 0.5rem 0;
        font-weight: 600;
        line-height: 1.4;
        color: #111827;

        &:first-child {
            margin-top: 0;
        }
    }

    :deep(h1) {
        font-size: 1.5rem;
    }

    :deep(h2) {
        font-size: 1.25rem;
    }

    :deep(h3) {
        font-size: 1.125rem;
    }

    :deep(h4) {
        font-size: 1rem;
    }

    :deep(h5) {
        font-size: 0.875rem;
    }

    :deep(h6) {
        font-size: 0.8rem;
    }

    // 列表样式
    :deep(ul),
    :deep(ol) {
        margin: 0.5rem 0;
        padding-left: 1.5rem;

        li {
            margin: 0.25rem 0;
            line-height: 1.6;
            font-size: 0.95rem;
        }
    }

    // 引用样式
    :deep(blockquote) {
        margin: 0.5rem 0;
        padding: 0.5rem 1rem;
        border-left: 4px solid #f97316;
        background-color: #f8f9fa;
        color: #666;
        border-radius: 4px;

        p {
            margin: 0.3rem 0;
        }
    }

    // 行内代码样式
    :deep(code) {
        background-color: #f1f5f9;
        padding: 0.2rem 0.4rem;
        border-radius: 0.25rem;
        font-size: 0.875rem;
        color: #e11d48;
        font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'Liberation Mono', 'Courier New', monospace;
        font-weight: 500;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
    }

    // 代码块样式
    :deep(pre) {
        margin: 0.5rem 0;
        border-radius: 0.5rem;
        overflow: hidden;
        background-color: #1e293b;

        code {
            background: none;
            padding: 0;
            color: #e2e8f0;
            font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'Liberation Mono', 'Courier New', monospace;
            font-weight: 500;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
        }
    }

    // 代码块头部样式
    :deep(.language-javascript),
    :deep(.language-typescript),
    :deep(.language-python),
    :deep(.language-java),
    :deep(.language-css),
    :deep(.language-scss),
    :deep(.language-json),
    :deep(.language-bash),
    :deep(.language-sql) {
        background-color: #1e293b;
        color: #e2e8f0;
        border-radius: 0.5rem;
        overflow: hidden;

        pre {
            margin: 0;
            background: none;
        }

        code {
            background: none;
            color: inherit;
            padding: 0;
            font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'Liberation Mono', 'Courier New', monospace;
            font-weight: 500;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
        }
    }

    // 表格样式
    :deep(table) {
        width: 100%;
        border-collapse: collapse;
        margin: 0.5rem 0;
        border-radius: 0.5rem;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);

        th,
        td {
            border: 1px solid #e5e7eb;
            padding: 0.75rem 1rem;
            text-align: left;
            word-wrap: break-word;
        }

        th {
            background-color: #f8fafc;
            font-weight: 600;
            color: #374151;
        }

        // 斑马纹效果
        tbody tr:nth-child(even) {
            background-color: #f9fafb;
        }

        // 鼠标经过高亮效果
        tbody tr:hover {
            background-color: #fff2ed;
        }
    }

    // 其他元素样式
    :deep(hr) {
        margin: 1rem 0;
        border: none;
        border-top: 2px solid #E5E7EB;
    }

    :deep(a) {
        color: #f97316;
        text-decoration: none;
        transition: color 0.2s ease;

        &:hover {
            color: #ea580c;
            text-decoration: underline;
        }
    }

    :deep(strong) {
        font-weight: 600;
        color: #111827;
    }

    :deep(em) {
        font-style: italic;
        color: #4B5563;
    }
}
</style>
