/// <reference path="../pb_data/types.d.ts" />

const contentOwners = { items: 'seller', wishes: 'user' }

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const roleGuard = '@request.body.isAdmin:isset = false'
    users.fields.add(new BoolField({ name: 'isAdmin' }))
    users.createRule = roleGuard
    users.updateRule = `id = @request.auth.id && ${roleGuard}`
    app.save(users)

    for (const [name, owner] of Object.entries(contentOwners)) {
      const collection = app.findCollectionByNameOrId(name)
      const ownerAccess = `(@request.auth.id != '' && ${owner} = @request.auth.id)`
      const visibility = `moderationHidden = false || ${ownerAccess} || @request.auth.isAdmin = true`
      const fieldGuard = '@request.body.moderationHidden:isset = false'
      const initialStatus = name === 'items' ? 'on_sale' : 'open'

      collection.fields.add(new BoolField({ name: 'moderationHidden' }))
      collection.listRule = visibility
      collection.viewRule =
        name === 'items'
          ? `${visibility} || (@request.auth.id != '' && orders_via_item.buyer ?= @request.auth.id)`
          : visibility
      collection.createRule = `${ownerAccess} && status = '${initialStatus}' && ${fieldGuard}`
      collection.updateRule = `${owner} = @request.auth.id && ${fieldGuard}`
      app.save(collection)
    }
  },
  (app) => {
    for (const [name, owner] of Object.entries(contentOwners)) {
      const collection = app.findCollectionByNameOrId(name)
      const initialStatus = name === 'items' ? 'on_sale' : 'open'
      collection.listRule = ''
      collection.viewRule = ''
      collection.createRule = `@request.auth.id != '' && ${owner} = @request.auth.id && status = '${initialStatus}'`
      collection.updateRule = `${owner} = @request.auth.id`
      collection.fields.removeByName('moderationHidden')
      app.save(collection)
    }

    const users = app.findCollectionByNameOrId('users')
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.fields.removeByName('isAdmin')
    app.save(users)
  }
)
