/**
 * 日期格式化工具函数
 * 提供统一的日期格式化功能，支持多种输入格式和自定义模板
 */

/**
 * @returns {string} 格式化后的日期字符串
 * @example
 *   formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
 *   formatDate('2023-12-25', 'YYYY年MM月DD日')
 *   formatDate(1703462400000, 'MM/DD/YYYY')
 */
export const formatDate = (date, template = 'YYYY-MM-DD') => {
    try {
        // 统一转换为Date对象
        let dateObj
        // 验证日期是否有效

        if (date instanceof Date) {
            dateObj = date
        } else {
            dateObj = new Date(date)
        }
        if (isNaN(dateObj.getTime())) {
            throw new Error('无效的日期参数')
        }

        // 提取时间单元并补零
        const year = dateObj.getFullYear()
        const month = String(dateObj.getMonth() + 1).padStart(2, '0')
        const day = String(dateObj.getDate()).padStart(2, '0')
        const hours = String(dateObj.getHours()).padStart(2, '0')
        const minutes = String(dateObj.getMinutes()).padStart(2, '0')
        const seconds = String(dateObj.getSeconds()).padStart(2, '0')
        const milliseconds = String(dateObj.getMilliseconds()).padStart(3, '0')

        // 按模板替换占位符
        return template
            .replace(/YYYY/g, year)
            .replace(/MM/g, month)
            .replace(/DD/g, day)
            .replace(/HH/g, hours)
            .replace(/mm/g, minutes)
            .replace(/ss/g, seconds)
            .replace(/SSS/g, milliseconds)
    } catch (error) {
        console.error('日期格式化失败:', error)
        return ''
    }
}
