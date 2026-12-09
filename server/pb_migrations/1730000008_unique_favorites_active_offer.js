/// <reference path="../pb_data/types.d.ts" />

// 数据完整性加固：
// 1. favorites：同一用户对同一商品只能有一条收藏（此前可重复收藏，列表 key 重复）
// 2. orders：同一买家对同一商品最多一条「进行中」意向单（pending/accepted），
//    在数据库层兜住前端重复点击与并发提交，钩子里的检查仍保留用于友好报错
//
// 建立唯一索引前先清理历史重复数据，否则迁移会因 UNIQUE constraint 失败。

migrate(
  (app) => {
    // ---------- 1. favorites 去重 ----------
    const seenFavorite = {}
    const favorites = app.findRecordsByFilter(
      'favorites',
      '',
      '+created',
      0,
      0
    )
    for (const fav of favorites) {
      const key = `${fav.getString('user')}|${fav.getString('item')}`
      if (seenFavorite[key]) {
        app.delete(fav)
        continue
      }
      seenFavorite[key] = true
    }

    const favoritesCollection = app.findCollectionByNameOrId('favorites')
    favoritesCollection.indexes = favoritesCollection.indexes || []
    favoritesCollection.indexes.push(
      'CREATE UNIQUE INDEX `idx_favorites_user_item` ON `favorites` (`user`, `item`)'
    )
    app.save(favoritesCollection)

    // ---------- 2. orders 历史重复合并（仅同一买家的多条进行态意向） ----------
    const byKey = {}
    for (const order of app.findRecordsByFilter('orders', '', '+created', 0, 0)) {
      const key = `${order.getString('buyer')}|${order.getString('item')}`
      const active = ['pending', 'accepted'].includes(order.getString('status'))
      if (!byKey[key]) byKey[key] = { active: [], other: [] }
      if (active) byKey[key].active.push(order)
      else byKey[key].other.push(order)
    }
    for (const key in byKey) {
      const group = byKey[key]
      if (group.active.length < 2) continue
      // 保留最新一条，其余把子记录（通知）改指到保留的那条后删除
      const keep = group.active[group.active.length - 1]
      for (let i = 0; i < group.active.length - 1; i++) {
        const dup = group.active[i]
        for (const notif of app.findRecordsByFilter(
          'notifications',
          '`order` = {:order}',
          '',
          0,
          0,
          { order: dup.id }
        )) {
          notif.set('order', keep.id)
          app.save(notif)
        }
        app.delete(dup)
      }
    }

    // 只对「进行中」意向单做唯一约束（已取消的历史单允许多条，保留审计痕迹）
    const ordersCollection = app.findCollectionByNameOrId('orders')
    ordersCollection.indexes = ordersCollection.indexes || []
    ordersCollection.indexes.push(
      "CREATE UNIQUE INDEX `idx_orders_active_offer` ON `orders` (`buyer`, `item`) WHERE `status` IN ('pending', 'accepted')"
    )
    app.save(ordersCollection)
  },
  (app) => {
    // 回滚：只移除索引，不恢复已清理的重复数据
    const favoritesCollection = app.findCollectionByNameOrId('favorites')
    favoritesCollection.indexes = (favoritesCollection.indexes || []).filter(
      (index) => index.indexOf('idx_favorites_user_item') === -1
    )
    app.save(favoritesCollection)

    const ordersCollection = app.findCollectionByNameOrId('orders')
    ordersCollection.indexes = (ordersCollection.indexes || []).filter(
      (index) => index.indexOf('idx_orders_active_offer') === -1
    )
    app.save(ordersCollection)
  }
)
