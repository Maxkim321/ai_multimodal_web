/**
 * 文件操作工具函数
 * 提供文件下载、文本下载和剪贴板复制功能
 */

/**
 * 动态创建a标签下载文件
 * @param {string} url - 文件下载链接
 * @param {string} filename - 下载文件名（可选）
 */
export const downloadFile = (url, filename = '') => {
    try {
        // 创建临时a标签
        const link = document.createElement('a')
        link.href = url
        link.download = filename

        // 设置样式为隐藏
        link.style.display = 'none'

        // 添加到DOM并触发点击
        document.body.appendChild(link)
        link.click()

        // 清理DOM
        document.body.removeChild(link)
    } catch (error) {
        console.error('文件下载失败:', error)
        throw new Error('文件下载失败')
    }
}

/**
 * 将文本内容转换为Blob并下载
 * @param {string} content - 要下载的文本内容
 * @param {string} filename - 文件名（包含扩展名）
 * @param {string} mimeType - MIME类型，默认为text/plain
 */
export const downloadText = (content, filename, mimeType = 'text/plain') => {
    try {
        // 创建Blob对象
        const blob = new Blob([content], { type: mimeType })

        // 生成临时URL
        const url = URL.createObjectURL(blob)

        // 调用下载函数
        downloadFile(url, filename)

        // 释放URL内存
        setTimeout(() => URL.revokeObjectURL(url), 100)
    } catch (error) {
        console.error('文本下载失败:', error)
        throw new Error('文本下载失败')
    }
}

/**
 * 复制文本到剪贴板
 * @param {string} text - 要复制的文本
 * @returns {Promise<boolean>} 复制是否成功
 */
export const copyToClipboard = async (text) => {
    try {
        // 优先使用现代剪贴板API
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text)
            return true
        }
    } catch (error) {
        console.error('复制到剪贴板失败:', error)
        return false
    }
}

/**
 * 复制图片到剪贴板
 * @param {HTMLCanvasElement} canvas - Canvas 元素
 * @returns {Promise<boolean>} 复制是否成功
 */
export const copyImageToClipboard = async (canvas) => {
    try {
        // 检查是否支持剪贴板 API
        if (!navigator.clipboard || !window.ClipboardItem) {
            console.warn('浏览器不支持图片复制功能')
            return false
        }

        // 检查 Canvas 参数
        if (!(canvas instanceof HTMLCanvasElement)) {
            console.error('参数必须是 HTMLCanvasElement 类型')
            return false
        }

        // 从 Canvas 转换为 Blob
        const blob = await new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (!blob) {
                    reject(new Error('Canvas 转换为 Blob 失败'))
                    return
                }
                resolve(blob)
            }, 'image/png')
        })

        // 复制到剪贴板
        // ClipboardItem 是浏览器提供的一个构造函数，可以用于将图片、文本等二进制数据，打包成剪贴板可识别的内容对象
        const item = new ClipboardItem({ 'image/png': blob })
        // 然后通过 navigator.clipboard.write 方法，把这个 ClipboardItem 写入剪贴板，实现复制图片到剪贴板的功能
        await navigator.clipboard.write([item])
        return true
    } catch (error) {
        console.error('复制图片到剪贴板失败:', error)
        return false
    }
}
