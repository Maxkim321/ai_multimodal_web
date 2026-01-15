/**
 * 语音识别配置检查工具
 * 诊断服务配置和连接问题
 */
export class SpeechConfigChecker {
    constructor() {
        this.baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
    }

    // 检查后端服务状态
    async checkBackendService() {
        try {
            const response = await fetch(`${this.baseUrl}/health`)
            return {
                success: response.ok,
                message: response.ok ? '后端服务运行正常' : `后端服务响应异常: ${response.status}`,
                data: response.ok ? await response.json() : null,
            }
        } catch (error) {
            return {
                success: false,
                message: `无法连接到后端服务: ${error.message}`,
            }
        }
    }

    // 检查语音识别服务状态
    async checkSpeechService() {
        try {
            const response = await fetch(`${this.baseUrl}/api/v1/ai/speech-recognition`)
            return {
                success: response.ok,
                message: response.ok
                    ? '语音识别服务可用'
                    : `语音识别服务不可用: ${response.status} - ${await response.text()}`,
                data: response.ok ? await response.json() : null,
            }
        } catch (error) {
            return {
                success: false,
                message: `语音识别服务检查失败: ${error.message}`,
            }
        }
    }

    // 测试WebSocket连接
    async testWebSocketConnection() {
        return new Promise((resolve) => {
            try {
                const wsUrl = this.baseUrl.replace('http', 'ws')
                const ws = new WebSocket(
                    `${wsUrl}/api/v1/ai/speech-recognition?sampleRate=16000&model=bigmodel`
                )
                const timeout = setTimeout(() => {
                    ws.close()
                    resolve({ success: false, message: 'WebSocket 连接超时' })
                }, 5000)

                ws.onopen = () => {
                    clearTimeout(timeout)
                    ws.close()
                    resolve({ success: true, message: 'WebSocket 连接成功' })
                }

                ws.onerror = () => {
                    clearTimeout(timeout)
                    resolve({ success: false, message: 'WebSocket 连接错误' })
                }

                ws.onclose = (event) => {
                    clearTimeout(timeout)
                    if (event.code !== 1000) {
                        resolve({ success: false, message: `WebSocket 连接关闭: ${event.code}` })
                    }
                }
            } catch (error) {
                resolve({ success: false, message: `WebSocket 连接异常: ${error.message}` })
            }
        })
    }

    // 检查浏览器兼容性
    checkBrowserCompatibility() {
        const features = [
            { name: 'WebSocket', check: () => typeof WebSocket !== 'undefined' },
            {
                name: 'AudioContext',
                check: () =>
                    typeof AudioContext !== 'undefined' ||
                    typeof webkitAudioContext !== 'undefined',
            },
            {
                name: 'getUserMedia',
                check: () => navigator.mediaDevices && navigator.mediaDevices.getUserMedia,
            },
            { name: 'AudioWorklet', check: () => typeof AudioWorkletNode !== 'undefined' },
        ]

        return features.map((feature) => ({
            feature: feature.name,
            supported: feature.check(),
            message: feature.check() ? `${feature.name} 支持正常` : `浏览器不支持 ${feature.name}`,
        }))
    }

    // 执行完整配置检查
    async runFullCheck() {
        const results = {
            backend: await this.checkBackendService(),
            speechService: await this.checkSpeechService(),
            webSocket: await this.testWebSocketConnection(),
            browser: this.checkBrowserCompatibility(),
            overall: false,
        }

        // 计算总体状态
        results.overall =
            results.backend.success &&
            results.speechService.success &&
            results.webSocket.success &&
            results.browser.every((item) => item.supported)

        return results
    }

    // 生成诊断报告
    generateDiagnosticReport(results) {
        const sections = [
            { title: '📡 后端服务', result: results.backend },
            { title: '🎤 语音识别服务', result: results.speechService },
            { title: '🔌 WebSocket 连接', result: results.webSocket },
        ]

        const report = ['=== 语音识别配置诊断报告 ===\n']

        sections.forEach(({ title, result }) => {
            report.push(`${title}:`)
            report.push(`  状态: ${result.success ? '✅ 正常' : '❌ 异常'}`)
            report.push(`  信息: ${result.message}\n`)
        })

        // 浏览器兼容性
        report.push('🌐 浏览器兼容性:')
        results.browser.forEach((item) => {
            report.push(`  ${item.feature}: ${item.supported ? '✅ 支持' : '❌ 不支持'}`)
            report.push(`    ${item.message}`)
        })

        // 总体状态
        report.push('\n🎯 总体状态:')
        report.push(
            results.overall
                ? '✅ 所有检查通过，语音识别功能应该可以正常使用'
                : '❌ 存在问题，请根据上述信息进行修复'
        )

        // 建议
        if (!results.overall) {
            report.push('\n💡 建议:')
            if (!results.backend.success) report.push('  - 请确保后端服务正在运行 (npm start)')
            if (!results.speechService.success) {
                report.push('  - 请检查后端语音识别服务配置')
                report.push('  - 确保设置了 ARK_APP_ID 和 ARK_ACCESS_TOKEN 环境变量')
            }
            if (!results.webSocket.success) report.push('  - 请检查 WebSocket 连接配置')
            if (results.browser.some((item) => !item.supported)) {
                report.push('  - 请使用支持现代 Web API 的浏览器')
            }
        }

        return report.join('\n')
    }
}

// 导出默认实例
export default SpeechConfigChecker
