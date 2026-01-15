/**
 * 水印工具函数
 * 支持防删除、自适应调整、可配置
 */

/**
 * 创建水印
 * @param {HTMLElement} container - 水印容器
 * @param {Object} options - 配置选项
 * @param {string} options.text - 水印文字
 * @param {string} options.color - 水印颜色
 * @param {number} options.opacity - 透明度 (0-1)
 * @param {number} options.fontSize - 字体大小
 * @param {number} options.rotate - 旋转角度
 * @param {number} options.density - 密度（水印间距）
 * @returns {Function} 销毁函数
 */
export function createWatermark(container, options = {}) {
    const {
        text = '智能汇 AI',
        color = '#000000',
        opacity = 0.08,
        fontSize = 30,
        rotate = -20,
        density = 200, // 水印间距
    } = options

    let watermarkDiv = null
    let observer = null
    let resizeTimer = null

    // 创建水印元素
    const createWatermarkElement = () => {
        // 如果已存在，先移除
        const existingWatermark = container.querySelector('.watermark-layer')
        if (existingWatermark) {
            existingWatermark.remove()
        }

        // 创建画布生成水印图案
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')

        // 设置画布尺寸（单个水印块的大小）
        canvas.width = density
        canvas.height = density

        // 设置文字样式
        ctx.font = `${fontSize}px sans-serif`
        ctx.fillStyle = color
        ctx.globalAlpha = opacity
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 旋转并绘制文字
        ctx.save()
        ctx.translate(canvas.width / 2, canvas.height / 2)
        ctx.rotate((rotate * Math.PI) / 180)
        ctx.fillText(text, 0, 0)
        ctx.restore()

        // 转换为 base64
        const dataURL = canvas.toDataURL()

        // 创建水印层
        watermarkDiv = document.createElement('div')
        watermarkDiv.className = 'watermark-layer'
        watermarkDiv.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9999;
            background-image: url(${dataURL});
            background-repeat: repeat;
        `

        // 确保容器是定位元素
        const position = window.getComputedStyle(container).position
        if (position === 'static') {
            container.style.position = 'relative'
        }

        // 添加到容器
        container.appendChild(watermarkDiv)

        return watermarkDiv
    }

    // 初始化水印
    createWatermarkElement()

    // 使用 MutationObserver 监听 DOM 变化，防止删除
    observer = new MutationObserver((mutations) => {
        let needRestore = false

        mutations.forEach((mutation) => {
            // 检查是否删除了水印
            if (mutation.type === 'childList' && mutation.removedNodes.length > 0) {
                mutation.removedNodes.forEach((node) => {
                    if (
                        node === watermarkDiv ||
                        (node.classList && node.classList.contains('watermark-layer'))
                    ) {
                        needRestore = true
                    }
                })
            }

            // 检查是否修改了水印属性
            if (mutation.type === 'attributes' && mutation.target === watermarkDiv) {
                needRestore = true
            }
        })

        // 100ms 内恢复水印
        if (needRestore) {
            setTimeout(() => {
                if (!container.querySelector('.watermark-layer')) {
                    createWatermarkElement()
                }
            }, 100)
        }
    })

    // 监听容器及其子节点的变化
    observer.observe(container, {
        childList: true,
        attributes: true,
        subtree: true,
        attributeFilter: ['style', 'class'],
    })

    // 监听窗口大小变化，重新调整水印
    const handleResize = () => {
        if (resizeTimer) {
            clearTimeout(resizeTimer)
        }
        resizeTimer = setTimeout(() => {
            createWatermarkElement()
        }, 200)
    }

    window.addEventListener('resize', handleResize)

    // 返回销毁函数
    return () => {
        if (observer) {
            observer.disconnect()
            observer = null
        }
        if (watermarkDiv && watermarkDiv.parentNode) {
            watermarkDiv.remove()
        }
        window.removeEventListener('resize', handleResize)
        if (resizeTimer) {
            clearTimeout(resizeTimer)
        }
    }
}
