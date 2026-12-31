/// <reference path="../pb_data/types.d.ts" />

// ---------------------------------------------------------------------------
// 心仪许愿栏 & 通知
//
// ---------------------------------------------------------------------------

// 匹配在商品落库之后执行；任何异常都不能影响卖家发布商品，只记录日志
onRecordAfterCreateSuccess((e) => {
  e.next()
  const item = e.record
  if (
    item.getBool('moderationHidden') ||
    item.getString('status') !== 'on_sale'
  )
    return

  try {
    // 许愿文本里频繁出现、但不足以说明"想要什么"的词，不参与匹配
    const STOPWORDS = [
      '二手',
      '全新',
      '九成',
      '成新',
      '想买',
      '想要',
      '求购',
      '求助',
      '一个',
      '一些',
      '有没有',
      '转让',
      '出售',
      '低价',
      '便宜',
      '同学',
      '学长',
      '学姐',
      '急需',
      '长期',
      '可以',
      '能够',
      '使用',
      '其他',
      '价格',
      '多少',
      '学校',
      '校区',
      '面交',
      '自提',
      '包邮',
      '优先',
      '最好',
      '大概',
      '左右',
      '教材',
      '东西',
      '或者',
      '还是',
      '正品',
      '随便',
      '都行',
    ]

    // 从文本中提取去重关键词：英文/数字取整词，中文按 2 字片段切分
    function extractKeywords(text) {
      const source = String(text || '').toLowerCase()
      const seen = new Set()
      for (const word of source.match(/[a-z0-9]+/g) || []) {
        if (word.length >= 2 && STOPWORDS.indexOf(word) === -1) seen.add(word)
      }
      for (const run of source.match(/[\u4e00-\u9fa5]+/g) || []) {
        if (run.length === 2) {
          if (STOPWORDS.indexOf(run) === -1) seen.add(run)
        } else {
          for (let i = 0; i + 2 <= run.length; i++) {
            const slice = run.slice(i, i + 2)
            if (STOPWORDS.indexOf(slice) === -1) seen.add(slice)
          }
        }
      }
      return Array.from(seen)
    }

    // 商品与许愿是否相关：命中的关键词数量需达到阈值
    // （关键词较多时至少命中 2 个，只有一个关键词时命中即算）
    function isRelated(wish, text) {
      const title = wish.getString('title').trim().toLowerCase()
      // A short exact title is useful even if the description adds many unrelated keywords.
      if (extractKeywords(title).length && text.includes(title)) return true
      const keywords = extractKeywords(
        title + ' ' + wish.getString('description')
      )
      if (!keywords.length) return false
      let hits = 0
      for (const keyword of keywords) {
        if (text.indexOf(keyword) !== -1) hits++
      }
      return hits >= Math.min(2, keywords.length)
    }

    const seller = item.getString('seller')
    const itemCategory = item.getString('category')
    const itemPrice = item.getFloat('price')
    const text = (
      item.getString('title') +
      ' ' +
      item.getString('description')
    ).toLowerCase()

    const wishes = e.app.findRecordsByFilter(
      'wishes',
      "status = 'open' && moderationHidden = false && user != {:seller} && user.muteWishMatch = false && (category = '' || category = {:category}) && (budgetMax = 0 || budgetMax >= {:price})",
      '-created,-id',
      0,
      0,
      { seller, category: itemCategory, price: itemPrice }
    )
    if (!wishes.length) return

    const notifications = e.app.findCollectionByNameOrId('notifications')
    const matches = new Map()
    for (const wish of wishes) {
      const wisher = wish.getString('user')
      if (!matches.has(wisher) && isRelated(wish, text))
        matches.set(wisher, wish)
    }
    if (!matches.size) return

    // Keep text matching out of the write transaction.
    e.app.runInTransaction((tx) => {
      for (const [wisher, wish] of matches) {
        const notification = new Record(notifications)
        notification.set('user', wisher)
        notification.set('type', 'wish_match')
        notification.set('wish', wish.id)
        notification.set('item', item.id)
        notification.set(
          'message',
          '有卖家发布了与你许愿「' +
            wish.getString('title') +
            '」相关的商品：' +
            item.getString('title') +
            '（¥' +
            item.getString('price') +
            '），快去看看吧'
        )
        notification.set('read', false)
        tx.save(notification)
      }
    })
  } catch (err) {
    console.error('wish match failed for item ' + e.record.id + ': ' + err)
  }
}, 'items')

// 批量标记当前用户所有未读通知为已读
routerAdd(
  'POST',
  '/api/notifications/read-all',
  (e) => {
    let updated = 0
    e.app.runInTransaction((tx) => {
      const unread = tx.findRecordsByFilter(
        'notifications',
        'user = {:user} && read = false',
        '',
        0,
        0,
        { user: e.auth.id }
      )
      for (const record of unread) {
        record.set('read', true)
        tx.save(record)
        updated++
      }
    })
    return e.json(200, { updated })
  },
  $apis.requireAuth('users')
)

// 通知只允许本人标记已读，不能修改其他字段
onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  const body = e.requestInfo().body
  if (Object.keys(body).some((field) => field !== 'read')) {
    throw new BadRequestError('通知只能标记为已读')
  }
  e.next()
}, 'notifications')

// 许愿与商品留言公开浏览时，补充发布者的公开展示信息（users 集合不对外公开）
onRecordEnrich(
  (e) => {
    const col = e.record.collection().name
    if (col !== 'wishes' && col !== 'item_comments') return e.next()

    let user
    try {
      user = e.app.findRecordById('users', e.record.getString('user'))
    } catch {
      return e.next()
    }
    e.record.withCustomData(true)
    e.record.set('userProfile', {
      id: user.id,
      nickname: user.getString('nickname'),
      avatar: user.getString('avatar'),
      campus: user.getString('campus'),
    })
    e.next()
  },
  'wishes',
  'item_comments'
)
