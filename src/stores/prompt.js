/**
 * 提示词分类和提示词管理 Store
 * 使用 Pinia 进行状态管理
 */

import { defineStore } from 'pinia'
import { promptTypeApi, promptApi } from '@/api/prompt.js'
import { ElMessage } from 'element-plus'
import { storageUtil } from '@/utils/storageUtil.js'

export const usePromptStore = defineStore('prompt', {
    state: () => ({
        // 提示词分类相关状态
        promptTypes: [], // 分类列表
        activeTypeId: storageUtil.get('activePromptTypeId', 'all'), // 当前选中的分类ID，'all'表示全部

        // 提示词相关状态
        prompts: [], // 提示词列表
        promptsLoading: false, // 提示词加载状态

        // 搜索和筛选状态
        searchQuery: '', // 搜索关键词
    }),

    getters: {
        /**
         * 获取所有分类（包含"全部"选项）
         */
        allPromptTypes: (state) => {
            const allType = {
                prompt_type_id: 'all',
                type_name: '全部',
                prompt_count: state.prompts.length,
            }
            return [allType, ...state.promptTypes]
        },

        /**
         * 获取当前选中的分类信息
         */
        activeType: (state) => {
            if (state.activeTypeId === 'all') {
                return {
                    prompt_type_id: 'all',
                    type_name: '全部',
                    prompt_count: state.prompts.length,
                }
            }
            return state.promptTypes.find((type) => type.prompt_type_id === state.activeTypeId)
        },

        /**
         * 过滤后的提示词列表（根据分类和搜索条件）
         */
        filteredPrompts: (state) => {
            let filtered = state.prompts

            // 按分类筛选
            if (state.activeTypeId !== 'all') {
                filtered = filtered.filter((prompt) => prompt.prompt_type_id === state.activeTypeId)
            }

            // 按搜索内容筛选
            if (state.searchQuery) {
                const query = state.searchQuery.toLowerCase()
                filtered = filtered.filter(
                    (prompt) =>
                        prompt.title.toLowerCase().includes(query) ||
                        prompt.prompt.toLowerCase().includes(query)
                )
            }

            return filtered
        },

        /**
         * 获取分类名称
         */
        getTypeName: (state) => (typeId) => {
            if (typeId === 'all') return '全部'
            const type = state.promptTypes.find((t) => t.prompt_type_id === typeId)
            return type ? type.type_name : '未分类'
        },
    },

    actions: {
        /**
         * 获取提示词分类列表
         */
        async fetchPromptTypes() {
            try {
                const response = await promptTypeApi.getTypes()
                if (response.status === 0) {
                    this.promptTypes = response.data || []
                } else {
                    ElMessage.error(response.message || '获取分类列表失败')
                }
            } catch (error) {
                console.error('获取提示词分类列表失败:', error)
                ElMessage.error('获取分类列表失败，请稍后重试')
            } finally {
            }
        },

        /**
         * 创建提示词分类
         */
        async createPromptType(name) {
            try {
                const response = await promptTypeApi.createType(name)
                if (response.status === 0) {
                    // 添加新分类到列表开头
                    this.promptTypes.unshift(response.data)
                    return true
                } else {
                    ElMessage.error(response.message || '创建分类失败')
                    return false
                }
            } catch (error) {
                console.error('创建提示词分类失败:', error)
                ElMessage.error('创建分类失败，请稍后重试')
                return false
            }
        },

        /**
         * 删除提示词分类
         */
        async deletePromptType(typeId) {
            try {
                const response = await promptTypeApi.deleteType(typeId)
                if (response.status === 0) {
                    // 从分类列表中移除
                    this.promptTypes = this.promptTypes.filter(
                        (type) => type.prompt_type_id !== typeId
                    )
                    // 从提示词列表中移除该分类下的所有提示词
                    this.prompts = this.prompts.filter((prompt) => prompt.prompt_type_id !== typeId)
                    // 如果当前选中的是被删除的分类，切换到"全部"
                    if (this.activeTypeId === typeId) {
                        this.activeTypeId = 'all'
                        // 更新持久化存储
                        storageUtil.set('activePromptTypeId', 'all')
                    }
                    return true
                } else {
                    ElMessage.error(response.message || '删除分类失败')
                    return false
                }
            } catch (error) {
                console.error('删除提示词分类失败:', error)
                ElMessage.error('删除分类失败，请稍后重试')
                return false
            }
        },

        /**
         * 获取提示词列表
         */
        async fetchPrompts(typeId = null) {
            this.promptsLoading = true
            try {
                const response = await promptApi.getPrompts(typeId)
                if (response.status === 0) {
                    this.prompts = response.data || []
                } else {
                    ElMessage.error(response.message || '获取提示词列表失败')
                }
            } catch (error) {
                console.error('获取提示词列表失败:', error)
                ElMessage.error('获取提示词列表失败，请稍后重试')
            } finally {
                this.promptsLoading = false
            }
        },

        /**
         * 选择分类
         */
        selectType(typeId) {
            this.activeTypeId = typeId
            // 持久化存储选中的分类ID
            storageUtil.set('activePromptTypeId', typeId)
            // 根据选中的分类重新获取提示词
        },

        /**
         * 设置搜索关键词
         */
        setSearchQuery(query) {
            this.searchQuery = query
        },

        /**
         * 重置搜索和筛选状态
         */
        resetFilters() {
            this.searchQuery = ''
            this.activeTypeId = 'all'
            // 更新持久化存储
            storageUtil.set('activePromptTypeId', 'all')
        },

        /**
         * 选择提示词（增加使用次数）
         */
        async selectPrompt(prompt) {
            try {
                // 增加使用次数
                await promptApi.incrementUsage(prompt.prompt_id)
                // 更新本地数据
                const promptIndex = this.prompts.findIndex((p) => p.prompt_id === prompt.prompt_id)
                if (promptIndex > -1) {
                    this.prompts[promptIndex].usage_count =
                        (this.prompts[promptIndex].usage_count || 0) + 1
                    this.prompts[promptIndex].last_used_time = Date.now()
                }
                return prompt
            } catch (error) {
                console.error('选择提示词失败:', error)
                ElMessage.error('选择提示词失败')
                return null
            }
        },

        /**
         * 批量创建提示词
         */
        async createPrompts(typeId, prompts) {
            try {
                const response = await promptApi.createPrompts(prompts)
                if (response.status === 0) {
                    // 重新获取提示词列表
                    await this.fetchPrompts(typeId === 'all' ? null : typeId)
                    return true
                } else {
                    ElMessage.error(response.message || '批量创建提示词失败')
                    return false
                }
            } catch (error) {
                console.error('批量创建提示词失败:', error)
                ElMessage.error('批量创建提示词失败，请稍后重试')
                return false
            }
        },

        /**
         * 更新提示词
         */
        async updatePrompt(promptId, title, content) {
            try {
                const response = await promptApi.updatePrompt(promptId, title, content)
                if (response.status === 0) {
                    // 更新本地数据
                    const promptIndex = this.prompts.findIndex((p) => p.prompt_id === promptId)
                    if (promptIndex > -1) {
                        this.prompts[promptIndex].title = title
                        this.prompts[promptIndex].prompt = content
                    }
                    return true
                } else {
                    ElMessage.error(response.message || '更新提示词失败')
                    return false
                }
            } catch (error) {
                console.error('更新提示词失败:', error)
                ElMessage.error('更新提示词失败，请稍后重试')
                return false
            }
        },

        /**
         * 删除提示词
         */
        async deletePrompt(promptId) {
            try {
                const response = await promptApi.deletePrompt(promptId)
                if (response.status === 0) {
                    // 从本地列表中移除
                    this.prompts = this.prompts.filter((p) => p.prompt_id !== promptId)
                    return true
                } else {
                    ElMessage.error(response.message || '删除提示词失败')
                    return false
                }
            } catch (error) {
                console.error('删除提示词失败:', error)
                ElMessage.error('删除提示词失败，请稍后重试')
                return false
            }
        },
    },
})
