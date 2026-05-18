/**
 * ============================================
 * 聊天页 (pages/chat/chat.js)
 * ============================================
 * 
 * 和匹配的用户进行一对一聊天。
 * 
 * 核心功能：
 * 1. 加载与某用户的聊天记录
 * 2. 发送文字消息
 * 3. 乐观更新（发送后立即显示，不等后端确认）
 * 
 * ⚠️ 当前状态：JS逻辑已完成，但 WXML 只有占位符
 * 需要补充：聊天界面UI（消息气泡列表 + 底部输入框）
 * 
 * 数据流向：
 * 进入聊天页(带openid参数) → 加载历史消息 → 用户输入 → 发送 → 更新界面
 */

const app = getApp()
const api = require('../../utils/api')

Page({
  /**
   * data - 页面数据
   * - messages: 聊天消息数组，每项包含 content, type, from_openid, created_at
   * - inputText: 输入框中的文字
   * - toOpenid: 聊天对象的openid
   * - toName: 聊天对象的昵称（显示在导航栏标题）
   * - loading: 加载状态
   */
  data: {
    messages: [],       // 聊天记录
    inputText: '',      // 输入框内容
    toOpenid: '',       // 对方openid
    toName: '',         // 对方昵称
    loading: true       // 是否正在加载
  },

  /**
   * onLoad - 页面加载时执行
   * 
   * @param {object} options - 页面参数
   *   options.openid → 从匹配页传过来的对方openid
   *   options.name → 对方昵称（URL编码过的）
   * 
   * 页面跳转方式：
   *   wx.navigateTo({ url: '/pages/chat/chat?openid=xxx&name=xxx' })
   *   参数会出现在 options 对象中
   */
  onLoad(options) {
    if (options.openid) {
      // decodeURIComponent: 将URL编码的中文还原（如 %E5%BC%A0%E4%B8%89 → 张三）
      this.setData({ toOpenid: options.openid, toName: decodeURIComponent(options.name || '') })
      // 把对方昵称设为导航栏标题
      wx.setNavigationBarTitle({ title: this.data.toName })
      this.loadMessages()
    }
  },

  /**
   * loadMessages - 加载与对方的聊天记录
   * 
   * 调用 GET /api/messages 接口
   * 返回按时间排序的消息列表
   */
  async loadMessages() {
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid || !this.data.toOpenid) return

    try {
      const res = await api.getMessages(openid, this.data.toOpenid, 50)
      if (res.code === 0) {
        this.setData({ messages: res.data })
      }
    } catch (err) {
      console.error('加载消息失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * onInput - 输入框内容变化时触发
   * 
   * 每次按键都会触发，更新 inputText 数据
   * 
   * @param {object} e - 事件对象，e.detail.value 是输入框当前内容
   */
  onInput(e) {
    this.setData({ inputText: e.detail.value })
  },

  /**
   * sendMessage - 发送消息
   * 
   * 采用"乐观更新"策略：
   * 1. 先在界面上显示消息（不等后端确认）
   * 2. 再调用后端接口真正发送
   * 3. 如果发送失败，从界面移除该消息
   * 
   * 好处：用户感觉消息是"瞬间"发出去的，体验更好
   * 
   * 流程：
   * 1. 检查输入不为空
   * 2. 构造新消息对象，添加到 messages 数组
   * 3. 清空输入框
   * 4. 调用后端发送接口
   * 5. 失败时回滚（移除乐观添加的消息）
   */
  async sendMessage() {
    const text = this.data.inputText.trim()
    if (!text) return                    // 空消息不发送

    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) return

    // 1. 构造新消息对象（乐观更新）
    const newMsg = {
      content: text,
      type: 'text',                      // 消息类型：text/image/voice
      from_openid: openid,               // 发送者是自己
      created_at: new Date().toISOString()  // 当前时间
    }

    // 2. 立即显示在界面上
    // [...this.data.messages, newMsg] 是ES6展开语法，在原数组末尾添加新消息
    const messages = [...this.data.messages, newMsg]
    this.setData({ messages, inputText: '' })  // 清空输入框

    try {
      // 3. 调用后端真正发送
      await api.sendMessage(openid, this.data.toOpenid, text)
    } catch (err) {
      console.error('发送失败:', err)
      // 4. 发送失败，回滚：移除最后一条（即乐观添加的那条）
      messages.pop()
      this.setData({ messages })
      wx.showToast({ title: '发送失败', icon: 'none' })
    }
  }
})
