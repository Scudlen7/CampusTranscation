/// <reference path="../pb_data/types.d.ts" />

const listingIndexes = {
  items: {
    idx_items_feed: 'status, moderationHidden, created, id',
    idx_items_seller: 'seller, created, id',
  },
  wishes: {
    idx_wishes_feed: 'status, moderationHidden, created, id',
    idx_wishes_user: 'user, created, id',
  },
  orders: {
    idx_orders_buyer: 'buyer, created, id',
    idx_orders_seller: 'seller, created, id',
    idx_orders_item_status: 'item, status',
  },
  item_comments: { idx_item_comments_timeline: 'item, created, id' },
  notifications: { idx_notifications_timeline: 'user, created, id' },
  favorites: { idx_favorites_timeline: 'user, created, id' },
}

function configureListingAccess(app, enable) {
  for (const [name, indexes] of Object.entries(listingIndexes)) {
    const collection = app.findCollectionByNameOrId(name)
    if (name === 'items') {
      const field = collection.fields.getByName('images')
      const sizes = ['80x80', '150x150', '600x600f']
      field.thumbs = (field.thumbs || []).filter(
        (size) => !sizes.includes(size)
      )
      if (enable) field.thumbs = field.thumbs.concat(sizes)
    }
    for (const [index, columns] of Object.entries(indexes)) {
      if (enable) collection.addIndex(index, false, columns, '')
      else collection.removeIndex(index)
    }
    app.save(collection)
  }
}

migrate(
  (app) => configureListingAccess(app, true),
  (app) => configureListingAccess(app, false)
)
