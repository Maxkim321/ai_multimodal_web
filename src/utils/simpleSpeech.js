/**
 * 语音识别工具类
 * 负责麦克风录音、音频处理、WebSocket通信
 */
export class SimpleSpeech {
    constructor(options = {}) {
        // 基础配置
        const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
        const wsUrl = baseUrl.replace('http', 'ws')
        this.serverUrl = options.serverUrl || `${wsUrl}/api/v1/ai/speech-recognition`
        this.sampleRate = options.sampleRate || 16000
        this.model = options.model || 'bigmodel'

        // 状态管理
        this.isRecording = false
        this.isConnected = false
        this.isReady = false

        // 音频组件
        this.audioContext = null
        this.audioSource = null
        this.audioStream = null
        this.workletNode = null
        this.ws = null

        // 事件回调
        this.onReady = options.onReady || (() => {})
        this.onPartial = options.onPartial || (() => {})
        this.onFinal = options.onFinal || (() => {})
        this.onError = options.onError || (() => {})
        this.onStatusChange = options.onStatusChange || (() => {})
    }

    // 连接WebSocket服务
    async connect() {
        try {
            const url = `${this.serverUrl}?sampleRate=${this.sampleRate}&model=${this.model}`
            this.ws = new WebSocket(url)

            this.ws.onopen = () => {
                this.isConnected = true
                this.onStatusChange('connected')
            }

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data)
                    this.handleMessage(data)
                } catch (error) {
                    this.onError('消息解析失败: ' + error.message)
                }
            }

            this.ws.onclose = () => {
                this.isConnected = false
                this.isReady = false
                this.onStatusChange('disconnected')
            }

            this.ws.onerror = () => {
                this.onError('WebSocket 连接错误')
            }
        } catch (error) {
            this.onError('连接失败: ' + error.message)
        }
    }

    /**
     * 处理来自语音识别 WebSocket 服务端的消息
     * @param {Object} data - 服务端发来的消息对象
     */
    handleMessage(data) {
        switch (data.type) {
            case 'ready':
                // 服务端已准备好，可开始识别
                this.isReady = true
                this.onReady()
                break

            case 'incremental_result':
                // 增量识别结果（中间结果），用于实时展示
                this.onPartial({
                    text: data.text,
                    words: data.words || [],
                    timestamp: data.timestamp,
                })
                break

            case 'final_result':
                // 最终识别结果（本次语音片段解析完成）
                this.onFinal({
                    text: data.text,
                    words: data.words || [],
                    timestamp: data.timestamp,
                })
                break

            case 'error':
                // 服务端主动推送的错误消息，做特殊提示
                let errorMessage = data.message
                if (data.message.includes('缺少语音识别服务配置')) {
                    // 针对服务端缺少配置的特殊错误提示
                    errorMessage =
                        '后端缺少语音识别服务配置，请设置 ARK_APP_ID 和 ARK_ACCESS_TOKEN 环境变量'
                } else if (data.message.includes('语音识别服务连接失败')) {
                    // 针对服务连接失败的特殊错误提示
                    errorMessage = '无法连接到火山引擎语音识别服务，请检查网络连接和配置'
                }
                this.onError(errorMessage)
                break

            case 'service_disconnected':
                // 服务端已断开或不可用
                this.isConnected = false
                this.isReady = false
                this.onStatusChange('disconnected')
                this.onError('语音识别服务已断开: ' + data.message)
                break
        }
    }

    // 开始录音
    async startRecording() {
        if (!this.isConnected || !this.isReady) {
            this.onError('请先连接到语音识别服务')
            return
        }

        try {
            // 获取麦克风权限
            this.audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: this.sampleRate,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            })

            // 创建音频上下文
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: this.sampleRate,
            })

            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume()
            }

            this.audioSource = this.audioContext.createMediaStreamSource(this.audioStream)

            // 尝试加载AudioWorklet，失败则使用ScriptProcessor
            try {
                await this.audioContext.audioWorklet.addModule('/audioPcmProcessor.js')
                this.workletNode = new AudioWorkletNode(this.audioContext, 'audio-pcm-processor')

                this.workletNode.port.onmessage = (event) => {
                    if (event.data.type === 'pcmData' && this.ws?.readyState === WebSocket.OPEN) {
                        this.ws.send(event.data.data)
                    } else if (event.data.type === 'error') {
                        this.onError('音频处理错误: ' + event.data.error)
                    }
                }

                this.audioSource.connect(this.workletNode)
            } catch (error) {
                this.createScriptProcessor()
                return
            }

            this.isRecording = true
        } catch (error) {
            this.onError('录音启动失败: ' + error.message)
        }
    }

    // ScriptProcessor降级方案
    createScriptProcessor() {
        const bufferSize = 4096
        this.scriptProcessor = this.audioContext.createScriptProcessor(bufferSize, 1, 1)

        this.scriptProcessor.onaudioprocess = (event) => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                const inputData = event.inputBuffer.getChannelData(0)

                // 转换为PCM格式
                const pcmData = new Int16Array(inputData.length)
                for (let i = 0; i < inputData.length; i++) {
                    const sample = Math.max(-1, Math.min(1, inputData[i]))
                    pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
                }

                this.ws.send(pcmData.buffer)
            }
        }

        this.audioSource.connect(this.scriptProcessor)
        this.scriptProcessor.connect(this.audioContext.destination)
        this.isRecording = true
    }

    // 停止录音
    stopRecording() {
        if (!this.isRecording) return

        // 断开音频节点
        if (this.workletNode) {
            this.workletNode.disconnect()
            this.workletNode = null
        }

        if (this.scriptProcessor) {
            this.scriptProcessor.disconnect()
            this.scriptProcessor = null
        }

        if (this.audioSource) {
            this.audioSource.disconnect()
            this.audioSource = null
        }

        // 关闭音频流
        if (this.audioStream) {
            this.audioStream.getTracks().forEach((track) => track.stop())
            this.audioStream = null
        }

        // 关闭音频上下文
        if (this.audioContext) {
            this.audioContext.close()
            this.audioContext = null
        }

        this.isRecording = false
    }

    // 断开连接
    disconnect() {
        if (this.isRecording) {
            this.stopRecording()
        }

        if (this.ws) {
            this.ws.close(1000, '用户主动断开')
            this.ws = null
        }

        this.isConnected = false
        this.isReady = false
        this.onStatusChange('disconnected')
    }
}

export default SimpleSpeech
