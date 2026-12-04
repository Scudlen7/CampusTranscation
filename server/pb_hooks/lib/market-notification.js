/// <reference path="../../pb_data/types.d.ts" />

module.exports = function notifyMarketActivity(
  app,
  { user, type, item, order, message }
) {
  try {
    if (app.findRecordById('users', user).getBool('muteOrderUpdate')) return

    const characters = Array.from(message)
    const notification = new Record(app.findCollectionByNameOrId('notifications'))
    notification.set('user', user)
    notification.set('type', type)
    notification.set('item', item)
    if (order) notification.set('order', order)
    notification.set(
      'message',
      characters.length > 300 ? characters.slice(0, 299).join('') + '…' : message
    )
    app.save(notification)
  } catch (err) {
    console.error(`${type} notification failed: ${err}`)
  }
}
