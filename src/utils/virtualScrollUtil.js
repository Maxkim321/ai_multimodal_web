/**
 * 虚拟滚动工具，支持动态高度测量与一屏缓冲
 * - 维护每条数据的高度缓存
 * - 计算带缓冲区的可见渲染范围
 * - 暴露 paddingTop/paddingBottom 及 visibleItems
 * - 支持顶部插入数据时还原滚动位置
 */

import { ref, reactive, computed, nextTick } from 'vue'

export function createVirtualScroller(options = {}) {
    const {
        estimateItemHeight = 150, // 估算每行高度（像素）
        bufferMultiplier = 1, // 缓冲区倍数（以可视区高度为单位）
    } = options

    // 容器 DOM 元素引用
    const containerRef = ref(null)
    // 所有渲染行的数据数组
    const itemsRef = ref([])
    // 每行的高度缓存，key 为 id，value 为像素高度
    const itemHeights = reactive(new Map())
    // 每行的 DOM 元素引用，key 为 id，value 为元素
    const itemRefs = reactive(new Map())

    // 当前可见渲染窗口的起止索引
    const visibleStartIndex = ref(0)
    const visibleEndIndex = ref(-1)
    // 顶部/底部占位像素高度
    const paddingTop = ref(0)
    const paddingBottom = ref(0)

    // 计算当前需要渲染到 DOM 的可见数据（带缓冲区）
    const visibleItems = computed(() => {
        const start = Math.max(0, visibleStartIndex.value)
        const arr = itemsRef.value
        const end = Math.min(arr.length - 1, visibleEndIndex.value)
        if (end < start) return []
        return arr.slice(start, end + 1)
    })

    // 绑定每一行的 DOM 元素引用，便于后续测量高度
    const setItemRef = (id) => (el) => {
        if (el) itemRefs.set(id, el)
        else itemRefs.delete(id)
    }

    // 绑定滚动容器 DOM
    const attachContainer = (el) => {
        containerRef.value = el
    }

    // 设置渲染数据，重算可见范围并测量高度
    const setItems = async (rows) => {
        itemsRef.value = rows || []
        await nextTick()
        computeVisibleRange()
        await measureVisible()
    }

    // 计算当前可见渲染范围（含缓冲区），并计算顶部/底部占位高度
    const computeVisibleRange = () => {
        const container = containerRef.value
        const rows = itemsRef.value
        if (!container || rows.length === 0) {
            visibleStartIndex.value = 0
            visibleEndIndex.value = 0
            paddingTop.value = 0
            paddingBottom.value = 0
            return
        }
        const scrollTop = container.scrollTop
        const viewportH = container.clientHeight

        // 查找第一个 cumulative height 超过 scrollTop 的索引
        let cum = 0
        let start = 0
        for (; start < rows.length; start++) {
            const h = itemHeights.get(rows[start].id) || estimateItemHeight
            if (cum + h > scrollTop) break
            cum += h
        }

        // 查找能覆盖整个可视区的 end 索引
        let end = start
        let cover = cum
        while (end < rows.length && cover < scrollTop + viewportH) {
            cover += itemHeights.get(rows[end].id) || estimateItemHeight
            end++
        }

        // 计算缓冲区行数（以可视区高度为单位）
        const estRowsPerViewport = Math.max(1, Math.ceil(viewportH / estimateItemHeight))
        const buf = Math.max(1, Math.floor(estRowsPerViewport * bufferMultiplier))
        start = Math.max(0, start - buf)
        end = Math.min(rows.length, end + buf)

        visibleStartIndex.value = start
        visibleEndIndex.value = Math.max(start, end - 1)

        // 计算顶部占位高度
        let topPad = 0
        for (let i = 0; i < start; i++) topPad += itemHeights.get(rows[i].id) || estimateItemHeight
        // 计算底部占位高度
        let bottomPad = 0
        for (let i = end; i < rows.length; i++)
            bottomPad += itemHeights.get(rows[i].id) || estimateItemHeight
        paddingTop.value = topPad
        paddingBottom.value = bottomPad
    }

    // 对当前可见区域的行进行高度测量，若有变化则重新计算可见范围
    const measureVisible = async () => {
        await nextTick()
        let changed = false
        let measured = 0
        for (const row of visibleItems.value) {
            const el = itemRefs.get(row.id)
            if (el) {
                const h = el.offsetHeight
                if (h && itemHeights.get(row.id) !== h) {
                    itemHeights.set(row.id, h)
                    changed = true
                }
                measured++
            }
        }
        // 若有高度变化则重新计算可见范围
        if (changed) computeVisibleRange()
    }

    // 通用防抖函数
    const createDebounced = (fn, delay = 120) => {
        let t = null
        const debounced = (...args) => {
            if (t) clearTimeout(t)
            t = setTimeout(() => fn(...args), delay)
        }
        debounced.cancel = () => t && clearTimeout(t)
        return debounced
    }

    // 滚动时合并计算与日志输出（rAF + 防抖）
    let rafId = null
    const logOnScroll = createDebounced(() => {
        const c = containerRef.value
        const totalItems = itemsRef.value.length
        const newVisibleCount = visibleItems.value.length
        const viewportHNow = c?.clientHeight || 0
        const estRowsPerViewport = Math.max(1, Math.ceil(viewportHNow / estimateItemHeight))
        const bufRowsNow = Math.max(1, Math.floor(estRowsPerViewport * bufferMultiplier))
        // 控制台输出当前虚拟滚动状态
        // console.log('[VS] 虚拟滚动状态', {
        //     可见起始索引: visibleStartIndex.value,
        //     可见结束索引: visibleEndIndex.value,
        //     当前渲染数量: newVisibleCount,
        //     总条目数: totalItems,
        //     缓冲行数: bufRowsNow,
        //     顶部占位高度: paddingTop.value,
        //     底部占位高度: paddingBottom.value,
        //     字段说明: {
        //         可见起始索引: '当前渲染窗口的开始索引',
        //         可见结束索引: '当前渲染窗口的结束索引',
        //         当前渲染数量: '本次实际渲染到 DOM 的条目数',
        //         总条目数: '总数据条目数（消息行数）',
        //         缓冲行数: '为平滑滚动额外渲染的行数',
        //         顶部占位高度: '未渲染在上方的占位像素高度',
        //         底部占位高度: '未渲染在下方的占位像素高度',
        //     },
        // })
    }, 200)

    // 滚动事件处理，合并计算与测量，变化时才触发测量
    const onScroll = () => {
        if (rafId) cancelAnimationFrame(rafId)
        const beforeStart = visibleStartIndex.value
        const beforeEnd = visibleEndIndex.value
        rafId = requestAnimationFrame(() => {
            computeVisibleRange()
            // 仅在渲染范围变化时再测量高度
            if (beforeStart !== visibleStartIndex.value || beforeEnd !== visibleEndIndex.value) {
                measureVisible()
            }
            logOnScroll()
        })
    }

    // 滚动到底部（常用于新消息到达后自动滚动）
    const scrollToBottom = async () => {
        await nextTick()
        const c = containerRef.value
        if (!c) return
        c.scrollTop = c.scrollHeight
        computeVisibleRange()
    }

    // 记住当前滚动高度（用于顶部插入数据前）
    const rememberScrollForPrepend = () => {
        const c = containerRef.value
        return c ? c.scrollHeight : 0
    }

    // 顶部插入数据后，保持原有可视位置不变
    const restoreScrollAfterPrepend = async (prevScrollHeight) => {
        await nextTick()
        const c = containerRef.value
        if (!c) return
        const newScrollHeight = c.scrollHeight
        c.scrollTop = newScrollHeight - prevScrollHeight
        computeVisibleRange()
        await measureVisible()
    }

    // 清理定时器与事件
    const cleanup = () => {
        if (rafId) cancelAnimationFrame(rafId)
        logOnScroll.cancel?.()
    }

    return {
        // 状态
        paddingTop,
        paddingBottom,
        visibleItems,
        // 方法
        attachContainer,
        setItems,
        setItemRef,
        onScroll,
        measureVisible,
        computeVisibleRange,
        scrollToBottom,
        rememberScrollForPrepend,
        restoreScrollAfterPrepend,
        cleanup,
    }
}
