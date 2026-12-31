/// <reference path="../pb_data/types.d.ts" />

onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const content = e.record.getString('content').trim()
  if (!content) throw new BadRequestError('请输入消息内容')
  e.record.set('content', content)

  // The order may have closed since the collection rule was evaluated.
  const app = e.app
  app.runInTransaction((tx) => {
    const order = tx.findRecordById('orders', e.record.getString('order'))
    if (order.getString('status') !== 'accepted')
      throw new BadRequestError('仅已接受且未结束的交易可以发送消息')
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'trade_messages')

onRecordAfterCreateSuccess((e) => {
  e.next()
  try {
    const order = e.app.findRecordById('orders', e.record.getString('order'))
    const buyer = order.getString('buyer')
    const seller = order.getString('seller')
    const item = e.app.findRecordById('items', order.getString('item'))
    const notify = require(`${__hooks}/lib/market-notification.js`)
    notify(e.app, {
      user: e.record.getString('sender') === buyer ? seller : buyer,
      type: 'order_update',
      item: item.id,
      order: order.id,
      message: `「${item.getString('title')}」有新的面交消息`,
    })
  } catch (error) {
    console.error('trade message notification failed: ' + error)
  }
}, 'trade_messages')
