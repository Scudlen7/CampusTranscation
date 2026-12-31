/// <reference path="../pb_data/types.d.ts" />

onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()
  if (!e.auth || e.auth.getBool('isAdmin'))
    throw new BadRequestError('请使用学生账号提交举报')
  const report = e.record
  const kind = report.getString('kind')
  const target = report.getString('target')
  const reason = report.getString('reason').trim()
  if (!['items', 'wishes', 'item_comments'].includes(kind) || !target)
    throw new BadRequestError('举报对象无效')
  if (reason.length < 2 || reason.length > 300)
    throw new BadRequestError('请填写 2 到 300 字的举报原因')
  const app = e.app
  app.runInTransaction((tx) => {
    const subject = tx.findRecordsByFilter(
      kind,
      'id = {:target} && moderationHidden = false',
      '',
      1,
      0,
      { target }
    )[0]
    if (
      !subject ||
      (kind === 'item_comments' &&
        tx
          .findRecordById('items', subject.getString('item'))
          .getBool('moderationHidden'))
    )
      throw new BadRequestError('内容不存在或已隐藏')
    if (subject.getString(kind === 'items' ? 'seller' : 'user') === e.auth.id)
      throw new BadRequestError('不能举报自己发布的内容')
    const duplicate = tx.findRecordsByFilter(
      'reports',
      "reporter = {:reporter} && kind = {:kind} && target = {:target} && status = 'pending'",
      '',
      1,
      0,
      { reporter: e.auth.id, kind, target }
    )
    if (duplicate.length)
      throw new BadRequestError('你已举报过这条内容，管理员正在处理')
    report.set('reporter', e.auth.id)
    report.set('reason', reason)
    report.set(
      'targetLabel',
      subject.getString(kind === 'item_comments' ? 'content' : 'title')
    )
    report.set('status', 'pending')
    e.app = tx
    try {
      e.next()
    } finally {
      e.app = app
    }
  })
}, 'reports')

onRecordEnrich((e) => {
  const auth = e.requestInfo?.auth
  if (auth?.collection().name !== 'users' || !auth.getBool('isAdmin'))
    return e.next()
  const kind = e.record.getString('kind')
  const target = e.record.getString('target')
  const subject = e.app.findRecordsByFilter(kind, 'id = {:target}', '', 1, 0, {
    target,
  })[0]
  if (subject) {
    e.record.withCustomData(true)
    e.record.set('subject', {
      id: subject.id,
      collectionName: kind,
      title: subject.getString(kind === 'item_comments' ? 'content' : 'title'),
      description:
        kind === 'item_comments' ? '' : subject.getString('description'),
      images: kind === 'items' ? subject.getStringSlice('images') : [],
      hidden: subject.getBool('moderationHidden'),
      author: subject.getString(kind === 'items' ? 'seller' : 'user'),
    })
  }
  e.next()
}, 'reports')
