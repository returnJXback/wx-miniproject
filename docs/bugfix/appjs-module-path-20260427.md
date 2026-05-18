# Bugfix: app.js 模块路径错误导致白屏

## 日期
2026-04-27

## 问题描述
小程序打开后首页白屏，无任何内容显示。微信开发者工具控制台报错：

```
Error: can not find module : , require args is ../utils/api
at app.js? [sm]:19
```

重复出现 3 次。

## 影响范围
- 整个小程序无法正常加载（`app.js` 在启动时即崩溃）
- 所有页面均无法渲染

## 根因分析
`miniprogram/app.js` 第 19 行的模块引入路径错误：

```javascript
// ❌ 错误路径
const api = require('../utils/api')
```

目录结构：
```
miniprogram/
├── app.js          ← require 在此文件
├── utils/
│   └── api.js      ← 目标文件
├── pages/
└── ...
```

`app.js` 与 `utils/` 文件夹在**同一级目录**下，`require('../utils/api')` 中的 `../` 会让路径跳到 `miniprogram/` 的上级目录，导致模块找不到。

## 修复内容

**文件**：`miniprogram/app.js`（第 19 行）

```diff
- const api = require('../utils/api')
+ const api = require('./utils/api')
```

## 验证
用户在微信开发者工具中点击"重新编译"后，页面正常显示，无报错。

## 备注
- 基础库版本：3.15.2
- 开发者工具版本：Windows mp 2.01.2510290