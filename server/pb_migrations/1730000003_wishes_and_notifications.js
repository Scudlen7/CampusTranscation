/// <reference path="../pb_data/types.d.ts" />

// 心仪许愿栏 + 站内通知
// - wishes：买家许愿（公开浏览，仅本人可改删）
// - notifications：卖家发布匹配商品时给许愿者生成的提醒（仅服务端钩子创建，本人可读/标记已读）
// - users.muteWishMatch：是否关闭许愿匹配提醒（默认 false = 开启）
migrate(
  (app) => {
    const categories = app.findCollectionByNameOrId('categories')
    const users = app.findCollectionByNameOrId('users')
    const userId = users.id

    // ---------- wishes: 心仪许愿 ----------
    const wishes = new Collection({
      name: 'wishes',
      type: 'base',
      // 登录用户可浏览（规则层公开，路由层已要求登录）
      listRule: '',
      viewRule: '',
      // 登录用户发布，且 user 必须是本人、初始状态为许愿中
      createRule:
        "@request.auth.id != '' && user = @request.auth.id && status = 'open'",
      // 仅本人可改（关闭 / 重新开启 / 标记已实现）
      updateRule: 'user = @request.auth.id',
      // 仅本人可删
      deleteRule: 'user = @request.auth.id',
      fields: [
        { name: 'title', type: 'text', required: true, min: 2, max: 60 },
        { name: 'description', type: 'text', max: 500 },
        {
          name: 'category',
          type: 'relation',
          collectionId: categories.id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        { name: 'budgetMax', type: 'number', min: 0 },
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: userId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['open', 'fulfilled', 'closed'],
        },
        { name: 'views', type: 'number', onlyInt: true },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(wishes)

    // ---------- notifications: 站内通知 ----------
    const notifications = new Collection({
      name: 'notifications',
      type: 'base',
      // 仅接收者本人可见
      listRule: 'user = @request.auth.id',
      viewRule: 'user = @request.auth.id',
      // 仅服务端钩子 / 超级用户可创建
      createRule: null,
      // 本人仅可标记已读（字段限制由 server/pb_hooks/wishes.pb.js 保证）
      updateRule: 'user = @request.auth.id',
      deleteRule: 'user = @request.auth.id',
      fields: [
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: userId,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'wish',
          type: 'relation',
          required: true,
          collectionId: wishes.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'item',
          type: 'relation',
          required: true,
          collectionId: app.findCollectionByNameOrId('items').id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'message', type: 'text', required: true, max: 300 },
        { name: 'read', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(notifications)

    // ---------- users: 许愿提醒免打扰开关 ----------
    users.fields.add(
      new Field({
        name: 'muteWishMatch',
        type: 'bool',
      })
    )
    app.save(users)
  },
  (app) => {
    for (const name of ['notifications', 'wishes']) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch {
        /* ignore */
      }
    }
    const users = app.findCollectionByNameOrId('users')
    try {
      users.fields.removeByName('muteWishMatch')
      app.save(users)
    } catch {
      /* ignore */
    }
  }
)
