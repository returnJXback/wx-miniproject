const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (event.type === 'wechat') {
    // 微信登录 - 保存/更新用户信息
    const userInfo = event.userInfo
    try {
      await db.collection('users').add({
        data: {
          _openid: openid,
          nickName: userInfo.nickName,
          avatarUrl: userInfo.avatarUrl,
          gender: userInfo.gender,
          createdAt: db.serverDate(),
          lastActive: db.serverDate(),
          status: 'active'
        }
      })
    } catch (err) {
      // 用户已存在，更新最后活跃时间
      await db.collection('users').where({ _openid: openid }).update({
        data: { lastActive: db.serverDate() }
      })
    }

    return { openid, userInfo }
  }

  if (event.type === 'phone') {
    // 手机号登录 - 通过 cloudID 解密
    try {
      const res = await cloud.getOpenData({
        list: [event.cloudID]
      })
      return { openid, phoneInfo: res.list[0] }
    } catch (err) {
      return { error: err.message }
    }
  }

  return { openid }
}
