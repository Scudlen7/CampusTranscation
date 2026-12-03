/// <reference path="../pb_data/types.d.ts" />

const authorRules = {
  items:
    "(@request.auth.id != '' && seller = @request.auth.id) && status = 'on_sale' && @request.body.moderationHidden:isset = false",
  wishes:
    "(@request.auth.id != '' && user = @request.auth.id) && status = 'open' && @request.body.moderationHidden:isset = false",
  orders: "@request.auth.id != '' && buyer = @request.auth.id",
}

migrate(
  (app) => {
    const adminRule = '@request.auth.isAdmin = true'
    const roleGuard = '@request.body.isAdmin:isset = false'
    const restrictionGuard = '@request.body.marketRestricted:isset = false'
    const users = app.findCollectionByNameOrId('users')
    users.fields.add(new BoolField({ name: 'marketRestricted' }))
    users.createRule = `${roleGuard} && ${restrictionGuard}`
    users.updateRule = `id = @request.auth.id && ${roleGuard} && ${restrictionGuard}`
    app.save(users)

    for (const [name, rule] of Object.entries(authorRules)) {
      const collection = app.findCollectionByNameOrId(name)
      collection.createRule = `${rule} && @request.auth.isAdmin = false && @request.auth.marketRestricted = false`
      app.save(collection)
    }

    app.save(
      new Collection({
        name: 'admin_accounts',
        type: 'view',
        listRule: adminRule,
        viewRule: adminRule,
        viewQuery:
          'SELECT id, email, nickname, name, campus, isAdmin, marketRestricted, created FROM users',
      })
    )
    app.save(
      new Collection({
        name: 'admin_trades',
        type: 'view',
        listRule: adminRule,
        viewRule: adminRule,
        viewQuery: `SELECT o.id, o.item AS itemId, o.buyer AS buyerId, o.seller AS sellerId,
        o.price, o.message, o.status, o.created, o.updated, i.title AS itemTitle,
        COALESCE(NULLIF(b.nickname, ''), NULLIF(b.name, ''), b.id) AS buyerName,
        COALESCE(NULLIF(s.nickname, ''), NULLIF(s.name, ''), s.id) AS sellerName
        FROM orders o JOIN items i ON i.id = o.item
        JOIN users b ON b.id = o.buyer JOIN users s ON s.id = o.seller`,
      })
    )
    app.save(
      new Collection({
        name: 'admin_actions',
        type: 'base',
        listRule: adminRule,
        viewRule: adminRule,
        fields: [
          { name: 'actor', type: 'text', required: true },
          { name: 'actorName', type: 'text', required: true },
          { name: 'target', type: 'text', required: true },
          { name: 'targetLabel', type: 'text', required: true },
          {
            name: 'kind',
            type: 'select',
            required: true,
            values: ['items', 'wishes', 'users', 'orders'],
          },
          {
            name: 'action',
            type: 'select',
            required: true,
            values: ['hide', 'restore', 'restrict', 'unrestrict', 'cancel'],
          },
          { name: 'reason', type: 'text', required: true, max: 300 },
          { name: 'created', type: 'autodate', onCreate: true },
        ],
      })
    )
  },
  (app) => {
    for (const name of ['admin_actions', 'admin_trades', 'admin_accounts']) {
      app.delete(app.findCollectionByNameOrId(name))
    }
    const users = app.findCollectionByNameOrId('users')
    users.createRule = '@request.body.isAdmin:isset = false'
    users.updateRule =
      'id = @request.auth.id && @request.body.isAdmin:isset = false'
    users.fields.removeByName('marketRestricted')
    app.save(users)

    for (const [name, rule] of Object.entries(authorRules)) {
      const collection = app.findCollectionByNameOrId(name)
      collection.createRule = rule
      app.save(collection)
    }
  }
)
