/// <reference path="../pb_data/types.d.ts" />

// 校园二手交易平台 — 初始集合结构
migrate(
  (app) => {
    // ---------- categories: 商品分类 ----------
    const categories = new Collection({
      name: 'categories',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: null, // 仅超级用户
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'name', type: 'text', required: true, max: 40 },
        { name: 'slug', type: 'text', required: true, max: 40 },
        { name: 'sort', type: 'number', onlyInt: true },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(categories)

    // ---------- items: 二手商品 ----------
    const items = new Collection({
      name: 'items',
      type: 'base',
      // 公开浏览
      listRule: '',
      viewRule: '',
      // 登录用户发布，且 seller 必须是本人、初始状态为在售
      createRule:
        "@request.auth.id != '' && seller = @request.auth.id && status = 'on_sale'",
      // 仅卖家本人可改
      updateRule: 'seller = @request.auth.id',
      // 仅卖家本人可删
      deleteRule: 'seller = @request.auth.id',
      fields: [
        { name: 'title', type: 'text', required: true, min: 2, max: 60 },
        { name: 'description', type: 'text', required: true, max: 2000 },
        { name: 'price', type: 'number', required: true, min: 0 },
        { name: 'originalPrice', type: 'number', min: 0 },
        {
          name: 'condition',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['全新', '几乎全新', '轻微使用痕迹', '明显使用痕迹'],
        },
        {
          name: 'category',
          type: 'relation',
          required: true,
          collectionId: categories.id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        {
          name: 'seller',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'images',
          type: 'file',
          maxSelect: 9,
          maxSize: 5242880, // 5MB
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        },
        { name: 'location', type: 'text', max: 100 },
        { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['on_sale', 'reserved', 'sold', 'off_shelf'] },
        { name: 'views', type: 'number', onlyInt: true },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(items)

    // ---------- favorites: 收藏 ----------
    const favorites = new Collection({
      name: 'favorites',
      type: 'base',
      listRule: 'user = @request.auth.id',
      viewRule: 'user = @request.auth.id',
      createRule: "@request.auth.id != '' && user = @request.auth.id",
      deleteRule: 'user = @request.auth.id',
      updateRule: null,
      fields: [
        {
          name: 'user',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'item',
          type: 'relation',
          required: true,
          collectionId: items.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(favorites)

    // ---------- orders: 交易订单（意向单） ----------
    const orders = new Collection({
      name: 'orders',
      type: 'base',
      // 买家或卖家可见
      listRule: 'buyer = @request.auth.id || seller = @request.auth.id',
      viewRule: 'buyer = @request.auth.id || seller = @request.auth.id',
      // 登录用户下单，buyer 必须是本人
      createRule: "@request.auth.id != '' && buyer = @request.auth.id",
      // 买家或卖家可更新（状态流转）
      updateRule: 'buyer = @request.auth.id || seller = @request.auth.id',
      // 买家或卖家可取消性删除
      deleteRule: 'buyer = @request.auth.id || seller = @request.auth.id',
      fields: [
        {
          name: 'item',
          type: 'relation',
          required: true,
          collectionId: items.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'buyer',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'seller',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'price', type: 'number', required: true, min: 0 },
        { name: 'message', type: 'text', max: 200 },
        {
          name: 'status',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['pending', 'accepted', 'completed', 'cancelled'],
        },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(orders)

    // ---------- users: 扩展自带 auth 集合 ----------
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    users.fields.add(
      new Field({
        name: 'nickname',
        type: 'text',
        max: 30,
      })
    )
    users.fields.add(
      new Field({
        name: 'phone',
        type: 'text',
        max: 20,
      })
    )
    users.fields.add(
      new Field({
        name: 'wechat',
        type: 'text',
        max: 40,
      })
    )
    users.fields.add(
      new Field({
        name: 'campus',
        type: 'select',
        maxSelect: 1,
        values: ['东校区', '西校区', '南校区'],
      })
    )
    users.fields.add(
      new Field({
        name: 'bio',
        type: 'text',
        max: 200,
      })
    )
    app.save(users)
  },
  (app) => {
    // ---------- 回滚 ----------
    for (const name of ['orders', 'favorites', 'items', 'categories']) {
      try {
        app.delete(app.findCollectionByNameOrId(name))
      } catch {
        /* ignore */
      }
    }
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    for (const fname of ['nickname', 'phone', 'wechat', 'campus', 'bio']) {
      try {
        users.fields.removeByName(fname)
      } catch {
        /* ignore */
      }
    }
    app.save(users)
  }
)
