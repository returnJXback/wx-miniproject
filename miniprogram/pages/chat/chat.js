const app = getApp()
const api = require('../../utils/api')

Page({
  data: {
    mode: 'conversations',   // conversations: 会话列表, chat: 具体聊天
    conversations: [],       // 会话列表
    messages: [],            // 聊天记录
    inputText: '',           // 输入框内容
    toOpenid: '',            // 对方openid
    toName: '',              // 对方昵称
    myOpenid: '',            // 自己的openid（用于区分消息方向）
    loading: true
  },

  onLoad(options) {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) {
      wx.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.setData({ myOpenid: openid })

    if (options.openid) {
      // 带参数 → 进入具体聊天
      this.setData({
        mode: 'chat',
        toOpenid: options.openid,
        toName: decodeURIComponent(options.name || '')
      })
      wx.setNavigationBarTitle({ title: this.data.toName })
      this.loadMessages()
    } else {
      // 无参数 → TabBar 进入，显示会话列表
      this.setData({ mode: 'conversations' })
      this.loadConversations()
    }
  },

  onShow() {
    if (!this.data.myOpenid) return
    if (this.data.mode === 'conversations') {
      this.loadConversations()
    } else if (this.data.mode === 'chat' && this.data.toOpenid) {
      this.loadMessages()
    }
  },

  onPullDownRefresh() {
    const task = this.data.mode === 'conversations'
      ? this.loadConversations()
      : this.loadMessages()
    task.then(() => wx.stopPullDownRefresh())
  },

  // ============ 会话列表模式 ============

  async loadConversations() {
    const openid = this.data.myOpenid
    if (!openid) return

    this.setData({ loading: true })
    try {
      const res = await api.getConversations(openid)
      if (res.code === 0) {
        this.setData({ conversations: res.data || [] })
      }
    } catch (err) {
      console.error('加载会话列表失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  openConversation(e) {
    const openid = e.currentTarget.dataset.openid
    const name = e.currentTarget.dataset.name
    wx.navigateTo({
      url: '/pages/chat/chat?openid=' + openid + '&name=' + encodeURIComponent(name)
    })
  },

  // ============ 聊天模式 ============

  async loadMessages() {
    const openid = this.data.myOpenid
    if (!openid || !this.data.toOpenid) return

    try {
      const res = await api.getMessages(openid, this.data.toOpenid, 50)
      if (res.code === 0) {
        this.setData({ messages: res.data })
        // 滚动到底部
        setTimeout(() => {
          this.setData({ scrollToView: 'msg-bottom' })
        }, 100)
      }
    } catch (err) {
      console.error('加载消息失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value })
  },

  async sendMessage() {
    const text = this.data.inputText.trim()
    if (!text) return

    const openid = this.data.myOpenid
    if (!openid) return

    const newMsg = {
      content: text,
      type: 'text',
      from_openid: openid,
      created_at: new Date().toISOString()
    }

    const messages = [...this.data.messages, newMsg]
    this.setData({ messages, inputText: '' })

    setTimeout(() => {
      this.setData({ scrollToView: 'msg-bottom' })
    }, 50)

    try {
      await api.sendMessage(openid, this.data.toOpenid, text)
    } catch (err) {
      console.error('发送失败:', err)
      messages.pop()
      this.setData({ messages })
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  }
})
