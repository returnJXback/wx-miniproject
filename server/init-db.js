const Database = require('better-sqlite3')
const path = require('path')

const dbPath = path.join(__dirname, 'xiangqin.db')
const db = new Database(dbPath)

console.log('📦 初始化数据库:', dbPath)

// 用户表
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    openid TEXT UNIQUE NOT NULL,
    nickName TEXT,
    avatarUrl TEXT,
    gender INTEGER DEFAULT 0,       -- 0未知 1男 2女
    age INTEGER,
    city TEXT,
    occupation TEXT,
    height INTEGER,
    education TEXT,
    income TEXT,
    bio TEXT,
    tags TEXT,                       -- JSON数组
    latitude REAL,
    longitude REAL,
    status INTEGER DEFAULT 1,        -- 1正常 0禁用
    last_active DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`)

// 匹配记录表
db.exec(`
  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    target_user_id INTEGER NOT NULL,
    action TEXT NOT NULL,            -- 'like' | 'dislike' | 'superlike'
    score REAL,                       -- 匹配度
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (target_user_id) REFERENCES users(id),
    UNIQUE(user_id, target_user_id)
  )
`)

// 互相喜欢的匹配表
db.exec(`
  CREATE TABLE IF NOT EXISTS mutual_matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    match_user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (match_user_id) REFERENCES users(id),
    UNIQUE(user_id, match_user_id),
    UNIQUE(match_user_id, user_id)
  )
`)

// 聊天消息表
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_user_id INTEGER NOT NULL,
    to_user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    type TEXT DEFAULT 'text',         -- 'text' | 'image' | 'voice'
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_user_id) REFERENCES users(id),
    FOREIGN KEY (to_user_id) REFERENCES users(id)
  )
`)

// 索引
db.exec(`CREATE INDEX IF NOT EXISTS idx_users_openid ON users(openid)`)
db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_from ON messages(from_user_id)`)
db.exec(`CREATE INDEX IF NOT EXISTS idx_messages_to ON messages(to_user_id)`)
db.exec(`CREATE INDEX IF NOT EXISTS idx_matches_user ON matches(user_id)`)

// 插入测试数据
const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (openid, nickName, avatarUrl, gender, age, city, occupation, tags, bio)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`)

const testUsers = [
  ['o_test_001', '小雨', 'https://i.pravatar.cc/150?img=1', 2, 26, '北京', '设计师', '["摄影","旅行","美食"]', '寻找有趣的灵魂~'],
  ['o_test_002', '阿明', 'https://i.pravatar.cc/150?img=2', 1, 28, '上海', '程序员', '["健身","电影","编程"]', '热爱生活的码农'],
  ['o_test_003', 'Coco', 'https://i.pravatar.cc/150?img=3', 2, 24, '北京', '教师', '["读书","音乐","绘画"]', '喜欢安静的时光'],
  ['o_test_004', 'Leo', 'https://i.pravatar.cc/150?img=4', 1, 30, '深圳', '产品经理', '["滑雪","潜水","自驾"]', '工作认真，玩要尽兴'],
  ['o_test_005', '苏晴', 'https://i.pravatar.cc/150?img=5', 2, 27, '杭州', '运营', '["追星","追剧","美食"]', '期待遇见对的人'],
]

for (const u of testUsers) insertUser.run(...u)

console.log('✅ 数据库表创建完成')
console.log('✅ 测试用户已插入:', testUsers.length, '条')

db.close()
