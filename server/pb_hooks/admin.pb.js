/// <reference path="../pb_data/types.d.ts" />

const requireAdmin = (e) => {
  if (!e.auth.getBool('isAdmin')) throw e.forbiddenError('仅管理员可访问')
  return e.next()
}

routerAdd(
  'GET',
  '/api/campus-admin/overview',
  (e) =>
    e.json(200, {
      users: e.app.countRecords('users'),
      items: e.app.countRecords('items'),
      wishes: e.app.countRecords('wishes'),
      orders: e.app.countRecords('orders'),
    }),
  $apis.requireAuth('users'),
  requireAdmin
)

routerAdd(
  'PATCH',
  '/api/campus-admin/moderation/{collection}/{id}',
  (e) => {
    const collection = e.request.pathValue('collection')
    if (collection !== 'items' && collection !== 'wishes')
      throw e.notFoundError()

    const body = e.requestInfo().body
    if (Object.keys(body).length !== 1 || typeof body.hidden !== 'boolean') {
      throw e.badRequestError('请指定有效的隐藏状态')
    }

    e.app.runInTransaction((tx) => {
      const record = tx.findRecordById(collection, e.request.pathValue('id'))
      if (record.getBool('moderationHidden') === body.hidden) return
      record.set('moderationHidden', body.hidden)
      tx.save(record)
    })
    return e.noContent(204)
  },
  $apis.requireAuth('users'),
  requireAdmin
)
