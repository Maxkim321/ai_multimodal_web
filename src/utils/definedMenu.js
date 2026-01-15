// wangEditor 自定义菜单定义
import { Boot } from '@wangeditor/editor'

// 语音识别菜单
class VoiceReadingMenu {
    constructor() {
        this.title = '语音识别'
        this.tag = 'button'
        this.showDropPanel = false
        this.iconSvg = `<svg class="svg-icon" viewBox="0 0 20 20">
							<path d="M10.403,15.231v2.035h2.827c0.223,0,0.403,0.181,0.403,0.404c0,0.223-0.181,0.403-0.403,0.403H6.77c-0.223,0-0.404-0.181-0.404-0.403c0-0.224,0.181-0.404,0.404-0.404h2.826v-2.035C6.89,15.024,4.751,12.758,4.751,10c0-0.223,0.181-0.403,0.404-0.403S5.559,9.777,5.559,10c0,2.449,1.992,4.441,4.441,4.441c2.449,0,4.441-1.992,4.441-4.441c0-0.223,0.182-0.403,0.404-0.403s0.403,0.18,0.403,0.403C15.248,12.758,13.108,15.024,10.403,15.231 M13.026,4.953V10c0,1.669-1.357,3.027-3.027,3.027S6.972,11.669,6.972,10V4.953c0-1.669,1.358-3.028,3.028-3.028S13.026,3.284,13.026,4.953M12.221,4.953c0-1.225-0.996-2.22-2.221-2.22s-2.221,0.995-2.221,2.22V10c0,1.225,0.996,2.22,2.221,2.22s2.221-0.995,2.221-2.22V4.953z"></path>
						</svg>`
    }
    getValue() {
        return ''
    }
    isActive() {
        return false
    }
    isDisabled() {
        return false
    }
    exec() {
        // 触发语音识别事件
        const event = new CustomEvent('voiceReadingClick', {
            detail: { type: 'speech_recognition', action: 'start' },
        })
        document.dispatchEvent(event)
    }
}

// AI工具下拉菜单
class MyselectAiBar {
    constructor() {
        this.title = 'AI 工具'
        this.tag = 'button'
        this.showDropPanel = true
    }
    getValue() {
        return ''
    }
    isActive() {
        return false
    }
    isDisabled() {
        return false
    }
    exec() {} // 仅展示下拉面板
    getPanelContentElem() {
        const ul = document.createElement('ul')
        ul.className = 'w-e-panel-my-list'
        const items = [
            { label: 'AI 续写', value: 'continue' },
            { label: 'AI 总结', value: 'summary' },
            { label: 'AI 润色', value: 'polish' },
            { label: 'AI 翻译', value: 'translate' },
        ]
        items.forEach((item) => {
            const li = document.createElement('li')
            li.textContent = item.label
            li.addEventListener('click', () => {
                const event = new CustomEvent('askAiClick', {
                    detail: { value: item.value, type: 'toolbar' },
                })
                document.dispatchEvent(event)
            })
            ul.appendChild(li)
        })
        return ul
    }
}

// 菜单配置
const myselectAiConf = {
    key: 'myselectAiBar',
    factory() {
        return new MyselectAiBar()
    },
}

const voiceReadingConf = {
    key: 'voiceReadingMenu',
    factory() {
        return new VoiceReadingMenu()
    },
}

// 注册菜单（避免重复注册）
function registerMenusOnce() {
    if (globalThis.__aiMenusRegistered) return
    Boot.registerModule({ menus: [myselectAiConf, voiceReadingConf] })
    globalThis.__aiMenusRegistered = true
}

// AI工具管理器
export class AIToolManager {
    constructor() {
        this.editor = null
    }
    init(editor) {
        registerMenusOnce()
        this.editor = editor
    }
    destroy() {
        this.editor = null
    }
}
