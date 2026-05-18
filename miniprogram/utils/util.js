/**
 * ============================================
 * 心动缘 - 工具函数模块 (utils/util.js)
 * ============================================
 * 
 * 存放通用的工具函数，被多个页面复用。
 * 
 * 使用方式：
 *   const util = require('../../utils/util')
 *   const time = util.formatTime(new Date())
 */

/**
 * formatTime - 格式化时间为可读字符串
 * 
 * @param {Date} date - 日期对象
 * @returns {string} 格式如 "2026/04/20 21:30"
 * 
 * 示例：
 *   formatTime(new Date())  // "2026/04/20 21:30"
 */
function formatTime(date) {
  const year = date.getFullYear()
  const month = date.getMonth() + 1  // 月份从0开始，所以要+1
  const day = date.getDate()
  const hour = date.getHours()
  const minute = date.getMinutes()
  return [year, month, day].map(formatNumber).join('/') + ' ' + [hour, minute].map(formatNumber).join(':')
}

/**
 * formatNumber - 数字补零
 * 
 * 把个位数前面补0，例如 1 → "01", 12 → "12"
 * 
 * @param {number} n - 要格式化的数字
 * @returns {string} 补零后的字符串
 */
function formatNumber(n) {
  n = n.toString()
  return n[1] ? n : '0' + n
}

/**
 * calculateAge - 根据生日计算年龄
 * 
 * @param {string} birthday - 生日字符串，如 "1998-06-15"
 * @returns {number} 年龄（岁）
 * 
 * 注意：会考虑月份和日期，生日还没过就不加一岁
 */
function calculateAge(birthday) {
  const birth = new Date(birthday)
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  // 如果今年生日还没到，年龄减1
  if (now.getMonth() < birth.getMonth() || 
      (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) {
    age--
  }
  return age
}

/**
 * debounce - 防抖函数
 * 
 * 场景：用户快速连续点击按钮时，只执行最后一次操作
 * 例如：搜索框输入、保存按钮防重复提交
 * 
 * @param {Function} fn - 要执行的函数
 * @param {number} delay - 延迟时间（毫秒），默认500ms
 * @returns {Function} 包装后的函数
 * 
 * 使用示例：
 *   const debouncedSave = debounce(this.onSave, 800)
 *   // 用户连续点击时，只有最后一次点击后800ms才会真正执行
 */
function debounce(fn, delay = 500) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)    // 如果有正在等待的计时器，取消它
    timer = setTimeout(() => fn.apply(this, args), delay)  // 重新开始计时
  }
}

module.exports = {
  formatTime,
  calculateAge,
  debounce
}
