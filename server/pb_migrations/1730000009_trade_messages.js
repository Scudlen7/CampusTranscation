/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const participants =
      "@request.auth.id != '' && (order.buyer = @request.auth.id || order.seller = @request.auth.id)"
    app.save(
      new Collection({
        name: 'trade_messages',
        type: 'base',
        listRule: participants,
        viewRule: participants,
        createRule:
          participants +
          " && sender = @request.auth.id && order.status = 'accepted' && @request.auth.marketRestricted = false",
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'order',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('orders').id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'sender',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('users').id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          { name: 'content', type: 'text', required: true, max: 500 },
          { name: 'created', type: 'autodate', onCreate: true },
        ],
        indexes: [
          'CREATE INDEX idx_trade_messages_order ON trade_messages (`order`, created, id)',
        ],
      })
    )
  },
  (app) => app.delete(app.findCollectionByNameOrId('trade_messages'))
)
