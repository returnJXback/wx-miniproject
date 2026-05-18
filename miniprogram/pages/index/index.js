/**
 * ============================================
 * 首页推荐列表 (pages/index/index.js)
 * ============================================
 * 
 * 登录后进入的主页面，展示系统推荐的用户列表。
 * 
 * 核心功能：
 * 1. 加载推荐用户列表（后端根据标签、同城、活跃度智能排序）
 * 2. 左滑/不喜欢、右滑/喜欢的操作
 * 3. 互相喜欢时弹出"匹配成功"提示
 * 4. 下拉刷新、点击查看详情
 * 
 * 数据流向：
 * 页面加载 → 调用 api.getRecommendList() → 后端返回用户列表 → 渲染到界面
 * 点击喜欢 → 调用 api.likeUser() → 后端判断是否互相喜欢 → 更新界面
 */

const app = getApp()
const api = require('../../utils/api')

Page({
  /**
   * data - 页面数据
   * - recommendList: 推荐用户列表数组，每项包含昵称、头像、年龄、城市、标签等
   * - loading: 加载状态，控制加载提示的显示
   */
  data: {
    recommendList: [],   // 推荐用户列表
    loading: true        // 初始为true，表示正在加载
  },

  /**
   * onLoad - 页面加载时执行（只执行一次）
   * 
   * 检查登录状态，未登录则跳转登录页
   */
  onLoad() {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) {
      // 首页是TabBar页面，不能用redirectTo，必须用reLaunch
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.loadRecommendList()
  },

  /**
   * onShow - 页面每次显示时执行
   * 
   * 每次回到首页都刷新推荐列表（可能有新用户加入）
   */
  onShow() {
    if (app.globalData.openid) {
      this.loadRecommendList()
    }
  },

  /**
   * onPullDownRefresh - 下拉刷新时执行
   * 
   * 用户下拉页面时，重新加载推荐列表
   * 加载完成后调用 wx.stopPullDownRefresh() 关闭刷新动画
   */
  onPullDownRefresh() {
    this.loadRecommendList().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  /**
   * loadRecommendList - 加载推荐用户列表
   * 
   * 这是最核心的方法，从后端获取推荐用户数据
   * 
   * 流程：
   * 1. 获取当前用户的openid
   * 2. 调用后端 GET /api/recommend 接口
   * 3. 解析返回的用户数据（tags字段是JSON字符串，需要解析为数组）
   * 4. 更新页面数据，界面自动刷新
   * 
   * @returns {Promise} 加载完成的Promise
   */
  async loadRecommendList() {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) {
      this.setData({ loading: false, recommendList: [] })
      console.log('未登录，无法加载推荐列表')
      return
    }

    this.setData({ loading: true })
    try {
      const res = await api.getRecommendList(openid, 10)
      console.log('推荐列表返回:', res)
      if (res.code === 0) {
        // 后端 tags 字段存的是 JSON 字符串（如 '["摄影","旅行"]'）
        // 前端需要解析成真正的数组才能在WXML中用 wx:for 遍历
        const list = res.data.map(item => {
          if (typeof item.tags === 'string') {
            try {
              item.tags = JSON.parse(item.tags)
            } catch (e) {
              item.tags = []   // 解析失败，设为空数组
            }
          }
          return item
        })
        this.setData({ recommendList: list })
      } else {
        wx.showToast({ title: res.msg || '加载失败', icon: 'none' })
      }
    } catch (err) {
      console.error('加载推荐列表失败:', err)
      wx.showToast({ title: '网络错误', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * refreshList - 点击"换一批"时刷新列表
   * 直接调用 loadRecommendList 重新获取数据
   */
  refreshList() {
    this.loadRecommendList()
  },

  /**
   * onLike - 点击❤️喜欢按钮
   * 
   * @param {object} e - 事件对象
   *   e.currentTarget.dataset.openid → 被喜欢用户的openid
   *   （dataset 是 WXML中 data-* 属性传过来的数据）
   * 
   * 流程：
   * 1. 获取目标用户的openid
   * 2. 调用后端 like 接口
   * 3. 如果 matched=true（互相喜欢），提示"匹配成功"
   * 4. 从列表中移除该用户（已经看过了，不需要再显示）
   */
  async onLike(e) {
    const openid = app.globalData.openid
    const targetOpenid = e.currentTarget.dataset.openid   // 从按钮的data-openid属性获取
    console.log('喜欢:', openid, '->', targetOpenid)
    if (!openid || !targetOpenid) return

    try {
      const res = await api.likeUser(openid, targetOpenid, 'like')
      if (res.matched) {
        // 互相喜欢！匹配成功，可以开始聊天了
        wx.showToast({ title: '匹配成功！可以聊天了', icon: 'none' })
      } else {
        wx.showToast({ title: '已喜欢', icon: 'success' })
      }
      // 从列表中移除已操作的用户（filter 返回不包含该用户的新数组）
      const list = this.data.recommendList.filter(u => u.openid !== targetOpenid)
      this.setData({ recommendList: list })
    } catch (err) {
      console.error('操作失败:', err)
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  /**
   * onDislike - 点击✕不喜欢按钮
   * 
   * 和 onLike 类似，但 action 是 'dislike'
   * 不会出现匹配成功的情况
   */
  async onDislike(e) {
    const openid = app.globalData.openid
    const targetOpenid = e.currentTarget.dataset.openid
    console.log('不喜欢:', openid, '->', targetOpenid)
    if (!openid || !targetOpenid) return

    try {
      await api.likeUser(openid, targetOpenid, 'dislike')
      wx.showToast({ title: '已跳过', icon: 'none' })
      const list = this.data.recommendList.filter(u => u.openid !== targetOpenid)
      this.setData({ recommendList: list })
    } catch (err) {
      console.error('操作失败:', err)
      wx.showToast({ title: '操作失败', icon: 'none' })
    }
  },

  /**
   * viewDetail - 点击用户卡片，查看详细资料
   * 
   * 跳转到 profile 页面，通过 URL 参数传递目标用户的 openid
   * navigateTo 会保留当前页面，用户可以返回
   */
  viewDetail(e) {
    const openid = e.currentTarget.dataset.openid
    wx.navigateTo({ url: '/pages/detail/detail?openid=' + openid })
  },

  /**
   * goSearch - 点击搜索栏
   * TODO: 搜索功能未实现
   */
  goSearch() {
    wx.showToast({ title: '搜索功能开发中', icon: 'none' })
  }
})
