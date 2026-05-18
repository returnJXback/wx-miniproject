const app = getApp()
const api = require('../../utils/api')

Page({
  data: {
    profile: null,
    tags: [],
    loading: true
  },

  onLoad(options) {
    if (options.openid) {
      wx.setNavigationBarTitle({ title: decodeURIComponent(options.name || '用户资料') })
      this.loadProfile(options.openid)
    }
  },

  async loadProfile(openid) {
    this.setData({ loading: true })
    try {
      const res = await api.getUserInfo(openid)
      if (res.code === 0) {
        this.setData({
          profile: res.data,
          tags: this.parseTags(res.data.tags)
        })
      } else {
        wx.showToast({ title: res.msg || '加载失败', icon: 'none' })
      }
    } catch (err) {
      console.error('加载资料失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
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

  async onLike(e) {
    const myOpenid = app.globalData.openid || wx.getStorageSync('openid')
    if (!myOpenid) {
      wx.showToast({ title: '请先登录', icon: 'none' })
      return
    }
    const targetOpenid = this.data.profile.openid
    wx.showLoading({ title: '处理中...' })
    try {
      const res = await api.likeUser(myOpenid, targetOpenid, 'like')
      wx.hideLoading()
      if (res.code === 0) {
        wx.showToast({ title: res.matched ? '匹配成功！' : '已喜欢', icon: 'success' })
      } else {
        wx.showToast({ title: res.msg || '操作失败', icon: 'none' })
      }
    } catch (err) {
      wx.hideLoading()
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  }
})
