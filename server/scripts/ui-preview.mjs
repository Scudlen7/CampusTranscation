/**
 * UI 验收：真实浏览器走通 登录 → 市场 → 详情 → 发布 → 我的交易
 * 用法: node --env-file-if-exists=.env.local server/scripts/ui-preview.mjs
 * 截图输出: .preview/*.png
 */
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const demo = process.argv.includes('--demo')
const BASE = demo ? 'http://127.0.0.1:5174' : 'http://127.0.0.1:5173'
const DEMO_EMAIL = process.env.PB_DEMO_EMAIL || 'demo@campus.test'
const DEMO_PASSWORD = process.env.PB_DEMO_PASSWORD || 'Test123456!'
const OUT = fileURLToPath(new URL('../../.preview/', import.meta.url))

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('response', (response) => {
  const { pathname, port } = new URL(response.url())
  if (port === (demo ? '8091' : '8090') && response.status() >= 400) {
    errors.push(`${response.request().method()} ${pathname}: ${response.status()}`)
  }
})

try {
  // 1. 未登录访问首页 → 应跳到登录页
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForURL('**/sign-in**', { timeout: 15000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}01-signin.png`, fullPage: false })
  console.log('✅ 1. 未登录重定向到登录页')

  // 2. 登录
  await page.getByPlaceholder('name@campus.test').fill(DEMO_EMAIL)
  await page.getByPlaceholder('请输入密码').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: '登录' }).click()
  await page.waitForURL(BASE + '/', { timeout: 15000 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${OUT}02-market.png`, fullPage: false })
  console.log('✅ 2. 登录成功，进入市场页')

  // 3. 点开一个商品详情
  await page.locator('a[href^="/items/"]:not([href="/items/new"])').first().click()
  await page.waitForURL(/\/items\/[a-z0-9]{15}\/?$/, { timeout: 15000 })
  await page.locator('h1').waitFor({ state: 'visible' })
  await page.waitForTimeout(1500)
  assert.equal(await page.getByText('未知用户', { exact: true }).count(), 0)
  assert.equal(await page.getByText('Something went wrong!', { exact: true }).count(), 0)
  assert.deepEqual(errors, [])
  await page.screenshot({ path: `${OUT}03-detail.png`, fullPage: false })
  console.log('✅ 3. 商品详情页')

  // 4. 发布页
  await page.goto(BASE + '/items/new', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}04-publish.png`, fullPage: false })
  console.log('✅ 4. 发布商品页')

  // 5. 我的发布
  await page.goto(BASE + '/my/items', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}05-my-items.png`, fullPage: false })
  console.log('✅ 5. 我的发布页')

  // 6. 我的交易（demo 账号有 seed 的意向单）
  await page.goto(BASE + '/my/orders', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}06-my-orders.png`, fullPage: false })
  console.log('✅ 6. 我的交易页')

  // 7. 我的收藏
  await page.goto(BASE + '/my/favorites', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}07-favorites.png`, fullPage: false })
  console.log('✅ 7. 我的收藏页')

  // 8. 个人设置
  await page.goto(BASE + '/settings', { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}08-settings.png`, fullPage: false })
  console.log('✅ 8. 个人资料设置页')

  // 9. 退出登录
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: /个人菜单/ }).click()
  await page.waitForTimeout(500)
  await page.getByText('退出登录').last().click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: '退出登录' }).last().click()
  await page.waitForURL('**/sign-in**', { timeout: 10000 })
  assert.deepEqual(errors, [])
  console.log('✅ 9. 退出登录回到登录页')

  console.log('\n🎉 UI 验收全部通过！截图在 .preview/ 目录')
} catch (e) {
  await page.screenshot({ path: `${OUT}error.png` }).catch(() => {})
  console.error('❌ UI 验收失败:', e.message)
  process.exit(1)
} finally {
  await browser.close()
}
