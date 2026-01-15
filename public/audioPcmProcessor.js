/**
 * AudioWorklet 处理器模块
 * 将 Float32Array 格式的音频数据实时转换为 Int16 PCM 格式
 * 通过 Transferable 对象快速传送给主线程
 */

class AudioPcmProcessor extends AudioWorkletProcessor {
    constructor() {
        super()
        this.bufferSize = 4096
        this.buffer = new Float32Array(this.bufferSize)
        this.bufferIndex = 0
    }

    process(inputs, outputs, parameters) {
        const input = inputs[0]

        if (input.length > 0) {
            const inputChannel = input[0]

            // 将输入数据添加到缓冲区
            for (let i = 0; i < inputChannel.length; i++) {
                this.buffer[this.bufferIndex] = inputChannel[i]
                this.bufferIndex++

                // 当缓冲区满时，处理并发送数据
                if (this.bufferIndex >= this.bufferSize) {
                    this.processAndSendPcm()
                    this.bufferIndex = 0
                }
            }
        }

        return true
    }

    /**
     * 处理音频数据并转换为 PCM 格式
     */
    processAndSendPcm() {
        try {
            // 将 Float32Array 转换为 Int16Array (PCM格式)
            const pcmData = new Int16Array(this.buffer.length)

            for (let i = 0; i < this.buffer.length; i++) {
                // 将浮点数范围 [-1, 1] 转换为 16位整数范围 [-32768, 32767]
                const sample = Math.max(-1, Math.min(1, this.buffer[i]))
                pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
            }

            // 通过 Transferable 对象发送 PCM 数据
            this.port.postMessage(
                {
                    type: 'pcmData',
                    data: pcmData.buffer,
                    length: pcmData.length,
                    timestamp: currentTime,
                },
                [pcmData.buffer]
            )
        } catch (error) {
            console.error('PCM 处理错误:', error)
            this.port.postMessage({
                type: 'error',
                error: error.message,
            })
        }
    }
}

// 注册 AudioWorklet 处理器
registerProcessor('audio-pcm-processor', AudioPcmProcessor)
