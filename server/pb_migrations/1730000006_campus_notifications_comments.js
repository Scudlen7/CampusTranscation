/// <reference path="../pb_data/types.d.ts" />

// 升级集合结构：
// 1. items.campus：支持按校区筛选商品，并从卖家校区回填历史数据
// 2. users.muteOrderUpdate：支持关闭交易与留言提醒
// 3. notifications：支持 type ('wish_match' | 'order_update' | 'comment') 与 order 关联，wish 改为选填
// 4. item_comments：商品公开留言/咨询区

const CAMPUSES = ['普陀校区', '闵行校区', '滴水湖校区']

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const items = app.findCollectionByNameOrId('items')
    const orders = app.findCollectionByNameOrId('orders')
    const notifications = app.findCollectionByNameOrId('notifications')

    // 1. items.campus
    items.fields.add(
      new Field({
        name: 'campus',
        type: 'select',
        maxSelect: 1,
        values: CAMPUSES,
      })
    )
    app.save(items)

    for (const item of app.findAllRecords('items')) {
      if (item.getString('campus')) continue
      const seller = app.findRecordById('users', item.getString('seller'))
      const campus = seller.getString('campus')
      if (CAMPUSES.includes(campus)) {
        item.set('campus', campus)
        app.save(item)
      }
    }

    // 2. users.muteOrderUpdate
    users.fields.add(new BoolField({ name: 'muteOrderUpdate' }))
    app.save(users)

    // 3. notifications 扩展
    notifications.fields.getByName('wish').required = false
    notifications.fields.add(
      new Field({
        name: 'type',
        type: 'select',
        maxSelect: 1,
        values: ['wish_match', 'order_update', 'comment'],
      })
    )
    notifications.fields.add(
      new Field({
        name: 'order',
        type: 'relation',
        collectionId: orders.id,
        cascadeDelete: true,
        maxSelect: 1,
      })
    )
    app.save(notifications)

    for (const notif of app.findAllRecords('notifications')) {
      if (!notif.getString('type')) {
        notif.set('type', 'wish_match')
        app.save(notif)
      }
    }

    // 4. item_comments 集合
    const itemComments = new Collection({
      name: 'item_comments',
      type: 'base',
      listRule:
        "(moderationHidden = false || (@request.auth.id != '' && user = @request.auth.id) || @request.auth.isAdmin = true) && item.moderationHidden = false",
      viewRule:
        "(moderationHidden = false || (@request.auth.id != '' && user = @request.auth.id) || @request.auth.isAdmin = true) && item.moderationHidden = false",
      createRule:
        "@request.auth.id != '' && user = @request.auth.id && @request.auth.isAdmin = false && @request.auth.marketRestricted = false && @request.body.moderationHidden:isset = false",
      updateRule: null,
      deleteRule:
        "@request.auth.id != '' && (user = @request.auth.id || item.seller = @request.auth.id)",
      fields: [
        {
          name: 'item',
          type: 'relation',
          required: true,
          collectionId: items.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: users.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'content', type: 'text', required: true, min: 1, max: 300 },
        { name: 'moderationHidden', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(itemComments)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('item_comments'))

    const notifications = app.findCollectionByNameOrId('notifications')
    // 旧版通知必须关联许愿，回滚时只保留旧版能处理的通知。
    const newNotifications = app.findRecordsByFilter('notifications', "wish = ''", '', 0, 0)
    for (const notification of newNotifications) {
      app.delete(notification)
    }
    notifications.fields.getByName('wish').required = true
    notifications.fields.removeByName('order')
    notifications.fields.removeByName('type')
    app.save(notifications)

    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('muteOrderUpdate')
    app.save(users)

    const items = app.findCollectionByNameOrId('items')
    items.fields.removeByName('campus')
    app.save(items)
  }
)
