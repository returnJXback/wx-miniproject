/**
 * ============================================
 * 个人资料页 (pages/profile/profile.js)
 * ============================================
 * 
 * 显示用户的个人资料（只读展示）。
 * 
 * 两种使用场景：
 * 1. 查看自己的资料（从TabBar"我的"进入）→ 显示"编辑"按钮
 * 2. 查看别人的资料（从首页推荐卡片点击进入）→ 显示"喜欢"按钮
 * 
 * ⚠️ 当前状态：JS逻辑已完成，但 WXML 只有占位符
 * 需要补充：资料展示UI（头像、基本信息、标签、简介）
 */

const app = getApp()
const api = require('../../utils/api')

Page({
  /**
   * data - 页面数据
   * - profile: 用户资料对象（nickName, age, city, occupation, tags 等）
   * - isOwn: 是否在查看自己的资料（控制显示"编辑"还是"喜欢"按钮）
   * - loading: 加载状态
   */
  data: {
    profile: null,    // 用户资料
    isOwn: false,     // 是否是自己的资料
    loading: true     // 加载状态
  },

  /**
   * onLoad - 页面加载时执行
   * 
   * @param {object} options - 页面参数
   *   options.id → 别人的openid（从首页推荐卡片点击进来时传入）
   * 
   * 判断逻辑：
   * - 有 options.id → 查看别人的资料
   * - 没有 options.id → 查看自己的资料
   */
  onLoad(options) {
    this.options = options
  },

  onShow() {
    if (this.options && this.options.openid) {
      wx.setNavigationBarTitle({ title: decodeURIComponent(this.options.name || '个人资料') })
      this.loadProfile(this.options.openid)
    } else {
      this.loadOwnProfile()
    }
  },

  /**
   * loadOwnProfile - 加载自己的资料
   * 
   * 从全局数据或本地缓存获取自己的openid
   * 设置 isOwn=true，界面会显示"编辑资料"按钮
   */
  async loadOwnProfile() {
    let openid = app.globalData.openid || wx.getStorageSync('openid')
    console.log('[profile] openid from cache:', openid)

    if (!openid) {
      this.setData({ loading: true })
      try {
        openid = await app.doLogin()
        console.log('[profile] login returned openid:', openid)
      } catch (e) {
        console.error('[profile] login failed:', e)
        this.setData({ loading: false })
        wx.showToast({ title: '登录失败，请重试', icon: 'none' })
        return
      }
    }

    this.setData({ isOwn: true, loading: true })
    try {
      console.log('[profile] fetching user info for:', openid)
      const res = await api.getUserInfo(openid)
      console.log('[profile] api response:', res)
      if (res.code === 0) {
        this.setData({ profile: res.data, tags: this.parseTags(res.data.tags) })
      } else {
        wx.showToast({ title: res.msg || '加载失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[profile] 加载资料失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * loadProfile - 加载别人的资料
   * 
   * @param {string} userId - 对方的openid
   * 
   * isOwn 保持 false，界面不会显示"编辑"按钮
   */
  async loadProfile(userId) {
    this.setData({ loading: true })
    try {
      const res = await api.getUserInfo(userId)
      if (res.code === 0) {
        this.setData({ profile: res.data, tags: this.parseTags(res.data.tags) })
      }
    } catch (err) {
      console.error('加载资料失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  parseTags(tagsStr) {
    if (!tagsStr) return []
    try {
      const arr = JSON.parse(tagsStr)
      return Array.isArray(arr) ? arr : []
    } catch (e) {
      return []
    }
  },

  /**
   * onEditProfile - 点击"编辑资料"按钮
   * 
   * 跳转到编辑页面，使用 navigateTo 保留当前页面
   * 编辑完成后可以用 navigateBack 返回
   */
  onEditProfile() {
    wx.navigateTo({ url: '/pages/edit-profile/edit-profile' })
  },

  async onLike(e) {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) return

    const targetOpenid = e.currentTarget.dataset.openid
    wx.showLoading({ title: '处理中...' })
    try {
      const res = await api.likeUser(openid, targetOpenid, 'like')
      wx.hideLoading()
      if (res.code === 0) {
        if (res.matched) {
          wx.showToast({ title: '匹配成功！', icon: 'success' })
        } else {
          wx.showToast({ title: '已喜欢', icon: 'success' })
        }
      } else {
        wx.showToast({ title: res.msg || '操作失败', icon: 'none' })
      }
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  }
})
