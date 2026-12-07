/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.authToken.duration = 2 * 60 * 60
    // 轮换签名密钥，让此前签发的长效会话立即失效。
    users.authToken.secret = $security.randomString(50)
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.authToken.duration = 5 * 24 * 60 * 60
    app.save(users)
  }
)
