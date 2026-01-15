import MarkdownIt from 'markdown-it'
import Prism from 'prismjs'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-java'
import 'prismjs/components/prism-css'
import 'prismjs/components/prism-scss'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-sql'
// 引入主题样式
import 'prismjs/themes/prism-okaidia.css'

/**
 * Markdown 解析工具函数
 * @param {string} markdown - 需要渲染的 Markdown 文本
 * @param {string} name - 复制按钮的 CSS 类名（默认为 'copy-code'）
 * @returns {string} 渲染后的 HTML 字符串
 */
const markdownIt = (markdown, name = 'copy-code') => {
    // 创建 MarkdownIt 实例，配置常用选项
    const md = new MarkdownIt({
        html: true, // 允许 HTML 标签
        linkify: true, // 自动识别链接
        typographer: true, // 启用排版优化
        breaks: true, // 换行符转为 <br>
        /**
         * 代码高亮回调
         * @param {string} str - 代码内容
         * @param {string} lang - 代码语言
         * @returns {string} 高亮后的 HTML
         */
        highlight: function (str, lang) {
            // 如果指定了语言且 Prism 支持该语言
            if (lang && Prism.languages[lang]) {
                try {
                    // 使用 Prism 进行语法高亮
                    const highlighted = Prism.highlight(str, Prism.languages[lang], lang)
                    // 构造带有语言标签和复制按钮的代码块 HTML
                    const result = `<pre class="language-${lang}"><div style="display:flex; justify-content:space-between; border-bottom: 1px #ccc dashed; padding: 8px 12px; "><div style="font-size:14px; color: #666;">${lang}</div><div class="${name}" style="cursor: pointer; color: #007bff; font-size: 14px;">复制</div></div><code style="padding: 12px;" class="code_text">${highlighted}</code></pre>`
                    return result
                } catch (__) {
                    // 高亮失败时降级为普通代码块
                }
            }
            // 未指定语言或不支持时，返回普通代码块（转义 HTML）
            return `<pre><code>${md.utils.escapeHtml(str)}</code></pre>`
        },
    })

    // 空内容直接返回空字符串
    if (!markdown) return ''

    // 渲染 Markdown 为 HTML
    let html = md.render(markdown)

    // 为所有表格添加滚动容器，便于横向滚动
    html = html.replace(/<table>/g, '<div class="table-wrapper"><table>')
    html = html.replace(/<\/table>/g, '</table></div>')

    return html
}

export default markdownIt
