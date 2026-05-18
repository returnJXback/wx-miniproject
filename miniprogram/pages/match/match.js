/**
 * ============================================
 * 匹配页 (pages/match/match.js)
 * ============================================
 * 
 * 显示所有和你"互相喜欢"的用户列表。
 * 只有双方都点了❤️，才会出现在这里。
 * 
 * 核心功能：
 * 1. 加载互相匹配的用户列表
 * 2. 点击匹配用户进入聊天页面
 * 
 * ⚠️ 当前状态：JS逻辑已完成，但 WXML 只有占位符
 * 需要补充：匹配列表UI（类似首页的用户卡片列表）
 */

const app = getApp()
const api = require('../../utils/api')

Page({
  /**
   * data - 页面数据
   * - matchList: 互相匹配的用户数组
   *   每项包含：openid, nickName, avatarUrl, matched_at 等
   * - loading: 加载状态
   */
  data: {
    matchList: [],    // 匹配用户列表
    loading: true     // 是否正在加载
  },

  /**
   * onLoad - 页面加载时获取匹配列表
   */
  onLoad() {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) {
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.loadMatchList()
  },

  /**
   * onShow - 每次显示页面时刷新
   *
   * 场景：用户在首页点了喜欢，回来匹配页需要更新列表
   */
  onShow() {
    if (app.globalData.openid || wx.getStorageSync('openid')) {
      this.loadMatchList()
    }
  },

  /**
   * onPullDownRefresh - 下拉刷新匹配列表
   */
  onPullDownRefresh() {
    this.loadMatchList().then(() => wx.stopPullDownRefresh())
  },

  /**
   * loadMatchList - 从后端获取互相匹配的用户列表
   * 
   * 调用 GET /api/matches 接口
   * 返回所有和你互相喜欢的用户
   * 
   * 流程和首页的 loadRecommendList 类似
   */
  async loadMatchList() {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) {
      this.setData({ loading: false })
      return
    }

    this.setData({ loading: true })
    try {
      const res = await api.getMatchList(openid)
      if (res.code === 0) {
        this.setData({ matchList: res.data })
      } else {
        wx.showToast({ title: res.msg || '加载失败', icon: 'none' })
      }
    } catch (err) {
      console.error('加载匹配列表失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * openChat - 点击匹配用户，进入聊天页面
   * 
   * @param {object} e - 事件对象
   *   e.currentTarget.dataset.openid → 对方的openid
   *   e.currentTarget.dataset.name → 对方的昵称
   * 
   * 通过 URL 参数传递对方信息给聊天页：
   *   /pages/chat/chat?openid=xxx&name=xxx
   * 
   * encodeURIComponent: 对昵称进行URL编码，防止中文乱码
   * 聊天页用 decodeURIComponent 解码还原
   */
  openChat(e) {
    const openid = e.currentTarget.dataset.openid
    const nickName = e.currentTarget.dataset.name
    wx.navigateTo({
      url: '/pages/chat/chat?openid=' + openid + '&name=' + encodeURIComponent(nickName)
    })
  }
})
