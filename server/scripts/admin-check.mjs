import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import PocketBase, { getTokenPayload } from 'pocketbase'
import { testPort } from './test-port.mjs'

const server = fileURLToPath(new URL('../', import.meta.url))
const pocketbase = join(
  server,
  process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'
)
const database = mkdtempDisposableSync(join(tmpdir(), 'campus-admin-'))
const password = randomUUID()
const superuserEmail = 'superuser@campus.test'
const adminEmail = 'admin@campus.test'
const overviewPath = '/api/campus-admin/overview'
let backend

try {
  const host = '127.0.0.1:' + (await testPort())
  const url = `http://${host}`
  const args = [
    `--dir=${database.path}`,
    '--dev=false',
    '--migrationsDir=pb_migrations',
    '--hooksDir=pb_hooks',
  ]
  execFileSync(
    pocketbase,
    ['superuser', 'create', superuserEmail, password, ...args],
    { cwd: server }
  )
  backend = spawn(pocketbase, ['serve', `--http=${host}`, ...args], {
    cwd: server,
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  const ready = await Promise.race([
    (async () => {
      for (let attempt = 0; attempt < 100; attempt++) {
        if ((await fetch(`${url}/api/health`).catch(() => null))?.ok)
          return true
        await setTimeout(50)
      }
      return false
    })(),
    once(backend, 'exit').then(() => false),
  ])
  assert(ready, 'PocketBase 测试服务未启动')

  const provision = () =>
    execFileSync(process.execPath, [join(server, 'scripts/create-admin.mjs')], {
      env: {
        ...process.env,
        PB_URL: url,
        PB_SUPERUSER_EMAIL: superuserEmail,
        PB_SUPERUSER_PASSWORD: password,
        PB_ADMIN_EMAIL: adminEmail,
        PB_ADMIN_PASSWORD: password,
      },
    })
  provision()
  provision()

  const publicClient = new PocketBase(url)
  const admin = new PocketBase(url)
  const superuser = new PocketBase(url)
  const user = (email) => ({ email, password, passwordConfirm: password })
  const register = async (email) => {
    const client = new PocketBase(url)
    await client.collection('users').create(user(email))
    await client.collection('users').authWithPassword(email, password)
    assert.equal(client.authStore.record.isAdmin, false)
    return client
  }
  const seller = await register('seller@campus.test')
  const buyer = await register('buyer@campus.test')
  const other = await register('other@campus.test')
  const { record: adminUser } = await admin
    .collection('users')
    .authWithPassword(adminEmail, password)
  assert.equal(adminUser.isAdmin, true)
  for (const client of [seller, admin]) {
    const token = client.authStore.token
    const { exp, refreshable } = getTokenPayload(token)
    const remaining = exp - Math.floor(Date.now() / 1000)
    assert.equal(refreshable, false)
    assert(remaining > 7140 && remaining <= 7200)
    assert.equal((await client.collection('users').authRefresh()).token, token)
  }
  await superuser
    .collection('_superusers')
    .authWithPassword(superuserEmail, password)

  await assert.rejects(publicClient.send(overviewPath), { status: 401 })
  await assert.rejects(seller.send(overviewPath), { status: 403 })
  await assert.rejects(
    publicClient
      .collection('users')
      .create({ ...user('new@campus.test'), isAdmin: true }),
    { status: 400 }
  )
  await assert.rejects(
    seller
      .collection('users')
      .update(seller.authStore.record.id, { isAdmin: true }),
    { status: 404 }
  )
  await seller
    .collection('users')
    .update(seller.authStore.record.id, { nickname: '卖家' })

  const category = await superuser
    .collection('categories')
    .create({ name: '数码', slug: 'electronics' })
  const publish = (values = {}) =>
    seller.collection('items').create({
      title: 'Kindle 阅读器',
      description: '二手 Kindle 阅读器',
      price: 20,
      condition: '全新',
      status: 'on_sale',
      seller: seller.authStore.record.id,
      category: category.id,
      ...values,
    })
  const createIntent = (client, item) =>
    client.collection('orders').create({
      item: item.id,
      buyer: client.authStore.record.id,
      seller: item.seller,
      price: item.price,
      status: 'pending',
    })
  const act = (client, record, action, reason = '回归检查') =>
    client.send(
      `/api/campus-admin/actions/${record.collectionName}/${record.id}`,
      { method: 'PATCH', body: { action, reason } }
    )
  const moderate = (client, record, hidden) =>
    act(client, record, hidden ? 'hide' : 'restore')
  const view = (client, record) =>
    client.collection(record.collectionName).getOne(record.id)

  const item = await publish()
  await seller.collection('users').update(seller.authStore.record.id, {
    phone: '13800138000',
    wechat: 'seller_wx',
  })
  const accepted = await createIntent(buyer, item)
  const pending = await createIntent(other, item)
  await seller.collection('orders').update(accepted.id, { status: 'accepted' })
  assert.equal((await view(buyer, accepted)).sellerProfile.phone, '13800138000')
  await assert.rejects(seller.collection('items').delete(item.id), {
    status: 400,
  })
  await assert.rejects(moderate(seller, item, true), { status: 403 })
  await assert.rejects(act(admin, item, 'hide', '  '), { status: 400 })
  await moderate(admin, item, true)
  await moderate(admin, item, true)
  await assert.rejects(view(publicClient, item), { status: 404 })
  assert.equal((await other.collection('items').getList()).totalItems, 0)
  assert.equal((await view(buyer, item)).status, 'reserved')
  assert.equal(
    (await buyer.collection('orders').getOne(accepted.id, { expand: 'item' }))
      .expand.item.id,
    item.id
  )
  await assert.rejects(view(admin, accepted), { status: 404 })
  const inspected = await admin.collection('admin_trades').getOne(accepted.id)
  assert.equal(inspected.itemTitle, item.title)
  assert.equal(inspected.sellerName, '卖家')
  assert.equal(inspected.buyerId, buyer.authStore.record.id)
  assert(!('phone' in inspected) && !('wechat' in inspected))
  await assert.rejects(
    seller.collection('items').update(item.id, { moderationHidden: false }),
    { status: 404 }
  )
  await seller
    .collection('items')
    .update(item.id, { description: '编辑后依旧隐藏' })
  assert.equal((await view(admin, item)).moderationHidden, true)
  await buyer.collection('orders').update(accepted.id, { status: 'cancelled' })
  const cancelledOrder = await view(buyer, accepted)
  assert(
    !('phone' in cancelledOrder.sellerProfile) &&
      !('wechat' in cancelledOrder.sellerProfile)
  )
  await assert.rejects(
    seller.collection('orders').update(pending.id, { status: 'accepted' }),
    { status: 400 }
  )
  await assert.rejects(createIntent(buyer, item), { status: 400 })
  await moderate(admin, item, false)
  assert.equal((await view(publicClient, item)).status, 'on_sale')
  await seller.collection('orders').update(pending.id, { status: 'accepted' })

  const wish = await buyer.collection('wishes').create({
    title: 'Kindle 阅读器',
    status: 'open',
    user: buyer.authStore.record.id,
    category: category.id,
  })
  await moderate(admin, wish, true)
  await assert.rejects(view(publicClient, wish), { status: 404 })
  assert.equal((await view(buyer, wish)).moderationHidden, true)
  await assert.rejects(
    buyer.collection('wishes').update(wish.id, { moderationHidden: false }),
    { status: 404 }
  )
  await publish()
  assert.equal(
    (
      await buyer
        .collection('notifications')
        .getList(1, 10, { filter: "type = 'wish_match'" })
    ).totalItems,
    0
  )
  await moderate(admin, wish, false)
  assert.equal((await view(publicClient, wish)).status, 'open')
  await publish()
  assert.equal(
    (
      await buyer
        .collection('notifications')
        .getList(1, 10, { filter: "type = 'wish_match'" })
    ).totalItems,
    1
  )
  assert(
    (
      await buyer
        .collection('notifications')
        .getList(1, 10, { filter: "type = 'order_update'" })
    ).totalItems >= 1
  )
  await buyer.send('/api/notifications/read-all', { method: 'POST' })
  assert.equal(
    (
      await buyer
        .collection('notifications')
        .getList(1, 10, { filter: 'read = false' })
    ).totalItems,
    0
  )

  const freshForComment = await publish()
  const createComment = (content) =>
    buyer.collection('item_comments').create({
      item: freshForComment.id,
      user: buyer.authStore.record.id,
      content,
    })
  await assert.rejects(createComment('  '), { status: 400 })
  const commentText = '问'.repeat(300)
  const comment = await createComment(commentText)
  assert.equal(comment.content, commentText)
  const listedComment = (
    await other
      .collection('item_comments')
      .getList(1, 10, { filter: `item = '${freshForComment.id}'` })
  ).items[0]
  assert.equal(listedComment.userProfile.id, buyer.authStore.record.id)
  await seller.collection('item_comments').delete(comment.id)
  const commentNotifications = () =>
    seller.collection('notifications').getFullList({
      filter: seller.filter("type = 'comment' && item = {:item}", {
        item: freshForComment.id,
      }),
    })
  assert.equal((await commentNotifications()).length, 1)
  await seller
    .collection('users')
    .update(seller.authStore.record.id, { muteOrderUpdate: true })
  await createComment('请问支持明天中午面交吗？')
  assert.equal((await commentNotifications()).length, 1)
  await seller
    .collection('users')
    .update(seller.authStore.record.id, { muteOrderUpdate: false })

  for (const collection of [
    'admin_accounts',
    'admin_trades',
    'admin_actions',
  ]) {
    assert.equal(
      (await publicClient.collection(collection).getList()).totalItems,
      0
    )
    assert.equal((await buyer.collection(collection).getList()).totalItems, 0)
  }
  const buyerAccount = await admin
    .collection('admin_accounts')
    .getOne(buyer.authStore.record.id)
  assert.equal(buyerAccount.email, 'buyer@campus.test')
  assert(!('phone' in buyerAccount) && !('password' in buyerAccount))
  await assert.rejects(act(admin, adminUser, 'restrict'), { status: 400 })
  await assert.rejects(act(other, buyer.authStore.record, 'restrict'), {
    status: 403,
  })
  await act(admin, buyer.authStore.record, 'restrict', '复核期间暂停新交易')
  await assert.rejects(
    buyer
      .collection('users')
      .update(buyerAccount.id, { marketRestricted: false }),
    { status: 404 }
  )
  await assert.rejects(
    buyer
      .collection('wishes')
      .create({ title: '另一个许愿', status: 'open', user: buyerAccount.id }),
    { status: 400 }
  )
  const freshItem = (
    await seller
      .collection('items')
      .getList(1, 1, { filter: "status = 'on_sale'" })
  ).items[0]
  await assert.rejects(createIntent(buyer, freshItem), { status: 400 })
  const sellerAccount = seller.authStore.record
  await act(admin, sellerAccount, 'restrict')
  await assert.rejects(publish(), { status: 400 })
  await act(admin, sellerAccount, 'unrestrict')
  assert.equal((await publish()).status, 'on_sale')

  await assert.rejects(act(buyer, pending, 'cancel'), { status: 403 })
  const countOrderNotifications = async (client) =>
    (
      await client.collection('notifications').getList(1, 1, {
        filter: client.filter("type = 'order_update' && order = {:order}", {
          order: pending.id,
        }),
      })
    ).totalItems
  const [sellerNotices, buyerNotices] = await Promise.all([
    countOrderNotifications(seller),
    countOrderNotifications(other),
  ])
  await act(admin, pending, 'cancel', '违规意向')
  await act(admin, pending, 'cancel', '重复提交')
  assert.equal(await countOrderNotifications(seller), sellerNotices + 1)
  assert.equal(await countOrderNotifications(other), buyerNotices + 1)
  assert.equal((await view(other, pending)).status, 'cancelled')
  assert.equal((await view(seller, item)).status, 'on_sale')
  await act(admin, buyer.authStore.record, 'unrestrict')
  const resumed = await createIntent(buyer, freshItem)
  await seller.collection('orders').update(resumed.id, { status: 'accepted' })
  await buyer.collection('orders').update(resumed.id, { status: 'completed' })
  await assert.rejects(act(admin, resumed, 'cancel'), { status: 400 })
  const history = await admin.collection('admin_actions').getFullList()
  assert.equal(history.length, 9)
  assert(
    history.every(
      (entry) => entry.actor === adminUser.id && entry.reason.length
    )
  )
  assert.equal(
    history.filter(
      (entry) => entry.target === pending.id && entry.action === 'cancel'
    ).length,
    1
  )
  await assert.rejects(
    admin.collection('admin_actions').delete(history[0].id),
    { status: 403 }
  )
  await assert.rejects(
    admin
      .collection('admin_accounts')
      .update(buyerAccount.id, { marketRestricted: true }),
    { status: 400 }
  )

  assert.deepEqual(await admin.send(overviewPath), {
    users: 4,
    items: 5,
    wishes: 1,
    orders: 3,
  })

  const submitReport = (client, record, reason = '诱导线下转账', extra = {}) =>
    client.collection('reports').create({
      kind: record.collectionName,
      target: record.id,
      reason,
      ...extra,
    })
  const reports = (client) => client.collection('reports').getFullList()
  const subject = await publish()
  await assert.rejects(submitReport(seller, subject), { status: 400 })
  await assert.rejects(submitReport(buyer, subject, '  '), { status: 400 })
  await assert.rejects(submitReport(publicClient, subject), { status: 400 })
  await assert.rejects(submitReport(admin, subject), { status: 400 })
  await assert.rejects(
    submitReport(buyer, subject, undefined, {
      kind: 'users',
      target: sellerAccount.id,
    }),
    { status: 400 }
  )
  const report = await submitReport(buyer, subject, '  诱导转账  ', {
    reporter: other.authStore.record.id,
    status: 'dismissed',
    targetLabel: '伪造标题',
  })
  assert.equal(report.targetLabel, subject.title)
  assert.equal(report.reason, '诱导转账')
  assert.equal(report.status, 'pending')
  assert(!('subject' in report))
  await assert.rejects(submitReport(buyer, subject), { status: 400 })
  assert.equal((await reports(buyer)).length, 1)
  assert.equal((await reports(other)).length, 0)
  assert.equal((await reports(publicClient)).length, 0)
  await assert.rejects(view(seller, report), { status: 404 })
  await assert.rejects(act(buyer, report, 'hide'), { status: 403 })
  await assert.rejects(
    admin.collection('reports').update(report.id, { status: 'dismissed' }),
    { status: 403 }
  )
  const review = await view(admin, report)
  assert.equal(review.subject.title, subject.title)
  assert(!('reporter' in review) && !('phone' in review.subject))
  const duplicate = await submitReport(other, subject)
  await act(admin, report, 'hide', '存在虚假信息')
  await assert.rejects(view(publicClient, subject), { status: 404 })
  assert.equal((await view(buyer, report)).status, 'hidden')
  assert.equal((await view(other, duplicate)).status, 'hidden')
  await assert.rejects(act(admin, report, 'dismiss'), { status: 400 })
  await moderate(admin, subject, false)
  const feedback = await submitReport(seller, wish)
  await act(admin, feedback, 'dismiss', '信息已核实')
  assert.equal((await view(seller, feedback)).status, 'dismissed')
  assert.equal((await view(buyer, wish)).moderationHidden, false)
  const commentForReview = await other.collection('item_comments').create({
    item: subject.id,
    user: other.authStore.record.id,
    content: '提供二手交易信息',
  })
  const flaggedComment = await submitReport(buyer, commentForReview)
  await act(admin, flaggedComment, 'hide', '重复广告')
  await assert.rejects(view(buyer, commentForReview), { status: 404 })
  await moderate(admin, commentForReview, false)
  assert.equal((await view(buyer, commentForReview)).moderationHidden, false)
  const afterReview = await admin.collection('admin_actions').getFullList()
  assert(
    afterReview.some(
      (row) =>
        row.target === report.id &&
        row.action === 'hide' &&
        row.reason === '存在虚假信息'
    )
  )
  const missing = await publish()
  const stale = await submitReport(buyer, missing)
  await seller.collection('items').delete(missing.id)
  await assert.rejects(act(admin, stale, 'hide'), { status: 400 })
  assert.equal((await view(buyer, stale)).status, 'pending')
  await act(admin, stale, 'dismiss', '内容已由发布者删除')
  console.log('举报去重、隐私、审核、留言恢复和操作记录检查通过。')

  const shortSession = await superuser
    .collection('users')
    .impersonate(adminUser.id, 4)
  const { exp } = getTokenPayload(shortSession.authStore.token)
  const stream = await fetch(`${url}/api/realtime`, {
    signal: AbortSignal.timeout(8000),
  })
  assert.equal(stream.status, 200)
  const events = stream.body.pipeThrough(new TextDecoderStream()).getReader()
  try {
    let connect = ''
    while (!connect.includes('\n\n')) {
      const { value, done } = await events.read()
      assert.equal(done, false)
      connect += value
    }
    const { clientId } = JSON.parse(connect.match(/^data:(.*)$/m)[1])
    await shortSession.send('/api/realtime', {
      method: 'POST',
      body: { clientId, subscriptions: ['notifications/*'] },
    })
    await shortSession.send(overviewPath)
    await setTimeout(exp * 1000 - Date.now() + 20)
    await assert.rejects(shortSession.send(overviewPath), { status: 401 })
    await superuser.collection('notifications').create({
      user: adminUser.id,
      item: item.id,
      type: 'comment',
      message: '会话已到期时发送的通知',
    })
    assert.equal((await events.read()).done, true)
  } finally {
    await events.cancel().catch(() => {})
  }

  await superuser.collection('users').update(adminUser.id, { isAdmin: false })
  await assert.rejects(admin.send(overviewPath), { status: 403 })
  await assert.rejects(moderate(admin, item, true), { status: 403 })
  assert.equal(
    (await admin.collection('admin_accounts').getList()).totalItems,
    0
  )

  const privateProfile = (profile) =>
    profile?.id &&
    !('phone' in profile || 'wechat' in profile || 'name' in profile)
  await buyer.collection('users').update(buyer.authStore.record.id, {
    phone: '13900139000',
    wechat: 'buyer_wx',
  })
  const listing = await publish()
  const chosen = await createIntent(buyer, listing)
  const waiting = await createIntent(other, listing)
  const checks = {
    publicListing: privateProfile((await view(buyer, listing)).sellerProfile),
    buyerBeforeAcceptance: privateProfile(chosen.sellerProfile),
    sellerBeforeAcceptance: privateProfile(
      (await view(seller, chosen)).buyerProfile
    ),
  }
  await seller.collection('orders').update(chosen.id, { status: 'accepted' })
  checks.acceptedBuyer =
    (await view(buyer, chosen)).sellerProfile.wechat === 'seller_wx'
  checks.acceptedSeller =
    (await view(seller, chosen)).buyerProfile.phone === '13900139000'
  checks.waitlist = (await view(other, waiting)).status === 'pending'
  await buyer.collection('orders').update(chosen.id, { status: 'completed' })
  checks.sold = (await view(seller, listing)).status === 'sold'
  checks.endContact = privateProfile((await view(buyer, chosen)).sellerProfile)
  checks.closeWaiting = (await view(other, waiting)).status === 'cancelled'
  const noticesFor = async (order) =>
    (
      await other.collection('notifications').getList(1, 1, {
        filter: other.filter("order = {:id} && type = 'order_update'", {
          id: order.id,
        }),
      })
    ).totalItems
  await buyer.collection('orders').update(chosen.id, { status: 'completed' })
  checks.notifyOnce = (await noticesFor(waiting)) === 1
  const manual = await publish()
  const outstanding = await createIntent(other, manual)
  await seller.collection('items').update(manual.id, { status: 'sold' })
  checks.manualSale =
    (await view(other, outstanding)).status === 'cancelled' &&
    (await noticesFor(outstanding)) === 1
  const unclaimed = await publish()
  checks.noPhantomReservation = await seller
    .collection('items')
    .update(unclaimed.id, { status: 'reserved' })
    .then(
      () => false,
      (error) => error.status === 400
    )
  const failures = Object.keys(checks).filter((key) => !checks[key])
  console.log(
    `交易约束通过 ${Object.keys(checks).length - failures.length}/${Object.keys(checks).length}`
  )
  assert.deepEqual(failures, [])

  const meeting = await createIntent(buyer, await publish())
  const send = (client, content, sender = client.authStore.record.id) =>
    client
      .collection('trade_messages')
      .create({ order: meeting.id, sender, content })
  const messages = (client) => client.collection('trade_messages').getFullList()
  await assert.rejects(send(buyer, '尚未接受'), { status: 400 })
  await seller.collection('orders').update(meeting.id, { status: 'accepted' })
  await assert.rejects(send(other, '不相关用户'), { status: 400 })
  await assert.rejects(send(buyer, '错用身份', meeting.seller), { status: 400 })
  await assert.rejects(send(buyer, '   '), { status: 400 })
  await assert.rejects(send(seller, '问'.repeat(501)), { status: 400 })
  const proposal = await send(buyer, '  下午三点图书馆门口？  ')
  assert.equal(proposal.content, '下午三点图书馆门口？')
  assert.equal((await view(seller, proposal)).sender, meeting.buyer)
  await send(seller, '可以')
  assert.equal((await messages(buyer)).length, 2)
  for (const outsider of [publicClient, other, admin]) {
    assert.equal((await messages(outsider)).length, 0)
    await assert.rejects(view(outsider, proposal), { status: 404 })
  }
  await assert.rejects(
    buyer.collection('trade_messages').update(proposal.id, { content: '更改' }),
    { status: 403 }
  )
  const alerts = await seller.collection('notifications').getFullList({
    filter: seller.filter('order = {:id}', { id: meeting.id }),
  })
  assert.equal(alerts.length, 2)
  assert(alerts.every((n) => !n.message.includes(proposal.content)))
  await seller.collection('orders').update(meeting.id, { status: 'completed' })
  await assert.rejects(send(buyer, '已结束'), { status: 400 })
  assert.equal((await messages(seller)).length, 2)
  console.log('面交会话的收发、访问范围和结束状态回归检查通过。')
  const ask = (client, fields) =>
    client.collection('wishes').create({
      user: client.authStore.record.id,
      title: '台灯',
      description: '宿舍使用，期望可以调节亮度',
      status: 'open',
      ...fields,
    })
  const matched = async (client, product) =>
    (
      await client.collection('notifications').getList(1, 10, {
        filter: client.filter("type = 'wish_match' && item = {:item}", {
          item: product.id,
        }),
      })
    ).totalItems
  await ask(buyer, { budgetMax: 20 })
  await ask(buyer, { category: category.id, budgetMax: 20 })
  await ask(other, { budgetMax: 19.99 })
  await ask(seller, {})
  const lamp = await publish({
    title: '米家台灯 Pro',
    description: '闲置一学期',
  })
  assert.equal(
    await matched(buyer, lamp),
    1,
    'a short title matches once even with a long wish description'
  )
  assert.equal(
    await matched(other, lamp),
    0,
    'respect the budget down to the cent'
  )
  assert.equal(await matched(seller, lamp), 0)
  await buyer
    .collection('users')
    .update(buyer.authStore.record.id, { muteWishMatch: true })
  assert.equal(
    await matched(
      buyer,
      await publish({
        title: '台灯',
        description: '宿舍使用，期望可以调节亮度',
      })
    ),
    0
  )
  console.log('许愿匹配、提醒去重、预算及静音检查通过。')
  for (const fields of [
    { title: '   ' },
    { description: '  ' },
    { price: 0.009 },
    { originalPrice: 1e9 },
  ]) {
    await assert.rejects(publish(fields), { status: 400 })
  }
  await assert.rejects(ask(buyer, { budgetMax: 8.125 }), { status: 400 })
  await assert.rejects(
    seller.collection('items').update(lamp.id, { price: 12.345 }),
    { status: 400 }
  )
  assert.equal(
    (await seller.collection('items').update(lamp.id, { price: 19.99 })).price,
    19.99
  )
  console.log('商品和许愿的空白、金额边界检查通过。')

  const photo = readFileSync(new URL('../fixtures/bike.webp', import.meta.url))
  const compact = new File([photo], 'bike.webp', { type: 'image/webp' })
  const large = new File(
    [photo, new Uint8Array(160 * 1024)],
    'compact_large.webp',
    { type: 'image/webp' }
  )
  const product = await publish({ images: [compact, large] })
  assert.match(product.images[0], /^compact_bike_/)
  assert.doesNotMatch(product.images[1], /^compact_/)
  assert.deepEqual(
    (await seller.collection('items').update(product.id, { price: 25 })).images,
    product.images
  )
  console.log('小图标记、超出阈值的图片和商品编辑检查通过。')
  console.log('登录会话、后台处置、交易、商品留言与通知回归检查通过。')
} finally {
  if (backend && backend.exitCode === null) {
    const stopped = once(backend, 'exit')
    backend.kill()
    await stopped
  }
  database.remove()
}
