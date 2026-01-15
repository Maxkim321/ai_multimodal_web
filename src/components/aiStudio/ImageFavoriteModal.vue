<template>
    <el-dialog v-model="visible" title="我的收藏" width="90%" :before-close="handleClose" class="image-favorite-modal"
        align-center @opened="handleOpened">
        <div class="favorite-content" v-loading="isLoading">
            <!-- 搜索框 -->
            <div class="search-container">
                <el-input v-model="searchKeyword" placeholder="搜索收藏的图片..." clearable class="search-input">
                    <template #prefix>
                        <el-icon>
                            <Search />
                        </el-icon>
                    </template>
                </el-input>
            </div>

            <!-- 空状态 -->
            <div v-if="!isLoading && filteredImages.length === 0" class="empty-container">
                <el-empty description="暂无收藏图片" />
            </div>

            <!-- 图片网格 -->
            <div v-else class="images-grid" ref="imagesGridRef">
                <div v-for="(image, index) in filteredImages" :key="image.id || image.imageId" class="image-item"
                    :ref="(el) => setImageItemRef(el, index)" :data-image-index="index">
                    <el-tooltip :content="image.prompt" placement="top" :show-after="300" :hide-after="100">
                        <div class="image-wrapper">
                            <el-image :src="shouldLoadImage(index) ? getImageFullUrl(image.imageUrl) : undefined"
                                :lazy="true" fit="cover" :preview-src-list="previewImageList" @error="handleImageError"
                                @load="handleImageLoad(index)" :z-index="3000" :preview-teleported="true"
                                :initial-index="index" class="favorite-image"
                                :class="{ 'lazy-loading': !shouldLoadImage(index), 'loaded': shouldLoadImage(index) }">
                                <template #error>
                                    <div class="image-error">
                                        <el-icon>
                                            <Picture />
                                        </el-icon>
                                        <span>加载失败</span>
                                    </div>
                                </template>
                                <template #placeholder>
                                    <div class="image-placeholder">
                                        <el-icon>
                                            <Loading />
                                        </el-icon>
                                    </div>
                                </template>
                            </el-image>

                            <!-- 右上角操作按钮 -->
                            <div class="favorite-action">
                                <el-button circle @click.stop="handleShare(image)" title="分享"
                                    class="action-btn share-btn">
                                    <el-icon>
                                        <Share />
                                    </el-icon>
                                </el-button>
                                <el-button circle @click.stop="handleRemoveFavorite(image)" title="取消收藏"
                                    class="action-btn remove-favorite-btn">
                                    <el-icon>
                                        <Star class="is-favorite" />
                                    </el-icon>
                                </el-button>
                            </div>

                            <!-- 底部下载按钮 -->
                            <div class="image-actions">
                                <el-button circle @click.stop="handleDownload(image)" title="下载">
                                    <el-icon>
                                        <Download />
                                    </el-icon>
                                </el-button>
                            </div>
                        </div>
                    </el-tooltip>
                </div>
            </div>

            <!-- 滚动加载触发器 -->
            <div v-if="hasMore" ref="loadMoreTriggerRef" class="load-more-trigger">
                <div v-if="isLoadingMore" class="loading-indicator">
                    <el-icon class="is-loading">
                        <Loading />
                    </el-icon>
                    <span>加载中...</span>
                </div>
            </div>
        </div>
    </el-dialog>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { useImageStore, getImageFullUrl } from '@/stores/image.js'
import { downloadFile } from '@/utils/fileUtil'
import { createScrollLoadMore, observeImageElements } from '@/utils/imageLazyLoad'

const props = defineProps({
    modelValue: {
        type: Boolean,
        default: false
    }
})

const emit = defineEmits(['update:modelValue', 'close', 'share', 'uncollect'])

const imageStore = useImageStore()
const visible = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
})

const isLoading = computed(() => imageStore.isLoadingFavorites)
const favoriteImages = computed(() => imageStore.favoriteImages)
const hasMore = computed(() => imageStore.favoritePagination.hasNext)
const isLoadingMore = ref(false)
const searchKeyword = ref('')
const PAGE_SIZE = 100 // 固定每页100张图片
const imagesGridRef = ref(null) // 图片网格容器引用
const loadMoreTriggerRef = ref(null) // 加载更多触发器引用
const imageItemRefs = ref([]) // 图片元素引用数组
const loadedImageIndices = ref(new Set()) // 已加载的图片索引集合

// 滚动加载观察器
let scrollLoader = null
// 图片懒加载观察器
let imageLazyLoader = null

// 过滤后的图片列表
const filteredImages = computed(() => {
    if (!searchKeyword.value.trim()) return favoriteImages.value
    const keyword = searchKeyword.value.toLowerCase()
    return favoriteImages.value.filter(img =>
        img.prompt?.toLowerCase().includes(keyword) ||
        img.size?.toLowerCase().includes(keyword) ||
        img.style?.toLowerCase().includes(keyword)
    )
})

// 判断图片是否应该加载（懒加载）
const shouldLoadImage = (index) => {
    // 初始加载前 12 张图片（首屏立即加载）
    if (index < 12) {
        return true
    }

    // 如果已经被添加过，说明该图片已经进入视口加载，直接允许加载
    return loadedImageIndices.value.has(index)
}

// 设置图片元素引用
const setImageItemRef = (el, index) => {
    if (el) {
        imageItemRefs.value[index] = el
    }
}

// 预览图片列表
const previewImageList = computed(() => {
    return filteredImages.value.map((img) => getImageFullUrl(img.imageUrl))
})

// 弹窗打开时加载数据（初始化加载100张）
const handleOpened = async () => {
    // 重置已加载索引
    loadedImageIndices.value.clear()

    // 初始化加载100张图片
    await imageStore.loadFavoriteImages(1, PAGE_SIZE, false)

    await nextTick() // 等待DOM更新
    setupImageLazyLoad()  // 初始化懒加载观察器
    setupScrollLoadMore()   // 初始化滚动加载观察器
}

// 取消收藏
const handleRemoveFavorite = async (image) => {
    if (!image.imageId) {
        ElMessage.error('图片ID不存在')
        return
    }

    const success = await imageStore.removeFavorite(image.imageId)
    if (success) {
        // 通知父组件更新对应图片的收藏状态
        emit('uncollect', { imageId: image.imageId })
    }
}

// 分享图片
const handleShare = (image) => {
    // 将图片数据转换为 conversation 格式
    const conversation = {
        id: image.id || image.imageId,
        userMessage: image.prompt || '',
        imageUrl: getImageFullUrl(image.imageUrl),
        imageId: image.imageId,
        timestamp: image.timestamp,
        size: image.size,
        style: image.style,
        isCollected: true
    }
    emit('share', conversation)
}

// 下载图片
const handleDownload = async (image) => {
    try {
        const imageUrl = getImageFullUrl(image.imageUrl)
        if (!imageUrl) {
            ElMessage.error('图片URL不存在')
            return
        }

        // 获取文件名
        const filename = `ai_image_${image.imageId || Date.now()}.png`

        // 如果图片URL是跨域的，需要先fetch然后下载
        if (imageUrl.startsWith('http')) {
            const response = await fetch(imageUrl)
            const blob = await response.blob()
            const url = URL.createObjectURL(blob)
            downloadFile(url, filename)
            setTimeout(() => URL.revokeObjectURL(url), 100)
        } else {
            downloadFile(imageUrl, filename)
        }

        ElMessage.success('下载成功')
    } catch (error) {
        console.error('下载图片失败:', error)
        ElMessage.error('下载失败，请重试')
    }
}

// 图片加载错误处理
const handleImageError = () => {
    console.warn('图片加载失败')
}

// 图片加载成功处理
const handleImageLoad = (index) => {
    // 图片加载成功后，确保标记为已加载
    if (!loadedImageIndices.value.has(index)) {
        loadedImageIndices.value.add(index)
    }
}

// 设置图片懒加载观察器
const setupImageLazyLoad = () => {
    // 清理旧的观察器
    if (imageLazyLoader) {
        imageLazyLoader.disconnect()
    }

    // 获取所有图片元素（除了前12个已经加载的）
    const imageElements = imageItemRefs.value
        .filter((el, index) => el && index >= 12)
        .filter(Boolean)

    if (imageElements.length === 0) return

    // 创建懒加载观察器
    imageLazyLoader = observeImageElements(
        imageElements,
        (element) => {
            // 当图片进入视口时，标记为已加载（触发图片加载）
            const index = parseInt(element.dataset?.imageIndex) || 0
            if (!loadedImageIndices.value.has(index) && index >= 12) {
                loadedImageIndices.value.add(index)
            }
        },
        {
            rootMargin: '100px', // 提前 100px 开始加载
            threshold: 0.1,
        }
    )

    // 开始观察
    imageLazyLoader.observe()
}

// 设置滚动加载更多观察器
const setupScrollLoadMore = () => {
    // 清理旧的观察器
    if (scrollLoader) {
        scrollLoader.disconnect()
    }

    // 如果没有更多数据或触发器元素不存在，则不设置观察器
    if (!hasMore.value || !loadMoreTriggerRef.value) return

    // 创建滚动加载观察器
    scrollLoader = createScrollLoadMore(
        async () => {
            await loadMore()
        },
        {
            threshold: 200, // 距离底部 200px 时触发
        }
    )

    // 开始观察触发器元素
    scrollLoader.observe(loadMoreTriggerRef.value)
}

// 加载更多（滚动触发）
const loadMore = async () => {
    if (isLoadingMore.value || !hasMore.value) return

    try {
        isLoadingMore.value = true
        const nextPage = imageStore.favoritePagination.page + 1
        // 每次加载下一页时，请求100张图片
        await imageStore.loadFavoriteImages(nextPage, PAGE_SIZE, true)

        // 等待 DOM 更新后重新设置观察器
        await nextTick()
        setupImageLazyLoad()
        setupScrollLoadMore()
    } catch (error) {
        console.error('加载更多失败:', error)
        ElMessage.error('加载失败，请重试')
    } finally {
        isLoadingMore.value = false
    }
}

// 关闭弹窗
const handleClose = () => {
    emit('close')
}

// 监听弹窗关闭，清理观察器
watch(visible, (newVal) => {
    if (!newVal) {
        // 清理观察器
        if (scrollLoader) {
            scrollLoader.disconnect()
            scrollLoader = null
        }
        if (imageLazyLoader) {
            imageLazyLoader.disconnect()
            imageLazyLoader = null
        }
        // 清理引用
        imageItemRefs.value = []
        loadedImageIndices.value.clear()
    }
})

// 监听图片列表变化，重新设置懒加载
watch(
    () => filteredImages.value.length,
    async (newLen, oldLen) => {
        if (newLen > oldLen && visible.value) {
            // 等待 DOM 更新
            await nextTick()
            setupImageLazyLoad()
            setupScrollLoadMore()
        }
    }
)

// 组件卸载时清理
onBeforeUnmount(() => {
    if (scrollLoader) {
        scrollLoader.disconnect()
    }
    if (imageLazyLoader) {
        imageLazyLoader.disconnect()
    }
})
</script>

<style lang="scss" scoped>
.image-favorite-modal {
    :deep(.el-dialog__body) {
        max-height: 70vh;
        overflow-y: auto;
        padding: 20px;
    }

    .favorite-content {
        min-height: 400px;

        .search-container {
            display: flex;
            justify-content: center;
            margin-bottom: 24px;
            padding: 0 10px;

            .search-input {
                max-width: 500px;
                width: 100%;
            }

            .el-input {
                max-width: 500px;
                width: 100%;

                :deep(.el-input__wrapper) {
                    border-radius: 24px;
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
                    transition: all 0.3s ease;

                    &:hover {
                        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
                    }

                    &.is-focus {
                        box-shadow: 0 0 0 2px rgba(255, 127, 80, 0.2);
                    }
                }

                :deep(.el-input__inner) {
                    padding-left: 12px;
                    font-size: 14px;
                }
            }
        }

        .empty-container {
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 400px;
        }

        .images-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 20px;
            padding: 10px 0;

            .image-item {
                position: relative;
                border-radius: 12px;
                overflow: hidden;
                background: #FFFFFF;
                box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
                transition: all 0.3s ease;
                cursor: pointer;

                &:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.12);

                    .image-actions {
                        opacity: 1;
                    }
                }

                .image-wrapper {
                    position: relative;
                    width: 100%;
                    padding-top: 100%; // 1:1 比例
                    background: #F9FAFB;
                    overflow: hidden;

                    .favorite-image {
                        position: absolute;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;

                        :deep(.el-image__inner) {
                            width: 100%;
                            height: 100%;
                            object-fit: cover;
                        }

                        .image-error,
                        .image-placeholder {
                            position: absolute;
                            top: 50%;
                            left: 50%;
                            transform: translate(-50%, -50%);
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            gap: 8px;
                            color: #9CA3AF;
                            font-size: 14px;

                            .el-icon {
                                font-size: 32px;
                            }
                        }
                    }

                    .favorite-action {
                        position: absolute;
                        top: 12px;
                        right: 12px;
                        z-index: 10;
                        display: flex;
                        gap: 8px;

                        .action-btn {
                            width: 36px;
                            height: 36px;
                            background: rgba(255, 255, 255, 0.95);
                            border: none;
                            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                            transition: all 0.3s ease;

                            &:hover {
                                background: #FFFFFF;
                                transform: scale(1.1);
                            }

                            .el-icon {
                                font-size: 18px;
                            }
                        }

                        .share-btn {
                            &:hover {
                                color: #FF7F50;
                            }
                        }

                        .remove-favorite-btn {
                            &:hover {
                                .is-favorite {
                                    color: #FFD700;
                                }
                            }

                            .is-favorite {
                                color: #FFD700;
                                font-size: 18px;
                            }
                        }
                    }

                    .image-actions {
                        position: absolute;
                        bottom: 12px;
                        right: 12px;
                        display: flex;
                        gap: 8px;
                        opacity: 0;
                        transition: opacity 0.3s ease;
                        z-index: 10;

                        .el-button {
                            width: 36px;
                            height: 36px;
                            background: rgba(255, 255, 255, 0.95);
                            border: none;
                            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                            transition: all 0.3s ease;

                            &:hover {
                                background: #FFFFFF;
                                transform: scale(1.1);
                                color: #FF7F50;
                            }

                            .el-icon {
                                font-size: 18px;
                            }
                        }
                    }
                }
            }
        }

        .load-more-trigger {
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 24px 0;
            min-height: 60px;

            .loading-indicator {
                display: flex;
                align-items: center;
                gap: 8px;
                color: #9CA3AF;
                font-size: 14px;

                .el-icon {
                    font-size: 20px;
                }
            }
        }

        .image-item {
            .image-wrapper {
                .favorite-image.lazy-loading {
                    :deep(.el-image__inner) {
                        opacity: 0;
                        transition: opacity 0.3s ease;
                    }

                    &.loaded {
                        :deep(.el-image__inner) {
                            opacity: 1;
                        }
                    }
                }
            }
        }
    }

    .dialog-footer {
        display: flex;
        justify-content: flex-end;

        .el-button--primary {
            background-color: #FF7F50;
            border-color: #FF7F50;

            &:hover {
                background-color: #FF6347;
                border-color: #FF6347;
            }
        }
    }
}
</style>
