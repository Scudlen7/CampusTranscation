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
  '/api/campus-admin/actions/{kind}/{id}',
  (e) => {
    const kind = e.request.pathValue('kind')
    const { action, reason } = e.requestInfo().body
    const content = ['items', 'wishes', 'item_comments'].includes(kind)
    const validAction =
      kind === 'reports'
        ? action === 'hide' || action === 'dismiss'
        : content
          ? action === 'hide' || action === 'restore'
          : kind === 'users'
            ? action === 'restrict' || action === 'unrestrict'
            : kind === 'orders' && action === 'cancel'
    if (!validAction) throw e.badRequestError('请选择有效的处置操作')
    if (
      typeof reason !== 'string' ||
      !reason.trim() ||
      reason.trim().length > 300
    ) {
      throw e.badRequestError('请填写 1 到 300 字的处置原因')
    }

    e.app.runInTransaction((tx) => {
      const record = tx.findRecordsByFilter(kind, 'id = {:id}', '', 1, 0, {
        id: e.request.pathValue('id'),
      })[0]
      if (!record) throw e.notFoundError()
      let label = record.getString(
        kind === 'item_comments' ? 'content' : 'title'
      )
      if (kind === 'reports') {
        if (record.getString('status') !== 'pending')
          throw e.badRequestError('这条举报已经处理过了')
        const subjectKind = record.getString('kind')
        const target = record.getString('target')
        label = record.getString('targetLabel')
        if (action === 'hide') {
          const subject = tx.findRecordsByFilter(
            subjectKind,
            'id = {:target}',
            '',
            1,
            0,
            { target }
          )[0]
          if (!subject) throw e.badRequestError('内容已删除，请选择结束核查')
          subject.set('moderationHidden', true)
          tx.save(subject)
          const related = tx.findRecordsByFilter(
            'reports',
            "kind = {:kind} && target = {:target} && status = 'pending' && id != {:id}",
            '',
            0,
            0,
            { kind: subjectKind, target, id: record.id }
          )
          for (const other of related) {
            other.set('status', 'hidden')
            tx.save(other)
          }
        }
        record.set('status', action === 'hide' ? 'hidden' : 'dismissed')
      } else if (kind === 'orders') {
        const status = record.getString('status')
        if (status === 'cancelled') return
        if (status !== 'pending' && status !== 'accepted')
          throw e.badRequestError('已完成的交易不能取消')
        const syncOrderItemStatus = require(
          `${__hooks}/lib/order-item-status.js`
        )
        syncOrderItemStatus(tx, record, 'cancelled')
        record.set('status', 'cancelled')
        label = tx
          .findRecordById('items', record.getString('item'))
          .getString('title')
      } else {
        if (kind === 'users') {
          if (record.getBool('isAdmin'))
            throw e.badRequestError('管理员账号不适用此操作')
          label =
            record.getString('nickname') ||
            record.getString('name') ||
            record.getString('email') ||
            record.id
        }
        const field = content ? 'moderationHidden' : 'marketRestricted'
        const enabled = action === 'hide' || action === 'restrict'
        if (record.getBool(field) === enabled) return
        record.set(field, enabled)
      }
      tx.save(record)

      const log = new Record(tx.findCollectionByNameOrId('admin_actions'))
      log.set('actor', e.auth.id)
      log.set(
        'actorName',
        e.auth.getString('nickname') || e.auth.getString('email') || e.auth.id
      )
      log.set('target', record.id)
      log.set('targetLabel', label)
      log.set('kind', kind)
      log.set('action', action)
      log.set('reason', reason.trim())
      tx.save(log)

      if (kind === 'orders') {
        const notify = require(`${__hooks}/lib/market-notification.js`)
        for (const role of ['buyer', 'seller']) {
          notify(tx, {
            user: record.getString(role),
            type: 'order_update',
            item: record.getString('item'),
            order: record.id,
            message: `管理员已取消「${label}」的购买意向`,
          })
        }
      }
    })
    return e.noContent(204)
  },
  $apis.requireAuth('users'),
  requireAdmin
)
