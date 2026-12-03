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
    const fields = item
      ? ['nickname', 'avatar', 'campus', 'bio']
      : ['nickname', 'phone', 'wechat']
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
    const isSeller = order.getString('seller') === e.auth.id
    const isBuyer = order.getString('buyer') === e.auth.id
    const allowed =
      (isSeller || isBuyer) &&
      (status === previous ||
        (previous === 'pending' &&
          (status === 'cancelled' || (isSeller && status === 'accepted'))) ||
        (previous === 'accepted' &&
          (status === 'cancelled' || status === 'completed')))
    if (!allowed)
      throw new BadRequestError('这笔意向单的状态已变化，请刷新后再操作')

    if (
      status !== previous &&
      (status === 'accepted' || previous === 'accepted')
    ) {
      const item = tx.findRecordById('items', order.getString('item'))
      const otherAccepted = tx.findRecordsByFilter(
        'orders',
        "item = {:item} && status = 'accepted' && id != {:id}",
        '',
        1,
        0,
        { item: item.id, id: order.id }
      )
      if (
        status === 'accepted' &&
        (otherAccepted.length ||
          item.getString('status') !== 'on_sale' ||
          item.getBool('moderationHidden'))
      ) {
        throw new BadRequestError('商品已被预订或已下架，当前无法接受这笔意向')
      }
      if (!otherAccepted.length) {
        item.set(
          'status',
          { accepted: 'reserved', completed: 'sold', cancelled: 'on_sale' }[
            status
          ]
        )
        tx.save(item)
      }
    }

    order.set('status', status)
    e.record = order
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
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
