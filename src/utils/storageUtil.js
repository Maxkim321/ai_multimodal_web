/**
 * 本地存储工具类
 * 提供简洁的localStorage操作功能
 */

export const storageUtil = {
    // 设置存储
    set: (key, value) => {
        try {
            localStorage.setItem(key, JSON.stringify(value))
            return true
        } catch (error) {
            console.error('存储失败:', error)
            return false
        }
    },

    // 获取存储
    get: (key, defaultValue = null) => {
        try {
            const item = localStorage.getItem(key)
            return item ? JSON.parse(item) : defaultValue
        } catch (error) {
            console.error('读取失败:', error)
            return defaultValue
        }
    },

    // 删除存储
    remove: (key) => {
        try {
            localStorage.removeItem(key)
            return true
        } catch (error) {
            console.error('删除失败:', error)
            return false
        }
    },

    // 清除所有项目存储
    // 注意：由于已去掉前缀，此方法会清除所有 localStorage（包括其他应用的数据）
    // 建议使用 remove 方法删除特定的键
    clear: () => {
        try {
            localStorage.clear()
            return true
        } catch (error) {
            console.error('清除失败:', error)
            return false
        }
    },

    // 检查是否存在
    exists: (key) => {
        return localStorage.getItem(key) !== null
    },
}

// 记住密码的简化实现
export const rememberPassword = {
    // 保存记住的数据
    save: (username, password, remember = true) => {
        if (remember && username) {
            storageUtil.set('rememberedUsername', username)
        }
    },

    // 获取记住的数据
    load: () => {
        return {
            username: storageUtil.get('rememberedUsername', ''),
            password: storageUtil.get('rememberedPassword', ''),
        }
    },

    // 清除记住的数据
    clear: () => {
        storageUtil.remove('rememberedUsername')
        storageUtil.remove('rememberedPassword')
    },

    // 检查是否有记住的数据
    hasRemembered: () => {
        return storageUtil.exists('rememberedUsername')
    },
}
