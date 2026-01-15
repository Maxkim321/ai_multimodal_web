/**
 * 会话管理状态 Store
 * 使用 Pinia 管理会话相关的全局状态
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { sessionApi } from '@/api/session.js'
import { storageUtil } from '@/utils/storageUtil.js'
import { ElMessage } from 'element-plus'

export const useSessionStore = defineStore('session', () => {
    // State
    const sessionList = ref([])
    const isLoading = ref(false)
    const sessionDetail = ref(null)
    const currentModule = ref('CHAT') // 当前模块类型：CHAT, NOTE, IMAGE
    const isInitialized = ref(false) // 防止重复初始化

    // 多模块缓存：为每个模块类型缓存会话列表和选中的会话ID
    const moduleCache = ref({
        CHAT: { sessions: [], lastUpdate: null, selectedSessionId: '' },
        NOTE: { sessions: [], lastUpdate: null, selectedSessionId: '' },
        IMAGE: { sessions: [], lastUpdate: null, selectedSessionId: '' },
    })

    // 分页状态管理
    const paginationState = ref({}) // 每个会话的分页状态

    // Getters
    const currentSession = computed(() => {
        const selectedId = moduleCache.value[currentModule.value]?.selectedSessionId
        return sessionList.value.find((session) => session.session_id === selectedId)
    })

    const hasSessions = computed(() => {
        return sessionList.value.length > 0
    })

    // 获取当前模块的缓存数据
    const currentModuleCache = computed(() => {
        return (
            moduleCache.value[currentModule.value] || {
                sessions: [],
                lastUpdate: null,
                selectedSessionId: '',
            }
        )
    })

    // 获取当前模块选中的会话ID
    const currentModuleSelectedId = computed(() => {
        return moduleCache.value[currentModule.value]?.selectedSessionId || ''
    })

    // 获取当前选中的会话ID（兼容性）
    const currentSessionId = computed(() => {
        return currentModuleSelectedId.value
    })

    // 分页相关计算属性
    const getPaginationState = computed(() => {
        return (sessionId) => {
            return (
                paginationState.value[sessionId] || {
                    currentPage: 1,
                    hasMore: false,
                    isLoading: false,
                    total: 0,
                    totalPages: 0,
                }
            )
        }
    })

    // Actions
    /**
     * 切换模块
     * @param {string} moduleType - 模块类型：CHAT, NOTE, IMAGE
     */
    const switchModule = async (moduleType) => {
        // 如果模块相同且已经初始化，则直接返回
        if (currentModule.value === moduleType && isInitialized.value) {
            return
        }

        currentModule.value = moduleType

        // 先确保从本地存储恢复选中状态
        loadModuleSelectedStates()

        // 从缓存加载数据
        const cache = moduleCache.value[moduleType]

        if (cache.sessions.length > 0) {
            sessionList.value = cache.sessions
            // 智能选中逻辑：优先使用缓存的选中ID，但要验证是否属于当前模块
            const selectedId = cache.selectedSessionId
            if (selectedId && sessionList.value.find((s) => s.session_id === selectedId)) {
                // 缓存的选中ID有效，使用它
                moduleCache.value[moduleType].selectedSessionId = selectedId
            } else {
                // 缓存的选中ID无效或不存在，清空选中状态
                moduleCache.value[moduleType].selectedSessionId = ''
                // 如果缓存中有无效的ID，保存到本地存储
                if (selectedId) {
                    saveModuleSelectedStates()
                }
            }
        } else {
            // 缓存为空，重新加载
            await loadSessionList({ type: moduleType })
        }

        // 标记为已初始化
        isInitialized.value = true
    }

    /**
     * 加载会话列表
     * @param {Object} params - 查询参数
     */
    const loadSessionList = async (params = {}) => {
        isLoading.value = true
        try {
            const response = await sessionApi.getSessionList(params)

            if (response.status === 0) {
                const sessions = response.data.sessions || []
                // 如果获取到的是空数组，清空之前的内容
                sessionList.value = sessions

                // 获取缓存的选中ID
                const cachedSelectedId =
                    moduleCache.value[currentModule.value]?.selectedSessionId || ''

                // 验证缓存的选中ID是否存在于新的会话列表中
                let validSelectedId = ''
                if (
                    cachedSelectedId &&
                    sessionList.value.find((s) => s.session_id === cachedSelectedId)
                ) {
                    validSelectedId = cachedSelectedId
                } else if (cachedSelectedId) {
                    validSelectedId = ''
                }

                // 更新缓存 - 先更新 sessions
                moduleCache.value[currentModule.value].sessions = sessionList.value
                moduleCache.value[currentModule.value].lastUpdate = Date.now()

                // 智能选中逻辑：如果没有选中会话，自动选中第一个
                if (!validSelectedId && sessionList.value.length > 0) {
                    const firstSessionId = sessionList.value[0].session_id
                    moduleCache.value[currentModule.value].selectedSessionId = firstSessionId
                    // 保存到本地存储
                    saveModuleSelectedStates()
                } else if (!sessionList.value.length) {
                    moduleCache.value[currentModule.value].selectedSessionId = ''
                    // 保存到本地存储
                    saveModuleSelectedStates()
                } else if (validSelectedId) {
                    // 如果有有效的缓存ID，设置它（这会触发 watch）
                    moduleCache.value[currentModule.value].selectedSessionId = validSelectedId
                    // 不需要保存到本地存储，因为它已经存在于本地存储中
                }
            } else {
                ElMessage.error(response.message || '获取会话列表失败')
            }
        } catch (error) {
            console.error('加载会话列表失败:', error)
            ElMessage.error('获取会话列表失败，请稍后重试')
        } finally {
            isLoading.value = false
        }
    }

    /**
     * 创建新会话
     * @param {Object} data - 会话数据
     * @param {string} data.name - 会话名称
     * @param {string} data.type - 会话类型
     * @param {boolean} autoSelect - 是否自动选中新创建的会话，默认为true
     */
    const createSession = async (data, autoSelect = true) => {
        isLoading.value = true
        try {
            const response = await sessionApi.createSession(data)
            if (response.status === 0) {
                const newSession = response.data
                sessionList.value.unshift(newSession)

                // 更新缓存
                moduleCache.value[currentModule.value] = {
                    sessions: sessionList.value,
                    lastUpdate: Date.now(),
                    selectedSessionId: autoSelect
                        ? newSession.session_id
                        : moduleCache.value[currentModule.value]?.selectedSessionId || '',
                }

                // 保存到本地存储
                saveModuleSelectedStates()
                return newSession
            } else {
                ElMessage.error(response.message || '创建会话失败')
                return null
            }
        } catch (error) {
            console.error('创建会话失败:', error)
            ElMessage.error('创建会话失败，请稍后重试')
            return null
        } finally {
            isLoading.value = false
        }
    }

    /**
     * 更新会话名称
     * @param {string} sessionId - 会话ID
     * @param {string} name - 新名称
     */
    const updateSessionName = async (sessionId, name) => {
        try {
            const response = await sessionApi.updateSession(sessionId, { name })
            if (response.status === 0) {
                const updatedSession = response.data
                const index = sessionList.value.findIndex(
                    (session) => session.session_id === sessionId
                )
                if (index > -1) {
                    sessionList.value[index] = { ...sessionList.value[index], ...updatedSession }

                    // 更新缓存
                    moduleCache.value[currentModule.value] = {
                        sessions: sessionList.value,
                        lastUpdate: Date.now(),
                        selectedSessionId:
                            moduleCache.value[currentModule.value]?.selectedSessionId || '',
                    }
                }
                ElMessage.success('会话名称更新成功')
                return updatedSession
            } else {
                ElMessage.error(response.message || '更新会话名称失败')
                return null
            }
        } catch (error) {
            console.error('更新会话名称失败:', error)
            ElMessage.error('更新会话名称失败，请稍后重试')
            return null
        }
    }

    /**
     * 删除会话
     * @param {string} sessionId - 会话ID
     * @param {boolean} deleteRelatedData - 是否删除关联数据
     */
    const deleteSession = async (sessionId, deleteRelatedData = false) => {
        try {
            const response = await sessionApi.deleteSession(sessionId, {
                delete_related_data: deleteRelatedData,
            })
            if (response.status === 0) {
                // 从列表中移除
                const index = sessionList.value.findIndex(
                    (session) => session.session_id === sessionId
                )
                if (index > -1) {
                    sessionList.value.splice(index, 1)

                    // 更新缓存
                    moduleCache.value[currentModule.value] = {
                        sessions: sessionList.value,
                        lastUpdate: Date.now(),
                        selectedSessionId:
                            moduleCache.value[currentModule.value]?.selectedSessionId || '',
                    }
                }

                // 如果删除的是当前会话，选中第一个会话
                if (moduleCache.value[currentModule.value].selectedSessionId === sessionId) {
                    if (sessionList.value.length > 0) {
                        const firstSessionId = sessionList.value[0].session_id
                        moduleCache.value[currentModule.value].selectedSessionId = firstSessionId
                        // 保存到本地存储
                        saveModuleSelectedStates()
                    } else {
                        moduleCache.value[currentModule.value].selectedSessionId = ''
                        // 保存到本地存储
                        saveModuleSelectedStates()
                    }
                }

                ElMessage.success('会话删除成功')
                return true
            } else {
                ElMessage.error(response.message || '删除会话失败')
                return false
            }
        } catch (error) {
            console.error('删除会话失败:', error)
            ElMessage.error('删除会话失败，请稍后重试')
            return false
        }
    }

    /**
     * 选择会话
     * @param {string} sessionId - 会话ID
     */
    const selectSession = (sessionId) => {
        // 更新当前模块缓存中的选中ID
        if (moduleCache.value[currentModule.value]) {
            // 验证会话是否存在于当前模块的会话列表中
            const sessionExists = sessionList.value.some((s) => s.session_id === sessionId)

            if (sessionExists) {
                moduleCache.value[currentModule.value].selectedSessionId = sessionId
                // 保存到本地存储
                saveModuleSelectedStates()
            } else {
                // 如果会话不存在，设置为空字符串
                moduleCache.value[currentModule.value].selectedSessionId = ''
            }
        }
    }

    /**
     * 验证会话ID是否属于当前模块且有效
     * @param {string} sessionId - 会话ID
     * @param {string} moduleType - 模块类型（可选，默认使用当前模块）
     * @returns {boolean} 是否有效
     */
    const isValidSessionForModule = (sessionId, moduleType = null) => {
        if (!sessionId) return false

        const targetModule = moduleType || currentModule.value
        const cache = moduleCache.value[targetModule]
        if (!cache) return false

        // 优先使用内存中的会话列表进行校验（列表已加载时）
        if (Array.isArray(cache.sessions) && cache.sessions.length > 0) {
            if (cache.sessions.some((s) => s.session_id === sessionId)) {
                return true
            }
        }

        // 列表尚未加载完成时，允许使用当前模块的选中ID作为有效依据（初始化场景）
        if (cache.selectedSessionId === sessionId) {
            return true
        }

        // 最后回退到本地存储（如果存在则进一步放行）
        const savedStates = storageUtil.get('moduleSelectedStates', {})
        return savedStates[targetModule] === sessionId
    }

    /**
     * 获取会话详情（支持分页）
     * @param {string} sessionId - 会话ID
     * @param {Object} params - 查询参数
     * @param {number} params.page - 页码
     * @param {number} params.limit - 每页数量
     * @param {boolean} params.append - 是否追加到现有数据
     */
    const loadSessionDetail = async (sessionId, params = {}) => {
        const { page = 1, limit = 20, append = false } = params

        // 验证会话ID是否属于当前模块
        if (!isValidSessionForModule(sessionId)) {
            // 静默处理，不调用接口
            return null
        }

        // 设置加载状态
        if (!paginationState.value[sessionId]) {
            paginationState.value[sessionId] = {
                currentPage: 1,
                hasMore: false,
                isLoading: false,
                total: 0,
                totalPages: 0,
            }
        }

        paginationState.value[sessionId].isLoading = true

        try {
            const response = await sessionApi.getSessionDetail(sessionId, { page, limit })
            if (response.status === 0) {
                const data = response.data
                // 更新分页状态
                paginationState.value[sessionId] = {
                    currentPage: data.pagination.page,
                    hasMore: data.pagination.hasNext,
                    isLoading: false,
                    total: data.pagination.total,
                    totalPages: data.pagination.total_pages,
                }

                if (append && sessionDetail.value && sessionDetail.value.chat_records) {
                    // 追加模式：将新数据追加到现有数据
                    sessionDetail.value.chat_records = [
                        ...sessionDetail.value.chat_records,
                        ...data.chat_records,
                    ]
                } else {
                    // 非追加模式：替换数据
                    sessionDetail.value = data
                }

                return sessionDetail.value
            } else {
                paginationState.value[sessionId].isLoading = false
                ElMessage.error(response.message || '获取会话详情失败')
                return null
            }
        } catch (error) {
            paginationState.value[sessionId].isLoading = false
            console.error('获取会话详情失败:', error)
            ElMessage.error('获取会话详情失败，请稍后重试')
            return null
        }
    }

    /**
     * 加载更多聊天记录
     * @param {string} sessionId - 会话ID
     */
    const loadMoreMessages = async (sessionId) => {
        const pagination = paginationState.value[sessionId]
        if (!pagination || !pagination.hasMore || pagination.isLoading) {
            return null
        }

        const nextPage = pagination.currentPage + 1
        return await loadSessionDetail(sessionId, {
            page: nextPage,
            limit: 20,
            append: true,
        })
    }

    /**
     * 重置会话分页状态
     * @param {string} sessionId - 会话ID
     */
    const resetPaginationState = (sessionId) => {
        if (paginationState.value[sessionId]) {
            paginationState.value[sessionId] = {
                currentPage: 1,
                hasMore: false,
                isLoading: false,
                total: 0,
                totalPages: 0,
            }
        }
    }

    /**
     * 保存模块选中状态到本地存储
     */
    const saveModuleSelectedStates = () => {
        const selectedStates = {}
        Object.keys(moduleCache.value).forEach((moduleType) => {
            if (moduleCache.value[moduleType].selectedSessionId) {
                selectedStates[moduleType] = moduleCache.value[moduleType].selectedSessionId
            }
        })

        storageUtil.set('moduleSelectedStates', selectedStates)
    }

    /**
     * 从本地存储加载模块选中状态
     * 只加载当前模块的选中状态，忽略其他模块
     */
    const loadModuleSelectedStates = () => {
        const savedStates = storageUtil.get('moduleSelectedStates', {})

        // 确保所有模块缓存存在
        Object.keys(savedStates).forEach((moduleType) => {
            if (!moduleCache.value[moduleType]) {
                moduleCache.value[moduleType] = {
                    sessions: [],
                    lastUpdate: null,
                    selectedSessionId: '',
                }
            }
        })

        // 只设置当前模块的选中状态
        if (savedStates[currentModule.value]) {
            moduleCache.value[currentModule.value].selectedSessionId =
                savedStates[currentModule.value]
        } else {
            // 如果本地存储中没有当前模块的ID，确保清空该模块的选中ID
            moduleCache.value[currentModule.value].selectedSessionId = ''
        }
    }

    /**
     * 清除模块选中状态
     */
    const clearModuleSelectedStates = () => {
        storageUtil.remove('moduleSelectedStates')
    }

    /**
     * 初始化会话状态
     * @param {string} moduleType - 模块类型，默认为 CHAT
     */
    const initializeSession = async (moduleType = 'CHAT') => {
        // 如果已经初始化过，直接返回
        if (isInitialized.value && currentModule.value === moduleType) {
            return
        }

        // 设置当前模块
        currentModule.value = moduleType

        // 先加载模块选中状态
        loadModuleSelectedStates()

        // 然后加载会话列表
        await loadSessionList({ type: moduleType })

        // 验证当前选中会话ID是否仍然有效
        const selectedId = moduleCache.value[currentModule.value].selectedSessionId
        if (selectedId && !sessionList.value.find((session) => session.session_id === selectedId)) {
            // 如果当前选中会话ID无效，选中第一个会话
            if (sessionList.value.length > 0) {
                const firstSessionId = sessionList.value[0].session_id
                moduleCache.value[currentModule.value].selectedSessionId = firstSessionId
                // 保存到本地存储
                saveModuleSelectedStates()
            } else {
                moduleCache.value[currentModule.value].selectedSessionId = ''
                // 保存到本地存储
                saveModuleSelectedStates()
            }
        }

        // 标记为已初始化
        isInitialized.value = true
    }

    /**
     * 重置会话状态
     */
    const resetSession = () => {
        sessionList.value = []
        sessionDetail.value = null
        clearModuleSelectedStates()
        // 重置所有模块的选中状态
        Object.keys(moduleCache.value).forEach((moduleType) => {
            moduleCache.value[moduleType].selectedSessionId = ''
        })
    }

    return {
        // State
        sessionList,
        isLoading,
        sessionDetail,
        paginationState,
        currentModule,
        moduleCache,
        isInitialized,

        // Getters
        currentSession,
        hasSessions,
        getPaginationState,
        currentModuleCache,
        currentModuleSelectedId,
        currentSessionId, // 兼容性

        // Actions
        switchModule,
        loadSessionList,
        createSession,
        updateSessionName,
        deleteSession,
        selectSession,
        loadSessionDetail,
        loadMoreMessages,
        resetPaginationState,
        saveModuleSelectedStates,
        loadModuleSelectedStates,
        clearModuleSelectedStates,
        initializeSession,
        resetSession,
        isValidSessionForModule,
    }
})
