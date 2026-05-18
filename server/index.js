const express = require('express')
const cors = require('cors')
const Database = require('better-sqlite3')
const path = require('path')

const app = express()
const PORT = 3000
const DB_PATH = path.join(__dirname, 'xiangqin.db')

// 中间件
app.use(cors())
app.use(express.json())

// 初始化数据库
let db
function initDb() {
  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  console.log('数据库已连接:', DB_PATH)
}

// ============ 微信登录（挂载到 app 上，需要 db） ============
const crypto = require('crypto')

function mockCode2Session(appid, code) {
  const hash = crypto.createHash('md5').update(code + '_xiangqin_salt').digest('hex')
  const openid = 'dev_' + hash.substring(0, 28)
  return { openid }
}

app.post('/api/wx-login', (req, res) => {
  const { code, nickName, avatarUrl, gender } = req.body
  if (!code) return res.json({ code: -1, msg: 'code不能为空' })

  const { openid } = mockCode2Session('wx5ca0add2f80101df', code)
  console.log('[wx-login] code=' + code.substring(0, 10) + '... -> openid=' + openid)

  let user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)

  if (!user) {
    db.prepare(`INSERT INTO users (openid, nickName, avatarUrl, gender) VALUES (?, ?, ?, ?)`)
      .run(openid, nickName || '微信用户', avatarUrl || '', gender || 0)
    user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
    console.log('[wx-login] 新用户注册:', user.nickName)
  } else {
    db.prepare('UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = ?').run(user.id)
    console.log('[wx-login] 用户登录:', user.nickName)
  }

  res.json({ code: 0, data: user })
})

// ============ 用户相关 API ============

// 登录/注册
app.post('/api/login', (req, res) => {
  const { openid, nickName, avatarUrl, gender } = req.body
  if (!openid) return res.json({ code: -1, msg: 'openid不能为空' })

  let user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)

  if (!user) {
    const result = db.prepare(`INSERT INTO users (openid, nickName, avatarUrl, gender) VALUES (?, ?, ?, ?)`)
      .run(openid, nickName || '新用户', avatarUrl || '', gender || 0)
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid)
    console.log('[新用户注册]', user.nickName)
  } else {
    db.prepare('UPDATE users SET last_active = CURRENT_TIMESTAMP WHERE id = ?').run(user.id)
    console.log('[用户登录]:', user.nickName)
  }

  res.json({ code: 0, data: user })
})

// 获取用户信息
app.get('/api/user/:openid', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE openid = ?').get(req.params.openid)
  if (!user) return res.json({ code: -1, msg: '用户不存在' })
  res.json({ code: 0, data: user })
})

// 更新用户资料
app.post('/api/user/update', (req, res) => {
  const { openid, ...fields } = req.body
  if (!openid) return res.json({ code: -1, msg: 'openid不能为空' })

  const user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  if (!user) return res.json({ code: -1, msg: '用户不存在' })

  const allowed = ['nickName', 'avatarUrl', 'gender', 'age', 'city', 'occupation', 'height', 'education', 'income', 'bio', 'tags']
  const updates = []
  const values = []

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(key + ' = ?')
      values.push(typeof fields[key] === 'object' ? JSON.stringify(fields[key]) : fields[key])
    }
  }

  if (updates.length === 0) return res.json({ code: -1, msg: '没有需要更新的字段' })

  values.push(openid)
  db.prepare('UPDATE users SET ' + updates.join(', ') + ' WHERE openid = ?').run(...values)

  const updated = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  res.json({ code: 0, data: updated })
})

// ============ 推荐/匹配 API ============

// 计算两个数组的交集数量
function arrayIntersection(arr1, arr2) {
  if (!arr1 || !arr2) return 0
  const set1 = new Set(Array.isArray(arr1) ? arr1 : [])
  const set2 = new Set(Array.isArray(arr2) ? arr2 : [])
  let count = 0
  for (const item of set1) {
    if (set2.has(item)) count++
  }
  return count
}

// 获取推荐列表（智能匹配算法）
app.get('/api/recommend', (req, res) => {
  const { openid, limit = 10 } = req.query
  const currentUser = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid || '')

  // 已喜欢/不喜欢的用户ID
  const liked = db.prepare(`
    SELECT target_user_id FROM matches WHERE user_id = ?
  `).all(currentUser ? currentUser.id : 0).map(r => r.target_user_id)

  // 基础查询：筛选活跃用户，排除已操作过的和自己的
  let where = 'WHERE status = 1'
  if (currentUser && currentUser.id) {
    where += ` AND id != ${currentUser.id}`
  }
  if (liked.length > 0) {
    where += ` AND id NOT IN (${liked.join(',')})`
  }

  // 年龄范围筛选：当前用户年龄 ±5 岁
  if (currentUser && currentUser.age) {
    const minAge = currentUser.age - 5
    const maxAge = currentUser.age + 5
    where += ` AND age >= ${minAge} AND age <= ${maxAge}`
  }

  const rawUsers = db.prepare(`
    SELECT * FROM users ${where}
    ORDER BY last_active DESC
    LIMIT 100
  `).all()

  // 解析当前用户兴趣标签
  let currentTags = []
  try {
    currentTags = currentUser && currentUser.tags ? JSON.parse(currentUser.tags) : []
  } catch (e) {}

  // 综合评分
  const scored = rawUsers.map(user => {
    let score = 0

    // 1. 兴趣标签匹配：每个共同标签 +10 分
    let userTags = []
    try {
      userTags = user.tags ? JSON.parse(user.tags) : []
    } catch (e) {}
    const tagMatch = arrayIntersection(currentTags, userTags)
    score += tagMatch * 10

    // 2. 同城优先：同城市 +20 分
    if (currentUser && currentUser.city && user.city &&
        currentUser.city.trim() === user.city.trim()) {
      score += 20
    }

    // 3. 基础活跃度加分（最近活跃的优先）
    if (user.last_active) {
      const daysAgo = (Date.now() - new Date(user.last_active).getTime()) / (1000 * 60 * 60 * 24)
      score += Math.max(0, 10 - daysAgo)
    }

    return { ...user, matchScore: Math.round(score * 10) / 10 }
  })

  // 按综合评分降序排列，取前 limit 条
  scored.sort((a, b) => b.matchScore - a.matchScore)
  const users = scored.slice(0, parseInt(limit))

  res.json({ code: 0, data: users })
})

// 喜欢/不喜欢
app.post('/api/like', (req, res) => {
  const { openid, target_openid, action } = req.body
  if (!openid || !target_openid || !action) {
    return res.json({ code: -1, msg: '参数不完整' })
  }

  const user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  const target = db.prepare('SELECT * FROM users WHERE openid = ?').get(target_openid)
  if (!user || !target) return res.json({ code: -1, msg: '用户不存在' })

  db.prepare(`
    INSERT OR REPLACE INTO matches (user_id, target_user_id, action)
    VALUES (?, ?, ?)
  `).run(user.id, target.id, action)

  // 检查是否互相喜欢
  if (action === 'like' || action === 'superlike') {
    const reverse = db.prepare(`
      SELECT action FROM matches WHERE user_id = ? AND target_user_id = ? AND action IN ('like', 'superlike')
    `).get(target.id, user.id)

    if (reverse) {
      db.prepare('INSERT OR IGNORE INTO mutual_matches (user_id, match_user_id) VALUES (?, ?)').run(user.id, target.id)
      db.prepare('INSERT OR IGNORE INTO mutual_matches (user_id, match_user_id) VALUES (?, ?)').run(target.id, user.id)
      console.log('[匹配成功]', user.nickName, '<->', target.nickName)
      return res.json({ code: 0, msg: '匹配成功！', matched: true, match_user: target })
    }
  }

  res.json({ code: 0, msg: '已记录', matched: false })
})

// 获取匹配列表
app.get('/api/matches', (req, res) => {
  const { openid } = req.query
  const user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  if (!user) return res.json({ code: -1, msg: '用户不存在' })

  const matches = db.prepare(`
    SELECT u.*, mm.created_at as matched_at FROM mutual_matches mm
    JOIN users u ON u.id = mm.match_user_id
    WHERE mm.user_id = ?
    ORDER BY mm.created_at DESC
  `).all(user.id)

  res.json({ code: 0, data: matches })
})

// ============ 聊天 API ============

// 发送消息
app.post('/api/message/send', (req, res) => {
  const { openid, to_openid, content, type = 'text' } = req.body
  if (!openid || !to_openid || !content) {
    return res.json({ code: -1, msg: '参数不完整' })
  }

  const from = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  const to = db.prepare('SELECT * FROM users WHERE openid = ?').get(to_openid)
  if (!from || !to) return res.json({ code: -1, msg: '用户不存在' })

  const result = db.prepare(`
    INSERT INTO messages (from_user_id, to_user_id, content, type)
    VALUES (?, ?, ?, ?)
  `).run(from.id, to.id, content, type)

  const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(result.lastInsertRowid)
  res.json({ code: 0, data: msg })
})

// 获取聊天记录
app.get('/api/messages', (req, res) => {
  const { openid, to_openid, limit = 50 } = req.query

  const from = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  const to = db.prepare('SELECT * FROM users WHERE openid = ?').get(to_openid)
  if (!from || !to) return res.json({ code: -1, msg: '用户不存在' })

  const messages = db.prepare(`
    SELECT m.*, u_from.nickName as from_nickName, u_to.nickName as to_nickName
    FROM messages m
    JOIN users u_from ON u_from.id = m.from_user_id
    JOIN users u_to ON u_to.id = m.to_user_id
    WHERE (from_user_id = ? AND to_user_id = ?)
       OR (from_user_id = ? AND to_user_id = ?)
    ORDER BY created_at ASC
    LIMIT ?
  `).all(from.id, to.id, to.id, from.id, parseInt(limit))

  res.json({ code: 0, data: messages })
})

// 获取会话列表
app.get('/api/conversations', (req, res) => {
  const { openid } = req.query
  const user = db.prepare('SELECT * FROM users WHERE openid = ?').get(openid)
  if (!user) return res.json({ code: -1, msg: '用户不存在' })

  const conversations = db.prepare(`
    SELECT
      u.id as user_id, u.openid, u.nickName, u.avatarUrl,
      m.content as last_message, m.created_at as last_time,
      (SELECT COUNT(*) FROM messages WHERE from_user_id = u.id AND to_user_id = ? AND is_read = 0) as unread
    FROM mutual_matches mm
    JOIN users u ON u.id = mm.match_user_id
    LEFT JOIN messages m ON (
      (m.from_user_id = ? AND m.to_user_id = u.id) OR (m.from_user_id = u.id AND m.to_user_id = ?)
    ) AND m.id = (
      SELECT MAX(id) FROM messages WHERE
      (from_user_id = ? AND to_user_id = u.id) OR (from_user_id = u.id AND to_user_id = ?)
    )
    WHERE mm.user_id = ?
    ORDER BY m.created_at DESC NULLS LAST
  `).all(user.id, user.id, user.id, user.id, user.id, user.id)

  res.json({ code: 0, data: conversations })
})

// ============ 健康检查 ============
app.get('/api/health', (req, res) => {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get()
  const matchCount = db.prepare('SELECT COUNT(*) as count FROM mutual_matches').get()
  const msgCount = db.prepare('SELECT COUNT(*) as count FROM messages').get()
  res.json({
    code: 0,
    data: {
      status: 'ok',
      db: DB_PATH,
      stats: { users: userCount.count, matches: matchCount.count, messages: msgCount.count }
    }
  })
})

// ============ 启动 ============
initDb()
require('./init-db')

app.listen(PORT, '0.0.0.0', () => {
  console.log('API服务已启动 http://0.0.0.0:' + PORT)
  console.log('健康检查: http://0.0.0.0:' + PORT + '/api/health')
})
