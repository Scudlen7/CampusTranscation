import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempDisposableSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import PocketBase from 'pocketbase'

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
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const { port } = socket.address()
  await new Promise((resolve) => socket.close(resolve))
  const host = `127.0.0.1:${port}`
  const url = `http://${host}`
  const args = [
    `--dir=${database.path}`,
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
  const publish = () =>
    seller.collection('items').create({
      title: 'Kindle 阅读器',
      description: '二手 Kindle 阅读器',
      price: 20,
      condition: '全新',
      status: 'on_sale',
      seller: seller.authStore.record.id,
      category: category.id,
    })
  const createIntent = (client, item) =>
    client.collection('orders').create({
      item: item.id,
      buyer: client.authStore.record.id,
      seller: item.seller,
      price: item.price,
      status: 'pending',
    })
  const moderate = (client, record, hidden) =>
    client.send(
      `/api/campus-admin/moderation/${record.collectionName}/${record.id}`,
      { method: 'PATCH', body: { hidden } }
    )
  const view = (client, record) =>
    client.collection(record.collectionName).getOne(record.id)

  const item = await publish()
  const accepted = await createIntent(buyer, item)
  const pending = await createIntent(other, item)
  await seller.collection('orders').update(accepted.id, { status: 'accepted' })
  await assert.rejects(moderate(seller, item, true), { status: 403 })
  await assert.rejects(moderate(admin, item, 'true'), { status: 400 })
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
  await assert.rejects(
    seller.collection('items').update(item.id, { moderationHidden: false }),
    { status: 404 }
  )
  await seller
    .collection('items')
    .update(item.id, { description: '编辑后依旧隐藏' })
  assert.equal((await view(admin, item)).moderationHidden, true)
  await buyer.collection('orders').update(accepted.id, { status: 'cancelled' })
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
    (await buyer.collection('notifications').getList()).totalItems,
    0
  )
  await moderate(admin, wish, false)
  assert.equal((await view(publicClient, wish)).status, 'open')
  await publish()
  assert.equal(
    (await buyer.collection('notifications').getList()).totalItems,
    1
  )

  assert.deepEqual(await admin.send(overviewPath), {
    users: 4,
    items: 3,
    wishes: 1,
    orders: 2,
  })
  await superuser.collection('users').update(adminUser.id, { isAdmin: false })
  await assert.rejects(admin.send(overviewPath), { status: 403 })
  await assert.rejects(moderate(admin, item, true), { status: 403 })
  console.log('管理员权限、商品与许愿审核、交易与通知回归检查通过。')
} finally {
  if (backend && backend.exitCode === null) {
    const stopped = once(backend, 'exit')
    backend.kill()
    await stopped
  }
  database.remove()
}
