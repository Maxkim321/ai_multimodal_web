/**
 * 图片懒加载工具函数
 * 使用 Intersection Observer API 实现图片元素的懒加载监听
 */

/**
 * 创建图片懒加载观察器
 * @param {Function} callback - 当元素进入视口时触发的回调函数 (entry: IntersectionObserverEntry) => void
 * @param {Object} options - Intersection Observer 配置选项
 * @param {HTMLElement|string} options.root - 观察器的根元素（默认为 viewport）
 * @param {string} options.rootMargin - 根元素的边距（如 '100px' 表示提前 100px 加载）
 * @param {number|number[]} options.threshold - 触发回调的阈值（0-1）
 * @returns {Object} 包含 observe、unobserve、disconnect 方法的对象
 */
export function createImageLazyLoader(callback, options = {}) {
    // 默认配置
    const defaultOptions = {
        root: null, // 使用 viewport 作为根
        rootMargin: '100px', // 提前 100px 开始加载
        threshold: 0.1, // 当元素 10% 可见时触发
        ...options,
    }

    // 用 Intersection Observer 监听图片是否进入可视区域
    // entries: 这是所有被监听元素的可见性变化的集合
    // entry.isIntersecting 为 true 时，说明该图片已经进入了用户视口范围
    // observer 会在配置阈值时机自动调用回调，适合做懒加载

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            // 当元素进入视口时触发回调
            if (entry.isIntersecting) {
                callback(entry)
            }
        })
    }, defaultOptions)

    /**
     * 开始观察元素
     * @param {HTMLElement} element - 要观察的 DOM 元素
     */
    const observe = (element) => {
        if (!element || !(element instanceof HTMLElement)) {
            console.warn('imageLazyLoad: observe 需要有效的 HTMLElement 参数')
            return
        }
        observer.observe(element)
    }

    /**
     * 停止观察元素
     * @param {HTMLElement} element - 要停止观察的 DOM 元素
     */
    const unobserve = (element) => {
        if (!element) return
        observer.unobserve(element)
    }

    /**
     * 断开所有观察
     */
    const disconnect = () => {
        observer.disconnect()
    }

    return {
        observe,
        unobserve,
        disconnect,
    }
}

/**
 * 创建滚动加载更多观察器
 * 当滚动到底部（或指定的触发器元素进入视口）时触发加载更多
 * @param {Function} onLoadMore - 加载更多的回调函数
 * @param {Object} options - 配置选项
 * @param {HTMLElement} options.triggerElement - 触发器元素（默认为最后一个元素）
 * @param {number} options.threshold - 距离底部的阈值（像素）
 * @returns {Object} 包含 observe、disconnect 方法的对象
 */
export function createScrollLoadMore(onLoadMore, options = {}) {
    const { triggerElement = null, threshold = 200 } = options

    let observer = null

    const setupObserver = (targetElement) => {
        if (observer) {
            observer.disconnect()
        }

        observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        onLoadMore()
                    }
                })
            },
            {
                root: null,
                rootMargin: `${threshold}px`,
                threshold: 0.1,
            }
        )

        if (targetElement) {
            observer.observe(targetElement)
        }
    }

    /**
     * 开始观察触发器元素
     * @param {HTMLElement} element - 要观察的触发器元素（可选，如果提供则使用该元素）
     */
    const observe = (element = null) => {
        const targetElement = element || triggerElement
        if (!targetElement) {
            console.warn('imageLazyLoad: observe 需要提供触发器元素')
            return
        }
        setupObserver(targetElement)
    }

    /**
     * 更新观察的触发器元素
     * @param {HTMLElement} element - 新的触发器元素
     */
    const updateTrigger = (element) => {
        setupObserver(element)
    }

    /**
     * 断开观察
     */
    const disconnect = () => {
        if (observer) {
            observer.disconnect()
            observer = null
        }
    }

    return {
        observe,
        updateTrigger,
        disconnect,
    }
}

/**
 * 批量观察图片元素（用于图片网格）
 * @param {NodeList|HTMLElement[]} elements - 要观察的图片元素列表
 * @param {Function} onIntersect - 当元素进入视口时的回调 (element, entry) => void
 * @param {Object} options - Intersection Observer 配置选项
 * @returns {Object} 包含 observe、unobserve、disconnect 方法的对象
 */
export function observeImageElements(elements, onIntersect, options = {}) {
    const loader = createImageLazyLoader((entry) => {
        if (entry.target) {
            onIntersect(entry.target, entry)
        }
    }, options)

    /**
     * 开始观察所有元素
     */
    const observeAll = () => {
        if (!elements || elements.length === 0) return

        Array.from(elements).forEach((element) => {
            if (element instanceof HTMLElement) {
                loader.observe(element)
            }
        })
    }

    /**
     * 停止观察所有元素
     */
    const unobserveAll = () => {
        if (!elements || elements.length === 0) return

        Array.from(elements).forEach((element) => {
            if (element instanceof HTMLElement) {
                loader.unobserve(element)
            }
        })
    }

    return {
        observe: observeAll,
        unobserve: unobserveAll,
        disconnect: loader.disconnect,
    }
}
