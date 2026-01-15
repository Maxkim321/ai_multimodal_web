import copy from 'copy-to-clipboard'
import { ElMessage } from 'element-plus'

/**
 * 代码块复制功能
 * @param {Event} event - 点击事件
 */
const copyCode = async (event) => {
    event.stopPropagation() // 阻止事件冒泡

    const target = event.target.parentElement || null
    if (target?.nextElementSibling?.textContent) {
        const code = target.nextElementSibling.textContent
        try {
            await copy(code)

            // 更新按钮状态
            event.target.textContent = '✓已复制'
            setTimeout(() => {
                event.target.textContent = '复制'
            }, 2000)
        } catch (err) {
            ElMessage.error('代码复制失败')
        }
    }
}

/**
 * 绑定代码块复制事件
 */
const bindCodeCopyEvents = () => {
    const buttons = document.querySelectorAll('.copy-code')
    buttons.forEach((btn) => {
        // 移除之前的事件监听器，避免重复绑定
        btn.removeEventListener('click', copyCode)
        btn.addEventListener('click', copyCode)
    })
}

/**
 * 监听 DOM 变化，自动绑定新生成的代码块
 * @returns {MutationObserver} 观察器实例
 */
const observeCodeBlocks = () => {
    const observer = new MutationObserver((mutations) => {
        let shouldBind = false

        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    // 只处理元素节点
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        // 如果新节点本身或其子节点包含 .copy-code 按钮
                        if (
                            node.querySelector('.copy-code') ||
                            node.classList?.contains('copy-code')
                        ) {
                            shouldBind = true
                        }
                    }
                })
            }
        })

        // 如果检测到需要绑定，延迟执行绑定函数
        if (shouldBind) {
            setTimeout(bindCodeCopyEvents, 100)
        }
    })

    // 监听整个 body 的子节点变化（包括所有子树）
    observer.observe(document.body, {
        childList: true,
        subtree: true,
    })

    return observer
}

/**
 * 初始化代码复制功能
 * @returns {MutationObserver} 观察器实例
 */
const initCodeCopy = () => {
    bindCodeCopyEvents()
    return observeCodeBlocks()
}

export { initCodeCopy, bindCodeCopyEvents, copyCode }
