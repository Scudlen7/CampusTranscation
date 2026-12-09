/// <reference path="../pb_data/types.d.ts" />

routerAdd(
  'POST',
  '/api/market/items/{id}/view',
  (e) => {
    let views = 0
    e.app.runInTransaction((tx) => {
      const id = e.request.pathValue('id')
      const item = tx.findRecordsByFilter('items', 'id = {:id}', '', 1, 0, {
        id,
      })[0]
      if (!item) throw e.notFoundError()
      if (item.getBool('moderationHidden')) throw e.notFoundError()
      views = item.getInt('views') + 1
      item.set('views', views)
      tx.save(item)
    })
    return e.json(200, { views })
  },
  $apis.requireAuth('users')
)

onRecordEnrich(
  (e) => {
    const auth = e.requestInfo?.auth
    if (auth?.collection().name !== 'users') return e.next()

    const item = e.record.collection().name === 'items'
    const seller = e.record.getString('seller')
    const buyer = e.record.getString('buyer')
    if (!item && auth.id !== seller && auth.id !== buyer) return e.next()

    const role = !item && auth.id === seller ? 'buyer' : 'seller'
    const id = role === 'buyer' ? buyer : seller
    const user = e.app.findRecordById('users', id)
    // 已取消的意向单不再暴露双方手机号与微信号，保护个人隐私
    const orderCancelled = !item && e.record.getString('status') === 'cancelled'
    const fields = item
      ? ['nickname', 'name', 'avatar', 'campus', 'bio']
      : orderCancelled
        ? ['nickname', 'name']
        : ['nickname', 'name', 'phone', 'wechat']
    const profile = { id }
    for (const field of fields) profile[field] = user.getString(field)

    e.record.withCustomData(true)
    e.record.set(role + 'Profile', profile)
    e.next()
  },
  'items',
  'orders'
)

onRecordCreateRequest((e) => {
  const isSuperuser = e.hasSuperuserAuth()
  if (e.auth && !isSuperuser) {
    e.record.set('seller', e.auth.id)
    e.record.set('views', 0)
  }
  if (!e.record.getString('campus')) {
    const seller = isSuperuser
      ? e.app.findRecordsByFilter('users', 'id = {:id}', '', 1, 0, {
          id: e.record.getString('seller'),
        })[0]
      : e.auth
    const campus = seller?.getString('campus')
    if (campus) e.record.set('campus', campus)
  }
  e.next()
}, 'items')

onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const app = e.app
  app.runInTransaction((tx) => {
    const itemId = e.record.getString('item')
    const item = tx.findRecordsByFilter('items', 'id = {:id}', '', 1, 0, {
      id: itemId,
    })[0]
    const buyer = e.auth.id
    if (
      !item ||
      item.getBool('moderationHidden') ||
      item.getString('status') !== 'on_sale' ||
      item.getString('seller') === buyer
    ) {
      throw new BadRequestError('这件商品当前不能发起购买意向')
    }
    const active = tx.findRecordsByFilter(
      'orders',
      "buyer = {:buyer} && item = {:item} && (status = 'pending' || status = 'accepted')",
      '',
      1,
      0,
      { buyer, item: itemId }
    )
    if (active.length)
      throw new BadRequestError('你已发起过购买意向，请到「我的交易」查看')

    e.record.set('seller', item.getString('seller'))
    e.record.set('price', item.getFloat('price'))
    e.record.set('status', 'pending')
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'orders')

// 买家发起意向后提醒卖家
onRecordAfterCreateSuccess((e) => {
  e.next()
  try {
    const order = e.record
    const buyer = e.app.findRecordById('users', order.getString('buyer'))
    const item = e.app.findRecordById('items', order.getString('item'))
    const buyerName =
      buyer.getString('nickname') || buyer.getString('name') || '有同学'

    const notify = require(`${__hooks}/lib/market-notification.js`)
    notify(e.app, {
      user: order.getString('seller'),
      type: 'order_update',
      item: item.id,
      order: order.id,
      message: `「${buyerName}」对你的「${item.getString('title')}」发起了购买意向，去「我的交易」处理吧`,
    })
  } catch (err) {
    console.error('order create notification failed: ' + err)
  }
}, 'orders')

onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const body = e.requestInfo().body
  if (Object.keys(body).some((field) => field !== 'status')) {
    throw new BadRequestError('只能变更意向单状态')
  }

  const app = e.app
  app.runInTransaction((tx) => {
    const order = tx.findRecordById('orders', e.record.id)
    const previous = order.getString('status')
    const status = e.record.getString('status')
    const sellerId = order.getString('seller')
    const buyerId = order.getString('buyer')
    const isSeller = sellerId === e.auth.id
    const isBuyer = buyerId === e.auth.id
    const allowed =
      (isSeller || isBuyer) &&
      (status === previous ||
        (previous === 'pending' &&
          (status === 'cancelled' || (isSeller && status === 'accepted'))) ||
        (previous === 'accepted' &&
          (status === 'cancelled' || status === 'completed')))
    if (!allowed)
      throw new BadRequestError('这笔意向单的状态已变化，请刷新后再操作')

    const syncOrderItemStatus = require(`${__hooks}/lib/order-item-status.js`)
    syncOrderItemStatus(tx, order, status)
    order.set('status', status)
    e.record = order
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }

    if (status !== previous) {
      try {
        const item = tx.findRecordById('items', order.getString('item'))
        const title = item.getString('title')
        const messages = {
          accepted: `卖家已接受你对「${title}」的购买意向，快去联系约面交吧`,
          completed: `「${title}」的交易已确认完成`,
          cancelled:
            isSeller && previous === 'pending'
              ? `卖家婉拒了你对「${title}」的购买意向`
              : `对方取消了「${title}」的购买意向`,
        }
        const notify = require(`${__hooks}/lib/market-notification.js`)
        notify(tx, {
          user: isSeller ? buyerId : sellerId,
          type: 'order_update',
          item: item.id,
          order: order.id,
          message: messages[status],
        })
      } catch (err) {
        console.error('order update notification failed: ' + err)
      }
    }
  })
}, 'orders')

onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const app = e.app
  app.runInTransaction((tx) => {
    const item = tx.findRecordById('items', e.record.id)
    if (item.getString('seller') !== e.auth.id) throw e.notFoundError()
    const status = item.getString('status')
    const body = e.requestInfo().body
    if ('status' in body && e.record.getString('status') !== status) {
      const accepted = tx.findRecordsByFilter(
        'orders',
        "item = {:item} && status = 'accepted'",
        '',
        1,
        0,
        { item: item.id }
      )
      if (accepted.length)
        throw new BadRequestError('请先在「我的交易」处理已接受的购买意向')
    } else {
      e.record.set('status', status)
    }

    // 普通编辑保留由计数接口维护的最新浏览量。
    e.record.set('views', item.getInt('views'))
    e.record.set('seller', item.getString('seller'))
    e.record.set('moderationHidden', item.getBool('moderationHidden'))
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }

    // 卖家把商品标记为已售出（例如线下已经卖掉）后，
    // 还在「待处理」的意向单不会有人再处理，这里一并婉拒并通知买家，
    // 否则买家会一直看到「待处理」，也不清楚商品已经没了。
    const nextStatus = e.record.getString('status')
    if (nextStatus === 'sold' && status !== 'sold') {
      try {
        const pending = tx.findRecordsByFilter(
          'orders',
          "item = {:item} && status = 'pending'",
          '',
          0,
          0,
          { item: item.id }
        )
        const notify = require(`${__hooks}/lib/market-notification.js`)
        const title = item.getString('title')
        for (const order of pending) {
          order.set('status', 'cancelled')
          tx.save(order)
          notify(tx, {
            user: order.getString('buyer'),
            type: 'order_update',
            item: item.id,
            order: order.id,
            message: `「${title}」已被卖家标记为已售出，你的购买意向已自动结束`,
          })
        }
      } catch (err) {
        console.error('auto cancel pending orders failed: ' + err)
      }
    }
  })
}, 'items')

onRecordDeleteRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const app = e.app
  app.runInTransaction((tx) => {
    const item = tx.findRecordById('items', e.record.id)
    const accepted = tx.findRecordsByFilter(
      'orders',
      "item = {:item} && status = 'accepted'",
      '',
      1,
      0,
      { item: item.id }
    )
    if (item.getString('status') === 'reserved' || accepted.length) {
      throw new BadRequestError(
        '商品已有已接受的购买意向，请先在「我的交易」处理后再删除'
      )
    }
    e.record = item
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'items')

onRecordDeleteRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const app = e.app
  app.runInTransaction((tx) => {
    const order = tx.findRecordById('orders', e.record.id)
    if (order.getString('status') === 'accepted') {
      throw new BadRequestError('请先完成或取消这笔交易')
    }
    e.record = order
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'orders')

onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const content = e.record.getString('content').trim()
  if (!content) throw new BadRequestError('请填写留言内容')
  e.record.set('content', content)

  const app = e.app
  app.runInTransaction((tx) => {
    const item = tx.findRecordsByFilter('items', 'id = {:id}', '', 1, 0, {
      id: e.record.getString('item'),
    })[0]
    if (!item || item.getBool('moderationHidden')) {
      throw new BadRequestError('商品不存在或已隐藏，暂不可留言')
    }
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'item_comments')

onRecordAfterCreateSuccess((e) => {
  e.next()
  try {
    const comment = e.record
    const item = e.app.findRecordById('items', comment.getString('item'))
    const sellerId = item.getString('seller')
    const authorId = comment.getString('user')
    if (authorId === sellerId) return

    const author = e.app.findRecordById('users', authorId)
    const authorName =
      author.getString('nickname') || author.getString('name') || '有同学'

    const notify = require(`${__hooks}/lib/market-notification.js`)
    notify(e.app, {
      user: sellerId,
      type: 'comment',
      item: item.id,
      message: `「${authorName}」在你的「${item.getString('title')}」下留言：${comment.getString('content')}`,
    })
  } catch (err) {
    console.error('comment notification failed: ' + err)
  }
}, 'item_comments')
