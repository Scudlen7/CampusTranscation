/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const visibility =
      "@request.auth.id != '' && (reporter = @request.auth.id || @request.auth.isAdmin = true)"
    app.save(
      new Collection({
        name: 'reports',
        type: 'base',
        listRule: visibility,
        viewRule: visibility,
        createRule: "@request.auth.id != '' && @request.auth.isAdmin = false",
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'reporter',
            type: 'relation',
            hidden: true,
            required: true,
            collectionId: app.findCollectionByNameOrId('users').id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'kind',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['items', 'wishes', 'item_comments'],
          },
          { name: 'target', type: 'text', required: true, max: 64 },
          { name: 'targetLabel', type: 'text', required: true, max: 300 },
          { name: 'reason', type: 'text', required: true, min: 2, max: 300 },
          {
            name: 'status',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['pending', 'hidden', 'dismissed'],
          },
          { name: 'created', type: 'autodate', onCreate: true },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          "CREATE UNIQUE INDEX idx_pending_reports ON reports (reporter, kind, target) WHERE status = 'pending'",
          'CREATE INDEX idx_reports_queue ON reports (status, created, id)',
        ],
      })
    )
    const actions = app.findCollectionByNameOrId('admin_actions')
    for (const [field, values] of [
      ['kind', ['reports', 'item_comments']],
      ['action', ['dismiss']],
    ]) {
      const option = actions.fields.getByName(field)
      option.values = option.values.concat(values)
    }
    app.save(actions)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('reports'))
    const actions = app.findCollectionByNameOrId('admin_actions')
    for (const field of ['kind', 'action']) {
      const option = actions.fields.getByName(field)
      option.values = option.values.filter(
        (value) => !['reports', 'item_comments', 'dismiss'].includes(value)
      )
    }
    app.save(actions)
  }
)
