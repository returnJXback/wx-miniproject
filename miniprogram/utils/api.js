/**
 * ============================================
 * 心动缘 - API 工具模块 (utils/api.js)
 * ============================================
 * 
 * 这个文件是前端和后端之间的"桥梁"。
 * 所有需要和服务器通信的操作，都通过这里封装的函数来调用。
 * 
 * 好处：
 * - 后端地址改了，只需改 BASE_URL 一处
 * - 请求参数格式统一处理
 * - 错误处理统一管理
 * 
 * 使用方式（在其他文件中）：
 *   const api = require('../../utils/api')
 *   const res = await api.getUserInfo('xxx')
 */

// ============================================
// 后端服务器地址
// ============================================
// 目前使用 ngrok 内网穿透隧道，每次重启 ngrok 地址会变
// TODO: 上线后改为正式域名，如 https://api.xindongyuan.com
// 开发环境直连本地后端；上线后改为正式域名
const BASE_URL = 'http://localhost:3000'

/**
 * request - 底层请求函数
 * 
 * 所有 API 函数最终都调用这个函数来发送网络请求。
 * 它封装了微信的 wx.request()，加上统一的错误处理。
 * 
 * @param {string} url - 接口路径，如 '/api/user/xxx'
 * @param {object} options - 请求选项
 *   - method: 请求方法，默认 'GET'（获取数据）
 *   - data: 发送给后端的数据
 *   - header: 额外的请求头
 * @returns {Promise} 后端返回的数据
 * 
 * 约定：后端所有接口返回格式为 { code: 0, data: ..., msg: '...' }
 * - code === 0 表示成功
 * - code !== 0 表示失败，msg 中有错误信息
 */
function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: BASE_URL + url,              // 拼接完整URL
      method: options.method || 'GET',  // 默认GET请求
      data: options.data || {},         // 请求参数
      header: {
        'Content-Type': 'application/json',  // 告诉后端我们发的是JSON格式
        ...options.header                    // 允许覆盖或添加自定义请求头
      },
      success(res) {
        // HTTP状态码 200-299 表示请求成功
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)  // 返回后端的响应数据
        } else {
          console.error('API Error:', res.statusCode, res.data)
          reject(res.data)
        }
      },
      fail(err) {
        // 网络不通、服务器没启动等情况会走这里
        console.error('Request Failed:', url, err)
        wx.showToast({ title: '网络请求失败', icon: 'none' })
        reject(err)
      }
    })
  })
}

// ============================================
// 用户相关 API
// ============================================

/**
 * login - 微信登录
 * 
 * 把微信登录获取的 code 发给后端，后端返回用户信息
 * 
 * @param {string} code - wx.login() 获取的临时登录凭证
 * @param {object} userInfo - 用户信息 { nickName, avatarUrl, gender }
 * @returns {Promise} { code: 0, data: { openid, nickName, ... } }
 */
function login(code, userInfo) {
  return request('/api/wx-login', {
    method: 'POST',
    data: { code, nickName: userInfo.nickName, avatarUrl: userInfo.avatarUrl, gender: userInfo.gender }
  })
}

/**
 * getUserInfo - 获取用户信息
 * 
 * 根据 openid 查询用户的详细资料
 * 
 * @param {string} openid - 用户唯一标识
 * @returns {Promise} { code: 0, data: { id, openid, nickName, age, city, ... } }
 */
function getUserInfo(openid) {
  return request('/api/user/' + openid)
}

/**
 * updateUserProfile - 更新用户资料
 * 
 * 修改用户的个人信息（昵称、年龄、城市、标签等）
 * 只会更新传入的字段，未传入的字段保持不变
 * 
 * @param {string} openid - 用户唯一标识
 * @param {object} data - 要更新的字段 { nickName, age, city, occupation, height, education, income, bio, tags }
 * @returns {Promise} { code: 0, data: 更新后的完整用户信息 }
 */
function updateUserProfile(openid, data) {
  return request('/api/user/update', {
    method: 'POST',
    data: { openid, ...data }
  })
}

// ============================================
// 推荐/匹配 API
// ============================================

/**
 * getRecommendList - 获取推荐用户列表
 * 
 * 后端会根据以下因素智能排序：
 * 1. 兴趣标签匹配度（共同标签越多，分数越高）
 * 2. 同城优先（同城市加分）
 * 3. 活跃度（最近登录的优先）
 * 
 * @param {string} openid - 当前用户的openid
 * @param {number} limit - 返回数量，默认10
 * @returns {Promise} { code: 0, data: [{ openid, nickName, age, city, tags, matchScore, ... }] }
 */
function getRecommendList(openid, limit) {
  return request('/api/recommend', {
    data: { openid, limit: limit || 10 }
  })
}

/**
 * likeUser - 对其他用户执行喜欢/不喜欢操作
 * 
 * @param {string} openid - 当前用户的openid
 * @param {string} targetOpenid - 目标用户的openid
 * @param {string} action - 操作类型：
 *   - 'like': 普通喜欢
 *   - 'dislike': 不喜欢（跳过）
 *   - 'superlike': 超级喜欢（会员功能）
 * @returns {Promise} { code: 0, matched: true/false }
 *   - matched: true 表示双方互相喜欢，匹配成功！
 */
function likeUser(openid, targetOpenid, action) {
  return request('/api/like', {
    method: 'POST',
    data: { openid, target_openid: targetOpenid, action: action || 'like' }
  })
}

/**
 * getMatchList - 获取互相匹配的用户列表
 * 
 * 返回所有和你"互相喜欢"的用户
 * 只有互相喜欢的用户才能聊天
 * 
 * @param {string} openid - 当前用户的openid
 * @returns {Promise} { code: 0, data: [{ openid, nickName, avatarUrl, matched_at, ... }] }
 */
function getMatchList(openid) {
  return request('/api/matches', {
    data: { openid }
  })
}

// ============================================
// 聊天 API
// ============================================

/**
 * sendMessage - 发送消息
 * 
 * 向匹配的用户发送一条消息
 * 
 * @param {string} openid - 发送者的openid
 * @param {string} toOpenid - 接收者的openid
 * @param {string} content - 消息内容
 * @param {string} type - 消息类型：'text'(文字) | 'image'(图片) | 'voice'(语音)
 * @returns {Promise} { code: 0, data: { id, from_user_id, to_user_id, content, type, created_at } }
 */
function sendMessage(openid, toOpenid, content, type) {
  return request('/api/message/send', {
    method: 'POST',
    data: { openid, to_openid: toOpenid, content, type: type || 'text' }
  })
}

/**
 * getMessages - 获取与某个用户的聊天记录
 * 
 * @param {string} openid - 当前用户的openid
 * @param {string} toOpenid - 对方的openid
 * @param {number} limit - 返回消息条数，默认50
 * @returns {Promise} { code: 0, data: [{ id, content, type, from_nickName, to_nickName, created_at }] }
 */
function getMessages(openid, toOpenid, limit) {
  return request('/api/messages', {
    data: { openid, to_openid: toOpenid, limit: limit || 50 }
  })
}

/**
 * getConversations - 获取会话列表
 * 
 * 返回所有匹配用户的最近聊天列表，类似微信的聊天列表页
 * 包含每个会话的最后一条消息和未读消息数
 * 
 * @param {string} openid - 当前用户的openid
 * @returns {Promise} { code: 0, data: [{ openid, nickName, avatarUrl, last_message, last_time, unread }] }
 */
function getConversations(openid) {
  return request('/api/conversations', {
    data: { openid }
  })
}

// ============================================
// 健康检查
// ============================================

/**
 * healthCheck - 检查后端服务是否正常运行
 * 
 * @returns {Promise} { code: 0, data: { status: 'ok', stats: { users, matches, messages } } }
 */
function healthCheck() {
  return request('/api/health')
}

// 导出所有API函数，供其他文件使用
module.exports = {
  login,
  getUserInfo,
  updateUserProfile,
  getRecommendList,
  likeUser,
  getMatchList,
  sendMessage,
  getMessages,
  getConversations,
  healthCheck
}
