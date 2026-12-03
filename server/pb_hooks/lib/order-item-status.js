function syncOrderItemStatus(tx, order, status) {
  const previous = order.getString('status')
  if (status === previous || (status !== 'accepted' && previous !== 'accepted'))
    return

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
      { accepted: 'reserved', completed: 'sold', cancelled: 'on_sale' }[status]
    )
    tx.save(item)
  }
}

module.exports = syncOrderItemStatus
