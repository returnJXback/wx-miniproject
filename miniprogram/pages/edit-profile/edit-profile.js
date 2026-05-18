/**
 * ============================================
 * 编辑资料页 (pages/edit-profile/edit-profile.js)
 * ============================================
 * 
 * 让用户编辑自己的个人资料。
 * 
 * 核心功能：
 * 1. 加载当前用户资料，填充表单
 * 2. 编辑8个基本信息字段（昵称、年龄、城市等）
 * 3. 选择兴趣标签（最多选若干个）
 * 4. 保存到后端
 * 
 * 页面流程：
 * 进入页面 → 加载已有资料 → 填充表单 → 用户修改 → 点击保存 → 更新后端 → 返回上一页
 */

const app = getApp()
const api = require('../../utils/api')

/**
 * TAG_OPTIONS - 可选的兴趣标签列表
 * 
 * 用户可以从中选择多个标签，标签会显示在个人资料中
 * 也是匹配算法的重要依据：共同标签越多，匹配分数越高
 */
const TAG_OPTIONS = [
  '旅行', '美食', '健身', '读书', '音乐', '电影',
  '摄影', '游戏', '宠物', '运动', '艺术', '科技',
  '户外', '烹饪', '时尚', '理财', '瑜伽', '电竞'
]

Page({
  /**
   * data - 页面数据
   * - tags: 所有可选的标签（固定列表）
   * - selectedTags: 用户已选中的标签
   * - formData: 表单数据，8个字段
   * - loading: 是否正在加载已有资料
   * - saving: 是否正在保存
   */
  data: {
    tags: TAG_OPTIONS,          // 可选标签列表
    selectedTags: [],           // 已选中的标签
    formData: {                 // 表单数据
      nickName: '',             // 昵称
      age: '',                  // 年龄
      city: '',                 // 城市
      occupation: '',           // 职业
      height: '',               // 身高(cm)
      education: '',            // 学历
      income: '',               // 收入
      bio: ''                   // 个人简介
    },
    loading: false,             // 加载中
    saving: false               // 保存中
  },

  /**
   * onLoad - 页面加载时，读取已有资料填充表单
   * 
   * 这样用户可以看到之前填的信息，而不是空白表单
   */
  onLoad() {
    this.loadProfile()
  },

  /**
   * loadProfile - 从后端加载当前用户的资料
   * 
   * 加载后填充表单，用户可以修改后保存
   * tags 字段是 JSON 字符串，需要解析成数组
   */
  async loadProfile() {
    this.setData({ loading: true })
    const openid = app.globalData.openid || wx.getStorageSync('openid')
    if (!openid) return

    try {
      const res = await api.getUserInfo(openid)
      if (res.code === 0) {
        const user = res.data
        // 解析标签：后端存的是 JSON 字符串 '["旅行","美食"]'
        let selectedTags = []
        try {
          selectedTags = user.tags ? JSON.parse(user.tags) : []
        } catch (e) {}

        // 用 ... 展开运算符确保所有字段都有值（空字符串作为默认值）
        this.setData({
          formData: {
            nickName: user.nickName || '',
            age: user.age || '',
            city: user.city || '',
            occupation: user.occupation || '',
            height: user.height || '',
            education: user.education || '',
            income: user.income || '',
            bio: user.bio || ''
          },
          selectedTags
        })
      }
    } catch (err) {
      console.error('加载资料失败:', err)
    } finally {
      this.setData({ loading: false })
    }
  },

  /**
   * onFieldChange - 表单字段内容变化时触发
   * 
   * 使用 data-field 属性标识是哪个字段，动态更新对应的 formData
   * 
   * @param {object} e - 事件对象
   *   e.currentTarget.dataset.field → 字段名（如 'nickName', 'age'）
   *   e.detail.value → 输入框的新值
   * 
   * `[`formData.${field}`]` 是 ES6 计算属性名，可以动态设置对象的 key
   * 例如 field='city' → 等同于 { 'formData.city': '北京' }
   */
  onFieldChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({
      [`formData.${field}`]: e.detail.value
    })
  },

  /**
   * onTagTap - 点击标签时的处理
   * 
   * 实现标签的选中/取消切换：
   * - 已选中的 → 取消选中（从数组中移除）
   * - 未选中的 → 选中（添加到数组）
   * 
   * @param {object} e - 事件对象
   *   e.currentTarget.dataset.tag → 点击的标签文字，如 "旅行"
   */
  onTagTap(e) {
    const tag = e.currentTarget.dataset.tag
    const selected = this.data.selectedTags
    const idx = selected.indexOf(tag)
    if (idx > -1) {
      // 已选中，取消：从数组中删除该标签
      selected.splice(idx, 1)
    } else {
      // 未选中，添加
      selected.push(tag)
    }
    this.setData({ selectedTags: selected })
  },

  /**
   * onSave - 点击"保存资料"按钮
   * 
   * 流程：
   * 1. 验证必填项（昵称不能为空）
   * 2. 调用后端 POST /api/user/update 接口
   * 3. 保存成功后返回上一页
   */
  async onSave() {
    const { formData, selectedTags } = this.data

    // 验证：昵称必填
    if (!formData.nickName) {
      wx.showToast({ title: '请填写昵称', icon: 'none' })
      return
    }

    this.setData({ saving: true })
    const openid = app.globalData.openid || wx.getStorageSync('openid')

    try {
      // 把表单数据和选中的标签一起提交
      // ...formData 展开所有字段，tags 单独传入
      const res = await api.updateUserProfile(openid, {
        ...formData,
        tags: selectedTags
      })
      if (res.code === 0) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        // 延迟1.5秒后返回上一页，让用户看到成功提示
        setTimeout(() => wx.navigateBack(), 1500)
      } else {
        wx.showToast({ title: res.msg || '保存失败', icon: 'none' })
      }
    } catch (err) {
      wx.showToast({ title: '网络错误', icon: 'none' })
    } finally {
      this.setData({ saving: false })
    }
  }
})
