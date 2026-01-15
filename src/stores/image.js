/**
 * 图片管理状态 Store
 * 使用 Pinia 管理图片相关的全局状态，包括收藏图片列表
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getCollectedImages, collectImage, uncollectImage } from '@/api/image.js'
import { ElMessage } from 'element-plus'

// 风格映射（全局常量）
export const STYLE_MAP = {
    realistic: '写实风格',
    'sci-fi': '科幻风格',
    modern: '现代风格',
    fantasy: '幻想风格',
}

// 尺寸映射（全局常量）
export const SIZE_MAP = {
    '1024x1024': '1024 x 1024（1:1）',
    '864x1152': '864 x 1152（3:4）',
    '1280x720': '1280 x 720（16:9）',
    '1152x864': '1152 x 864（4:3）',
}

/**
 * 获取图片完整 URL
 * @param {string} localPath - 图片本地路径
 * @returns {string} 完整 URL
 */
export const getImageFullUrl = (localPath) => {
    if (!localPath) return ''
    // 如果已经是完整 URL，直接返回
    if (localPath.startsWith('http://') || localPath.startsWith('https://')) {
        return localPath
    }
    // 开发环境下使用相对路径，通过 Vite 代理访问
    // 生产环境下使用完整 URL
    if (import.meta.env.DEV) {
        return localPath
    } else {
        const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
        return `${baseUrl}${localPath}`
    }
}

/**
 * 格式化显示尺寸
 * @param {string} size - 尺寸值
 * @returns {string} 格式化后的尺寸
 */
export const formatSize = (size) => {
    if (!size) return ''
    return SIZE_MAP[size] || size
}

/**
 * 格式化显示风格
 * @param {string} style - 风格值
 * @returns {string} 格式化后的风格
 */
export const formatStyle = (style) => {
    if (!style) return ''
    return STYLE_MAP[style] || style
}

export const useImageStore = defineStore('image', () => {
    // State
    const favoriteImages = ref([]) // 收藏图片列表
    const isLoadingFavorites = ref(false) // 加载状态
    const favoritePagination = ref({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
    })

    // Actions
    /**
     * 加载收藏图片列表
     * @param {number} page - 页码
     * @param {number} limit - 每页数量
     * @param {boolean} append - 是否追加到现有列表
     */
    const loadFavoriteImages = async (page = 1, limit = 20, append = false) => {
        try {
            isLoadingFavorites.value = true
            const response = await getCollectedImages({ page, limit }, { showLoading: false })

            let formattedImages = []
            let pagination = null

            if (response.status === 0 && response.data) {
                const { images, pagination: responsePagination } = response.data

                // 格式化图片数据
                formattedImages = images.map((image) => ({
                    id: image.id || image.image_id,
                    imageId: image.image_id,
                    prompt: image.prompt || '',
                    imageUrl:
                        image.image_url && image.image_url.length > 0 ? image.image_url[0] : '',
                    size: image.size || '',
                    style: image.style || '',
                    timestamp: image.created_time || new Date(image.created_at).getTime(),
                    isCollected: true, // 收藏列表中的图片都是已收藏的
                }))

                pagination = responsePagination
            } else {
                // 如果 API 返回失败，使用空分页信息
                pagination = {
                    page,
                    limit,
                    total: 0,
                    total_pages: 0,
                    has_next: false,
                    has_prev: false,
                }
            }

            if (append) {
                // 追加模式：合并到现有列表
                favoriteImages.value = [...favoriteImages.value, ...formattedImages]
            } else {
                // 替换模式：替换整个列表
                favoriteImages.value = formattedImages
            }

            // 更新分页信息
            if (pagination) {
                // 判断是否有下一页：基于后端返回的 has_next，或者计算是否还有更多数据
                const totalImages = favoriteImages.value.length
                const currentPage = pagination.page || page
                const total = pagination.total || 0
                const hasNextPage =
                    pagination.has_next !== undefined
                        ? pagination.has_next
                        : total > 0 && total > totalImages

                favoritePagination.value = {
                    page: currentPage,
                    limit: pagination.limit || limit,
                    total: total || totalImages,
                    totalPages: pagination.total_pages || Math.ceil((total || totalImages) / limit),
                    hasNext: hasNextPage,
                    hasPrev:
                        pagination.has_prev !== undefined ? pagination.has_prev : currentPage > 1,
                }
            }

            return formattedImages
        } catch (error) {
            console.error('加载收藏图片失败:', error)
            ElMessage.error('加载收藏图片失败')
            // 不引入任何模拟数据，保持现有列表不变，返回空数组
            return []
        } finally {
            isLoadingFavorites.value = false
        }
    }

    /**
     * 收藏图片
     * @param {string} imageId - 图片ID
     */
    const addFavorite = async (imageId) => {
        try {
            await collectImage(imageId)
            ElMessage.success('收藏成功')
            return true
        } catch (error) {
            console.error('收藏失败:', error)
            ElMessage.error(error.message || '收藏失败')
            return false
        }
    }

    /**
     * 取消收藏图片
     * @param {string} imageId - 图片ID
     */
    const removeFavorite = async (imageId) => {
        try {
            await uncollectImage(imageId)
            // 从收藏列表中移除
            const index = favoriteImages.value.findIndex((img) => img.imageId === imageId)
            if (index !== -1) {
                favoriteImages.value.splice(index, 1)
                // 更新总数
                favoritePagination.value.total = Math.max(0, favoritePagination.value.total - 1)
            }
            ElMessage.success('取消收藏成功')
            return true
        } catch (error) {
            console.error('取消收藏失败:', error)
            ElMessage.error(error.message || '取消收藏失败')
            return false
        }
    }

    return {
        // State
        favoriteImages,
        isLoadingFavorites,
        favoritePagination,
        // Actions
        loadFavoriteImages,
        addFavorite,
        removeFavorite,
    }
})
