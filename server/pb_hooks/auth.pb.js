/// <reference path="../pb_data/types.d.ts" />

onRecordAuthRequest((e) => {
  // 重新验证凭据时才签发新令牌，刷新资料仍沿用原令牌和到期时间。
  if (e.authMethod) e.token = e.record.newStaticAuthToken(0)
  return e.next()
}, 'users')

onRealtimeSubscribeRequest((e) => {
  if (e.auth?.collection().name === 'users') {
    const token = e.requestInfo().headers.authorization.replace(/^Bearer /i, '')
    const { exp } = $security.parseUnverifiedJWT(token)
    e.client.set('campusSessionExpiresAt', exp * 1000)
  }
  return e.next()
})

onRealtimeMessageSend((e) => {
  // PocketBase 在订阅时校验令牌，推送时还需检查已建立连接的会话。
  const expiresAt = e.client.get('campusSessionExpiresAt')
  if (expiresAt && expiresAt <= Date.now()) {
    throw e.unauthorizedError('登录状态已过期')
  }
  return e.next()
})
