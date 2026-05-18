# 心动缘 - 微信小程序（相亲交友）

## 项目概述

"心动缘"是一个基于微信小程序的相亲交友应用，采用 **Tinder 式左右滑动匹配** 模式。用户互相喜欢后建立匹配关系，匹配成功即可聊天。

## 技术栈

- **前端**：微信小程序原生框架（WXML + WXSS + JS）
- **后端**：Node.js + Express
- **数据库**：SQLite（better-sqlite3），WAL 模式
- **登录**：微信扫码登录（当前为 mock 模式，`code` 经 MD5 哈希生成 `openid`）

## 目录结构

```
wx-miniproject/
├── miniprogram/              # 小程序前端
│   ├── app.js               # 入口：全局登录逻辑 (doLogin / checkLoginStatus)
│   ├── app.json             # 路由配置 + tabBar (首页/匹配/消息/我的)
│   ├── app.wxss             # 全局样式
│   ├── pages/
│   │   ├── index/           # 首页 - 推荐用户列表（左右滑动卡片）
│   │   ├── login/           # 登录页
│   │   ├── match/           # 匹配页 - 互相匹配的用户列表
│   │   ├── chat/            # 消息页 - 会话列表
│   │   ├── profile/         # 个人中心 - 用户资料展示
│   │   └── edit-profile/    # 编辑资料页
│   ├── utils/
│   │   ├── api.js           # API 封装层 — 所有后端请求的统一出口
│   │   └── util.js          # 通用工具函数
│   └── images/              # tabBar 图标等资源
├── server/                   # Node.js 后端
│   ├── index.js             # Express 服务器 — 所有 API 路由
│   ├── init-db.js           # 数据库初始化脚本
│   ├── _db_query.js         # 数据库查询工具
│   └── xiangqin.db          # SQLite 数据库文件
├── cloudfunctions/           # 微信云函数（目前仅 login 占位）
│   └── login/index.js
├── docs/                     # 项目文档
├── project/                  # 微信开发者工具项目配置
└── minitest/                 # 测试相关
```

## 核心数据流

1. **登录**：`wx.login()` → 获取 `code` → POST `/api/wx-login` → 后端 mock 生成 `openid` → 存入 `users` 表 → 前端缓存 `openid`
2. **推荐**：GET `/api/recommend` → 后端按标签匹配度(每共同标签+10分)、同城(+20分)、活跃度综合评分排序
3. **匹配**：POST `/api/like` → 记录到 `matches` 表 → 双方互喜欢写入 `mutual_matches` 表
4. **聊天**：POST `/api/message/send` + GET `/api/messages` → 消息存 `messages` 表

## API 接口一览

| 方法   | 路径                  | 说明         |
|--------|-----------------------|-------------|
| POST   | `/api/wx-login`       | 微信登录     |
| GET    | `/api/user/:openid`   | 获取用户信息 |
| POST   | `/api/user/update`    | 更新用户资料 |
| GET    | `/api/recommend`      | 推荐列表     |
| POST   | `/api/like`           | 喜欢/不喜欢  |
| GET    | `/api/matches`        | 匹配列表     |
| POST   | `/api/message/send`   | 发送消息     |
| GET    | `/api/messages`       | 聊天记录     |
| GET    | `/api/conversations`  | 会话列表     |
| GET    | `/api/health`         | 健康检查     |

## 数据库表

- **users** — 用户信息（openid, nickName, avatarUrl, gender, age, city, occupation, height, education, income, bio, tags）
- **matches** — 喜欢/不喜欢记录（user_id, target_user_id, action）
- **mutual_matches** — 双向匹配关系（user_id, match_user_id）
- **messages** — 聊天记录（from_user_id, to_user_id, content, type, is_read）

## 开发注意

- 后端当前是 **mock 登录模式** — `mockCode2Session()` 用 MD5 哈希 `code` 生成 `openid`，上线需对接微信正式接口
- `BASE_URL` 硬编码为 `http://localhost:3000`，开发时后端需先启动
- 登录失败有 fallback 机制：后端不可达时用 `dev_user_+时间戳` 作为临时 openid
- 全局响应格式：`{ code: 0, data: ..., msg: '...' }`，`code === 0` 表示成功
