/**
 * 端到端业务流程验证：模拟前端对 PocketBase 的所有关键调用
 * 用法: node --env-file-if-exists=.env.local server/scripts/e2e-check.mjs
 */
const BASE = 'http://127.0.0.1:8090'
const DEMO_EMAIL = process.env.PB_DEMO_EMAIL || 'demo@campus.test'
const SELLER_EMAIL = process.env.PB_SELLER_EMAIL || 'xiaoyu@campus.test'
const TEST_PASSWORD = 'Test123456!'
const DEMO_PASSWORD = process.env.PB_DEMO_PASSWORD || TEST_PASSWORD

let TOKEN = ''
let AUTH = ''

function passwordFor(email) {
  return email === SELLER_EMAIL ? process.env.PB_SELLER_PASSWORD || TEST_PASSWORD : TEST_PASSWORD
}

async function api(path, { method = 'GET', body, formData, auth = true } = {}) {
  const headers = {}
  if (auth && TOKEN) headers.Authorization = TOKEN
  let payload
  if (formData) payload = formData
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = text
  }
  return { status: res.status, ok: res.ok, data: json }
}

function assert(ok, label, extra = '') {
  if (ok) console.log(`  ✅ ${label}`)
  else {
    console.error(`  ❌ ${label} ${extra}`)
    process.exitCode = 1
  }
}

async function login(email, password) {
  const r = await api('/api/collections/users/auth-with-password', {
    method: 'POST',
    body: { identity: email, password },
    auth: false,
  })
  TOKEN = r.data.token
  return r.data.record
}

async function loginSuperuser() {
  const r = await api('/api/collections/_superusers/auth-with-password', {
    method: 'POST',
    body: {
      identity: process.env.PB_SUPERUSER_EMAIL,
      password: process.env.PB_SUPERUSER_PASSWORD,
    },
    auth: false,
  })
  if (!r.ok) throw new Error('超级用户登录失败，请检查 PB_SUPERUSER_EMAIL 和 PB_SUPERUSER_PASSWORD')
  const prev = TOKEN
  TOKEN = r.data.token
  return () => {
    TOKEN = prev
  }
}

async function superuserQuery(path) {
  const restore = await loginSuperuser()
  try {
    return await api(path)
  } finally {
    restore()
  }
}

async function main() {
  console.log('== 1. 公开浏览（未登录）==')
  let r = await api('/api/collections/items/records?perPage=5&filter=(status%3D%27on_sale%27)', { auth: false })
  assert(r.ok && r.data.items.length > 0, `公开读取在售商品 (共${r.data.totalItems}件)`)
  r = await api('/api/collections/categories/records', { auth: false })
  assert(r.ok && r.data.items.length === 8, '公开读取分类')

  console.log('== 2. 登录 ==')
  const demo = await login(DEMO_EMAIL, DEMO_PASSWORD)
  assert(!!demo?.id, 'demo 用户登录成功')
  r = await api('/api/collections/users/records?filter=(email%3D%27nope%40x.test%27)', { auth: false })
  const badLogin = await api('/api/collections/users/auth-with-password', {
    method: 'POST',
    body: { identity: DEMO_EMAIL, password: 'wrong' },
    auth: false,
  })
  assert(badLogin.status === 400, '错误密码被拒绝 (400)')

  console.log('== 3. 发布商品（含图片）==')
  // 1x1 红色 PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  )
  const fd = new FormData()
  fd.append('title', '【验证】测试商品 - 请忽略')
  fd.append('description', '这是 e2e 验证脚本创建的测试商品，稍后会删除。')
  fd.append('price', '9.9')
  fd.append('category', (await api('/api/collections/categories/records?filter=(slug%3D%27others%27)')).data.items[0].id)
  fd.append('condition', '几乎全新')
  fd.append('seller', demo.id)
  fd.append('status', 'on_sale')
  fd.append('images', new Blob([png], { type: 'image/png' }), 'test.png')
  r = await api('/api/collections/items/records', { method: 'POST', formData: fd })
  assert(r.ok && r.data.id, '登录用户发布带图商品')
  const myItem = r.data

  // 校验 seller 必须是本人
  const fd2 = new FormData()
  fd2.append('title', 'x'.repeat(10))
  fd2.append('description', 'x'.repeat(20))
  fd2.append('price', '1')
  fd2.append('category', myItem.category)
  fd2.append('condition', '全新')
  fd2.append('seller', 'fake_user_id')
  fd2.append('status', 'on_sale')
  r = await api('/api/collections/items/records', { method: 'POST', formData: fd2 })
  assert(r.status === 400 || r.status === 404, '伪冒 seller 发布被拒绝')

  console.log('== 4. 编辑 / 上下架 / 浏览量 ==')
  r = await api(`/api/collections/items/records/${myItem.id}`, {
    method: 'PATCH',
    body: { status: 'off_shelf' },
  })
  assert(r.ok && r.data.status === 'off_shelf', '卖家下架自己的商品')
  r = await api(`/api/collections/items/records/${myItem.id}`, {
    method: 'PATCH',
    body: { status: 'on_sale' },
  })
  assert(r.ok && r.data.status === 'on_sale', '卖家重新上架')

  console.log('== 5. 越权测试 ==')
  // demo 尝试改别人的商品
  const favorites = (await api('/api/collections/favorites/records?perPage=100')).data.items
  const otherItems = (await api('/api/collections/items/records?perPage=50')).data.items
  const otherItem = otherItems.find((item) =>
    item.seller !== demo.id && item.status === 'on_sale' && !favorites.some((favorite) => favorite.item === item.id)
  )
  if (!otherItem) throw new Error('找不到可用于验收的未收藏在售商品，请先导入种子数据')
  r = await api(`/api/collections/items/records/${otherItem.id}`, {
    method: 'PATCH',
    body: { price: 0 },
  })
  assert(!r.ok, '修改他人商品被拒绝')
  r = await api(`/api/collections/items/records/${otherItem.id}`, {
    method: 'DELETE',
  })
  assert(!r.ok, '删除他人商品被拒绝')

  console.log('== 6. 收藏 ==')
  r = await api('/api/collections/favorites/records', {
    method: 'POST',
    body: { user: demo.id, item: otherItem.id },
  })
  assert(r.ok && r.data.id, '收藏他人商品')
  const favId = r.data.id
  r = await api('/api/collections/favorites/records', {
    method: 'POST',
    body: { user: otherItem.seller, item: otherItem.id },
  })
  assert(!r.ok, '替他人收藏被拒绝')
  r = await api(`/api/collections/favorites/records/${favId}`, {
    method: 'DELETE',
  })
  assert(r.ok, '取消收藏')

  console.log('== 7. 交易全流程 ==')
  r = await api('/api/collections/orders/records', {
    method: 'POST',
    body: {
      item: otherItem.id,
      buyer: demo.id,
      seller: otherItem.seller,
      price: otherItem.price,
      message: '今晚东区食堂面交？',
      status: 'pending',
    },
  })
  assert(r.ok && r.data.id, '买家发起购买意向')
  const order = r.data
  const orderId = r.data.id

  // 买家读订单
  r = await api(`/api/collections/orders/records/${orderId}`)
  assert(r.ok, '买家可读自己的意向单')
  // 无关用户读订单（找一个既不是买家也不是卖家的人）
  const allUsers = (await superuserQuery('/api/collections/users/records?perPage=50'))
    .data.items
  const otherItemSeller = allUsers.find((u) => u.id === otherItem.seller)
  const bystander = allUsers.find(
    (u) => u.id !== demo.id && u.id !== otherItem.seller
  )
  await login(bystander.email, passwordFor(bystander.email))
  r = await api(`/api/collections/orders/records/${orderId}`)
  assert(!r.ok, '无关用户读取订单被拒绝')

  // 卖家接受
  await login(otherItemSeller.email, passwordFor(otherItemSeller.email))
  r = await api(`/api/collections/orders/records/${orderId}`, {
    method: 'PATCH',
    body: { status: 'accepted' },
  })
  assert(r.ok && r.data.status === 'accepted', '卖家接受意向')
  r = await api(`/api/collections/items/records/${otherItem.id}`, {
    method: 'PATCH',
    body: { status: 'reserved' },
  })
  assert(r.ok && r.data.status === 'reserved', '商品标记为已预订')

  // 完成交易
  r = await api(`/api/collections/orders/records/${orderId}`, {
    method: 'PATCH',
    body: { status: 'completed' },
  })
  assert(r.ok && r.data.status === 'completed', '卖家确认交易完成')
  r = await api(`/api/collections/items/records/${otherItem.id}`, {
    method: 'PATCH',
    body: { status: 'sold' },
  })
  assert(r.ok && r.data.status === 'sold', '商品标记为已售出')

  // 恢复：取消订单让商品回到在售（保持 seed 数据干净）
  r = await api(`/api/collections/orders/records/${orderId}`, {
    method: 'PATCH',
    body: { status: 'cancelled' },
  })
  r = await api(`/api/collections/items/records/${otherItem.id}`, {
    method: 'PATCH',
    body: { status: 'on_sale' },
  })
  assert(r.ok, '恢复演示数据（商品回到在售）')

  const restore = await loginSuperuser()
  try {
    r = await api(`/api/collections/orders/records/${orderId}`, { method: 'DELETE' })
    assert(r.ok, '清理测试意向单')
  } finally {
    restore()
  }

  console.log('== 8. 清理测试商品 ==')
  await login(DEMO_EMAIL, DEMO_PASSWORD)
  r = await api(`/api/collections/items/records/${myItem.id}`, {
    method: 'DELETE',
  })
  assert(r.ok, '删除自己的测试商品')

  if (!process.exitCode) console.log('\n🎉 全部端到端校验通过！')
}

main().catch((e) => {
  console.error('❌ E2E 脚本异常:', e.message)
  process.exit(1)
})
