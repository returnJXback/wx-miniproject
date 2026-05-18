/**
 * ============================================
 * 心动缘 - 小程序入口文件 (app.js)
 * ============================================
 * 
 * 这是整个微信小程序的入口文件，在小程序启动时最先执行。
 * 主要职责：
 * 1. 初始化全局数据（如用户openid）
 * 2. 提供微信登录方法 doLogin()
 * 3. 检查登录状态
 * 
 * 关键概念：
 * - App() 是微信小程序的注册函数，全局只调用一次
 * - globalData 是全局共享数据，所有页面都能通过 getApp() 访问
 * - openid 是微信用户的唯一标识，后端用它在数据库中识别用户
 */

// 引入API工具模块，用于调用后端接口
const api = require('./utils/api')

// 注册小程序实例
App({
  /**
   * onLaunch - 小程序启动时自动执行的生命周期函数
   * 类似于网页的 window.onload
   */
  onLaunch() {
    console.log('心动缘小程序启动')
  },

  /**
   * doLogin - 微信登录核心方法
   * 
   * 登录流程（3步）：
   * 1. 调用 wx.login() 获取临时登录凭证 code
   * 2. 把 code 发送给我们的后端服务器
   * 3. 后端用 code 向微信服务器换取 openid（用户的唯一ID）
   * 
   * @returns {Promise<string>} 返回用户的 openid
   * 
   * 注意事项：
   * - wx.login() 获取的 code 只能用一次，5分钟内过期
   * - openid 不能直接发给前端，必须由后端通过 code 换取
   * - 目前后端用的是 mock 方式（开发环境），上线后需对接微信正式接口
   */
  doLogin() {
    return new Promise((resolve, reject) => {
      // 先检查本地缓存，避免重复登录
      const cachedOpenid = wx.getStorageSync('openid')
      if (cachedOpenid) {
        this.globalData.openid = cachedOpenid
        resolve(cachedOpenid)
        return
      }

      wx.login({
        success: (loginRes) => {
          if (loginRes.code) {
            // 调用后端接口，用 code 换 openid
            api.login(loginRes.code, { nickName: '微信用户' })
              .then(res => {
                if (res.code === 0) {
                  const openid = res.data.openid
                  wx.setStorageSync('openid', openid)
                  this.globalData.openid = openid
                  resolve(openid)
                } else {
                  reject(new Error(res.msg || '登录失败'))
                }
              })
              .catch(err => {
                console.error('登录接口调用失败，使用开发模式fallback:', err)
                // 开发环境 fallback：后端不可达时，用本地生成的 openid
                const devOpenid = 'dev_user_' + Date.now()
                wx.setStorageSync('openid', devOpenid)
                this.globalData.openid = devOpenid
                resolve(devOpenid)
              })
          } else {
            reject(new Error('wx.login 失败'))
          }
        },
        fail: reject
      })
    })
  },

  /**
   * checkLoginStatus - 检查用户是否已登录
   * 
   * @returns {boolean} true=已登录，false=未登录（会自动跳转到登录页）
   * 
   * 使用场景：页面加载时调用，确保用户必须先登录才能使用
   */
  checkLoginStatus() {
    const openid = wx.getStorageSync('openid')
    if (!openid) {
      // 未登录，跳转到登录页
      wx.redirectTo({ url: '/pages/login/login' })
      return false
    }
    this.globalData.openid = openid
    return true
  },

  /**
   * globalData - 全局共享数据
   * 
   * 所有页面都可以通过 getApp().globalData 访问这些数据
   * - userInfo: 用户详细信息（昵称、头像等）
   * - openid: 用户唯一标识，整个App最核心的数据
   */
  globalData: {
    userInfo: null,   // 用户详细信息对象
    openid: null      // 用户唯一标识，后端识别用户的key
  }
})
