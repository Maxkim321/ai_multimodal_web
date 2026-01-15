/**
 * AI语音合成管理器（流式播放优化版）
 * 支持流式播放、缓存、断点续播等功能
 */

import { useAuthStore } from '@/stores/auth'

class AiVoiceManager {
    constructor() {
        this.currentItem = null // 当前播放项
        this.isPlaying = false // 是否正在播放
        this.isPaused = false // 是否暂停
        this.currentAudio = null // 当前音频对象
        this.audioCache = new Map() // 音频URL缓存
        this.pausedTime = 0 // 暂停时的播放时间
        this.maxCacheSize = 10 // 最大缓存数量
    }

    /**
     * 生成缓存键
     * @param {string} text - 文本内容
     */
    generateCacheKey(text) {
        const cleanText = this.preprocessText(text)
        // 使用简单的hash生成缓存键
        let hash = 0
        for (let i = 0; i < cleanText.length; i++) {
            const char = cleanText.charCodeAt(i)
            hash = (hash << 5) - hash + char
            hash = hash & hash
        }
        return `audio_${Math.abs(hash)}`
    }

    /**
     * 预处理文本，去除Markdown语法
     * @param {string} text - 原始文本
     */
    preprocessText(text) {
        if (!text || typeof text !== 'string') {
            return ''
        }

        let cleanText = text
            // 去除代码块
            .replace(/```[\s\S]*?```/g, '')
            // 去除行内代码
            .replace(/`([^`]+)`/g, '$1')
            // 去除标题标记
            .replace(/^#{1,6}\s+/gm, '')
            // 去除粗体和斜体
            .replace(/\*\*([^*]+)\*\*/g, '$1')
            .replace(/\*([^*]+)\*/g, '$1')
            .replace(/__([^_]+)__/g, '$1')
            .replace(/_([^_]+)_/g, '$1')
            // 去除链接，保留文本
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            // 去除图片
            .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
            // 去除引用
            .replace(/^>\s*/gm, '')
            // 去除列表标记
            .replace(/^[\s]*[-*+]\s+/gm, '')
            .replace(/^[\s]*\d+\.\s+/gm, '')
            // 去除表格分隔符
            .replace(/\|/g, ' ')
            // 去除HTML标签
            .replace(/<[^>]*>/g, '')
            // 清理多余空白
            .replace(/\n{2,}/g, '\n')
            .replace(/\s{2,}/g, ' ')
            .trim()

        // 限制长度
        if (cleanText.length > 1000) {
            cleanText = cleanText.substring(0, 1000) + '...'
        }

        return cleanText
    }

    /**
     * 构建音频流URL
     * @param {string} text - 文本内容
     */
    buildStreamUrl(text) {
        const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
        const params = new URLSearchParams({
            text: this.preprocessText(text),
            encoding: 'mp3',
            speed_ratio: 1.2,
            volume_ratio: 1.0,
        })
        return `${baseURL}/api/v1/ai/speech-synthesis?${params.toString()}`
    }

    /**
     * 播放语音（核心方法）
     * @param {Object} item - 消息对象
     * @param {string} item.content - 消息内容
     */
    async playVoice(item) {
        try {
            // 如果是同一项
            if (this.currentItem === item) {
                if (this.isPlaying) {
                    // 正在播放 -> 暂停
                    this.pauseVoice()
                    return
                } else if (this.isPaused) {
                    // 已暂停 -> 恢复
                    this.resumeVoice()
                    return
                }
            }

            // 停止当前播放（切换到不同项目）
            if (this.isPlaying || this.isPaused) {
                this.stopVoice()
            }

            this.currentItem = item
            this.isPlaying = true
            this.isPaused = false
            this.pausedTime = 0

            const cacheKey = this.generateCacheKey(item.content)

            // 检查缓存
            if (this.audioCache.has(cacheKey)) {
                const audioUrl = this.audioCache.get(cacheKey)
                await this.playFromUrl(audioUrl)
                return
            }

            // 🔥 关键：直接使用流式URL，让浏览器处理流式加载
            const streamUrl = this.buildStreamUrl(item.content)
            await this.playFromUrl(streamUrl)
        } catch (error) {
            this.handlePlayEnd()
            throw error
        }
    }

    /**
     * 从URL播放音频（流式播放）
     * @param {string} audioUrl - 音频URL（API URL或缓存的blob URL）
     */
    async playFromUrl(audioUrl) {
        return new Promise((resolve, reject) => {
            // 创建Audio对象，设置为流式加载
            this.currentAudio = new Audio()
            this.currentAudio.preload = 'auto'
            this.currentAudio.crossOrigin = 'use-credentials'
            this.currentAudio.src = audioUrl

            let playStarted = false

            // 播放尝试函数
            const tryPlay = async () => {
                if (playStarted) return
                try {
                    await this.currentAudio.play()
                    playStarted = true
                    resolve()
                } catch (error) {
                    setTimeout(tryPlay, 50)
                }
            }

            // 可以播放时立即开始
            this.currentAudio.addEventListener('canplay', tryPlay, { once: true })

            // 播放结束处理
            this.currentAudio.addEventListener(
                'ended',
                () => {
                    this.handlePlayEnd()
                },
                { once: true }
            )

            // 播放错误处理
            this.currentAudio.addEventListener(
                'error',
                () => {
                    this.handlePlayEnd()
                    reject(new Error('音频播放失败'))
                },
                { once: true }
            )

            // 开始加载
            this.currentAudio.load()

            // 超时保护（2秒后强制播放）
            setTimeout(() => {
                if (this.isPlaying && this.currentAudio.paused && !playStarted) {
                    tryPlay()
                }
            }, 2000)
        })
    }

    /**
     * 暂停播放
     */
    pauseVoice() {
        if (this.currentAudio && this.isPlaying && !this.isPaused) {
            this.pausedTime = this.currentAudio.currentTime
            this.currentAudio.pause()
            this.isPlaying = false
            this.isPaused = true
        }
    }

    /**
     * 恢复播放
     */
    resumeVoice() {
        if (this.currentAudio && this.isPaused) {
            this.currentAudio.currentTime = this.pausedTime
            this.currentAudio
                .play()
                .then(() => {
                    this.isPlaying = true
                    this.isPaused = false
                })
                .catch(() => {
                    this.handlePlayEnd()
                })
        }
    }

    /**
     * 停止播放
     */
    stopVoice() {
        if (this.currentAudio) {
            this.currentAudio.pause()
            this.currentAudio.currentTime = 0
            this.currentAudio = null
        }
        this.pausedTime = 0
        this.handlePlayEnd()
    }

    /**
     * 处理播放结束
     */
    handlePlayEnd() {
        this.isPlaying = false
        this.isPaused = false
        this.currentItem = null
        this.pausedTime = 0
    }

    /**
     * 获取播放状态
     * @param {Object} item - 消息对象
     * @returns {string} 'playing' | 'paused' | 'idle'
     */
    getPlayStatus(item) {
        if (this.currentItem === item) {
            if (this.isPaused) return 'paused'
            if (this.isPlaying) return 'playing'
        }
        return 'idle'
    }

    /**
     * 清理所有缓存
     */
    clearCache() {
        this.audioCache.forEach((url) => URL.revokeObjectURL(url))
        this.audioCache.clear()
    }

    /**
     * 停止所有播放
     */
    stopAll() {
        this.stopVoice()
    }

    /**
     * 检查是否支持
     */
    isSupported() {
        return typeof Audio !== 'undefined' && typeof fetch !== 'undefined'
    }
}

// 创建全局单例
const aiVoiceManager = new AiVoiceManager()

export default aiVoiceManager
