/**
 * ============================================
 * 登录页 (pages/login/login.js)
 * ============================================
 * 
 * 这是用户打开小程序后看到的第一个页面。
 * 主要功能：
 * 1. 微信一键登录
 * 2. 用户协议/隐私政策勾选
 * 3. 登录成功后跳转首页
 * 
 * 页面生命周期：
 * onLoad → 页面加载（只执行一次）
 * onShow → 页面显示（每次都执行）
 */

// getApp() 获取小程序全局实例，用于访问 globalData 等全局数据
const app = getApp()
// 引入API工具，用于调用后端接口
const api = require('../../utils/api')

Page({
  /**
   * data - 页面的数据模型
   * 
   * WXML 中通过 {{变量名}} 来绑定这些数据
   * 调用 this.setData({ key: value }) 可以更新界面
   */
  data: {
    agreed: false,   // 是否同意用户协议，默认未勾选
    loading: false   // 是否正在登录中，用于控制按钮状态和加载提示
  },

  /**
   * onLoad - 页面加载时执行
   * 
   * 检查用户是否已经登录过（本地有缓存的openid）
   * 如果已登录，直接跳转到首页，无需重复登录
   */
  onLoad() {
    const openid = wx.getStorageSync('openid')
    if (openid) {
      app.globalData.openid = openid
      // switchTab 用于跳转到 TabBar 页面（首页、匹配、消息、我的）
      wx.switchTab({ url: '/pages/index/index' })
    }
  },

  /**
   * onAgreementChange - 用户勾选/取消协议时触发
   * 
   * checkbox-group 的 change 事件会返回选中的值列表
   * 如果列表中包含 'agree'，说明用户勾选了
   * 
   * @param {object} e - 事件对象，e.detail.value 是选中的值数组
   */
  onAgreementChange(e) {
    this.setData({ agreed: e.detail.value.includes('agree') })
  },

  /**
   * onLogin - 点击"微信一键登录"按钮时触发
   * 
   * 登录流程：
   * 1. 检查是否勾选协议
   * 2. 调用 app.doLogin() 执行微信登录
   * 3. 登录成功后跳转首页
   * 
   * async/await 是处理异步操作的语法，让代码更易读
   * 相当于 Promise.then() 的简化写法
   */
  async onLogin() {
    // 未勾选协议，提示用户
    if (!this.data.agreed) {
      wx.showToast({ title: '请先同意用户协议', icon: 'none' })
      return
    }

    // 设置加载状态，按钮变为"登录中..."，防止重复点击
    this.setData({ loading: true })
    wx.showLoading({ title: '登录中...' })

    try {
      // 调用全局登录方法
      const openid = await app.doLogin()
      wx.hideLoading()
      wx.showToast({ title: '登录成功', icon: 'success' })

      // 延迟1秒后跳转，让用户看到"登录成功"的提示
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' })
      }, 1000)
    } catch (err) {
      wx.hideLoading()
      console.error('登录失败:', err)
      wx.showToast({ title: '登录失败，请重试', icon: 'none' })
    } finally {
      // 无论成功失败，都恢复按钮状态
      this.setData({ loading: false })
    }
  },

  /**
   * showUserAgreement - 点击"用户协议"链接
   * TODO: 需要创建协议页面
   */
  showUserAgreement() {
    wx.showToast({ title: '用户协议页面开发中', icon: 'none' })
  },

  /**
   * showPrivacyPolicy - 点击"隐私政策"链接
   * TODO: 需要创建隐私政策页面
   */
  showPrivacyPolicy() {
    wx.showToast({ title: '隐私政策页面开发中', icon: 'none' })
  }
})
