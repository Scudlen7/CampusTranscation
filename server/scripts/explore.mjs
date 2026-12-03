/**
 * 深度体验：用演示账号把每个功能真实操作一遍，记录问题
 * 输出：控制台问题清单 + 截图到 .preview/explore/
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://localhost:5173'
const PB = 'http://127.0.0.1:8090'
const OUT = new URL('../../.preview/explore/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
mkdirSync(OUT, { recursive: true })

const issues = []
const consoleErrors = []
const badResponses = []

function log(step, msg) {
  console.log(`[${step}] ${msg}`)
}
function pass(step, msg) {
  console.log(`  ✅ ${msg}`)
}
function fail(step, msg, detail = '') {
  console.log(`  ❌ ${msg} ${detail}`)
  issues.push({ step, msg, detail })
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

let currentStep = 'init'
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    const text = m.text()
    if (text.includes('React DevTools') || text.includes('[vite]')) return
    consoleErrors.push({ step: currentStep, type: m.type(), text: text.slice(0, 300) })
  }
})
page.on('pageerror', (e) => {
  consoleErrors.push({ step: currentStep, type: 'pageerror', text: e.message.slice(0, 300) })
})
page.on('response', (r) => {
  const url = r.url()
  if (url.includes(PB) && r.status() >= 400) {
    badResponses.push({ step: currentStep, status: r.status(), url: url.replace(PB, '').slice(0, 180) })
  }
})

const ITEM_LINK = 'a[href^="/items/"]:not([href="/items/new"])'
async function textCount() {
  return await page.locator(`${ITEM_LINK}:visible`).count()
}
async function goto(path) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
}
async function login(email, password) {
  await goto('/sign-in')
  await page.getByPlaceholder('name@campus.test').fill(email)
  await page.getByPlaceholder('请输入密码').fill(password)
  await page.getByRole('button', { name: '登录' }).click()
  await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 })
  await page.waitForTimeout(1000)
}

try {
  // ============ 1. 登录 ============
  currentStep = '1-登录'
  log(currentStep, '用 demo 账号登录')
  await login('demo@campus.test', 'Test123456!')
  pass(currentStep, '登录成功进入市场')

  // ============ 2. 市场筛选 ============
  currentStep = '2-市场筛选'
  await goto('/')
  const allCount = await textCount()
  if (allCount > 0) pass(currentStep, `市场显示 ${allCount} 个商品链接`)
  else fail(currentStep, '市场无商品')

  // 搜索
  await page.getByPlaceholder('搜索商品关键词…').fill('Kindle')
  await page.waitForTimeout(1200)
  const searchCount = await textCount()
  log(currentStep, `搜索 "Kindle" -> ${searchCount} 件`)
  const searchTitles = await page.locator(`${ITEM_LINK}`).allTextContents()
  if (searchCount > 0 && searchTitles.some((t) => t.includes('Kindle'))) {
    pass(currentStep, '搜索结果包含 Kindle')
  } else {
    fail(currentStep, '搜索 Kindle 无结果或结果错误', `titles=${searchTitles.slice(0, 3)}`)
  }

  // 清空搜索
  await page.getByPlaceholder('搜索商品关键词…').fill('')
  await page.waitForTimeout(1200)

  // 分类筛选（数码电子）
  const catBtn = page.getByRole('button', { name: '数码电子', exact: true })
  if (await catBtn.count()) {
    await catBtn.click()
    await page.waitForTimeout(800)
    const catCount = await textCount()
    log(currentStep, `分类「数码电子」-> ${catCount} 件`)
    if (catCount > 0 && catCount < allCount) pass(currentStep, '分类筛选生效')
    else fail(currentStep, '分类筛选结果异常', `count=${catCount}`)
    await page.getByRole('button', { name: '全部分类', exact: true }).click()
    await page.waitForTimeout(500)
  } else {
    fail(currentStep, '分类按钮未找到')
  }

  // 价格筛选 0-50
  await page.getByPlaceholder('最低价').fill('0')
  await page.getByPlaceholder('最高价').fill('50')
  await page.waitForTimeout(1500)
  const priceCount = await textCount()
  log(currentStep, `价格 0-50 -> ${priceCount} 件`)
  if (priceCount > 0 && priceCount < allCount) pass(currentStep, '价格筛选生效')
  else fail(currentStep, '价格筛选结果异常', `count=${priceCount}`)

  // 验证价格确实都在范围内（读卡片价格）
  const priceTexts = await page.locator('.text-lg.font-bold.text-primary').allTextContents()
  const over50 = priceTexts.filter((t) => {
    const n = Number(t.replace(/[^\d.]/g, ''))
    return n > 50
  })
  if (over50.length === 0) pass(currentStep, '价格筛选结果全部 ≤50')
  else fail(currentStep, '价格筛选有超范围商品', over50.join(','))

  await page.getByPlaceholder('最低价').fill('')
  await page.getByPlaceholder('最高价').fill('')
  await page.waitForTimeout(1200)

  // 排序：价格从低到高
  await page.locator('button[role="combobox"]').last().click()
  await page.getByRole('option', { name: '价格从低到高' }).click()
  await page.waitForTimeout(800)
  const sortedPrices = (await page.locator('.text-lg.font-bold.text-primary').allTextContents())
    .map((t) => Number(t.replace(/[^\d.]/g, '')))
  const isAsc = sortedPrices.every((v, i, a) => i === 0 || a[i - 1] <= v)
  if (isAsc && sortedPrices.length > 1) pass(currentStep, `价格升序正确: ${sortedPrices.slice(0, 4)}`)
  else fail(currentStep, '价格排序异常', JSON.stringify(sortedPrices.slice(0, 8)))

  // 恢复默认排序
  await page.locator('button[role="combobox"]').last().click()
  await page.getByRole('option', { name: '最新发布' }).click()
  await page.waitForTimeout(600)

  // ============ 3. 详情页 ============
  currentStep = '3-详情'
  await goto('/')
  await page.locator(`${ITEM_LINK}`).first().click()
  await page.waitForURL('**/items/**')
  await page.waitForTimeout(1000)
  const detailTitle = await page.locator('h1').first().textContent()
  pass(currentStep, `打开商品: ${detailTitle?.slice(0, 20)}`)

  // 缩略图切换
  const thumbs = page.locator('button img[alt^="图片"]')
  if ((await thumbs.count()) > 1) {
    await thumbs.nth(1).click()
    await page.waitForTimeout(300)
    const bigImg = page.locator('img[alt="' + detailTitle + '"]').first()
    const src = await bigImg.getAttribute('src')
    if (src?.includes('image-1')) pass(currentStep, '多图切换生效')
    else log(currentStep, `多图切换 src=${src?.slice(-40)}（需人工确认）`)
  }

  // 收藏（详情页的心形按钮）
  const favBtn = page.getByRole('button', { name: '收藏' })
  if (await favBtn.count()) {
    const before = await favBtn.count()
    await favBtn.first().click()
    await page.waitForTimeout(600)
    const after = await page.getByRole('button', { name: '取消收藏' }).count()
    if (after > 0) pass(currentStep, '详情页收藏成功')
    else fail(currentStep, '详情页收藏按钮状态未变', `before=${before} after=${after}`)
  } else {
    log(currentStep, '该商品已被收藏（按钮显示取消收藏）')
  }

  // 浏览量
  const viewsText = await page.getByText(/次浏览/).first().textContent()
  pass(currentStep, `浏览量: ${viewsText}`)

  // ============ 4. 下单意向 ============
  currentStep = '4-下单'
  const buyBtn = page.getByRole('button', { name: /我想要/ })
  if (await buyBtn.count()) {
    await buyBtn.click()
    await page.waitForTimeout(500)
    const dialog = page.getByRole('dialog')
    if ((await dialog.count()) > 0) {
      await dialog.getByPlaceholder('给卖家留言（面交时间地点等）').fill('体验测试：今晚八点东区食堂见？')
      await dialog.getByRole('button', { name: '发送意向' }).click()
      await page.waitForTimeout(1000)
      pass(currentStep, '发起购买意向成功')
    } else {
      fail(currentStep, '下单弹窗未出现')
    }
  } else {
    log(currentStep, '当前商品不可购买（可能已收藏或状态问题）')
  }

  // ============ 5. 我的收藏 ============
  currentStep = '5-收藏夹'
  await goto('/my/favorites')
  const favCount = await page.locator(`${ITEM_LINK}`).count()
  pass(currentStep, `收藏夹显示 ${favCount} 个商品`)
  if (favCount > 0) {
    await page.screenshot({ path: `${OUT}05-favorites.png` })
  }

  // ============ 6. 我的交易 ============
  currentStep = '6-交易'
  await goto('/my/orders')
  await page.waitForTimeout(800)
  const orderCards = await page.getByText('意向单').count()
  const pendingText = await page.getByText('待处理').count()
  log(currentStep, `订单页待处理标记数: ${pendingText}`)
  await page.screenshot({ path: `${OUT}06-orders.png` })

  // 切换"我卖出的"tab
  const soldTab = page.getByRole('tab', { name: /我卖出的/ })
  if (await soldTab.count()) {
    await soldTab.click()
    await page.waitForTimeout(500)
    pass(currentStep, '交易 tab 切换正常')
  }

  // ============ 7. 发布商品 ============
  currentStep = '7-发布'
  await goto('/items/new')
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  )
  await page.getByPlaceholder('例如：考研数学复习全书 2026版').fill('【体验测试】九成新教材')
  await page.getByPlaceholder('描述一下使用时长、成色细节、出售原因、是否可小刀等').fill('体验测试用商品，用于验证发布编辑流程，稍后会删除。')
  // 分类 select
  const selects = page.locator('button[role="combobox"]')
  await selects.nth(0).click()
  await page.getByRole('option', { name: '教材书籍' }).click()
  await selects.nth(1).click()
  await page.getByRole('option', { name: '几乎全新' }).click()
  await page.getByPlaceholder('35', { exact: true }).fill('12.5')
  await page.getByPlaceholder('98', { exact: true }).fill('60')
  await page.getByPlaceholder('例如：东区宿舍6栋').fill('东区宿舍1栋')
  // 上传图片
  await page.locator('input[type="file"]').setInputFiles({
    name: 'test.png',
    mimeType: 'image/png',
    buffer: png,
  })
  await page.waitForTimeout(500)
  const previewCount = await page.locator('img[alt="新图片"]').count()
  if (previewCount > 0) pass(currentStep, '图片上传预览正常')
  else fail(currentStep, '图片预览未显示')

  await page.getByRole('button', { name: '发布' }).click()
  await page.waitForTimeout(2000)
  const urlAfterPublish = page.url()
  if (urlAfterPublish.includes('/items/') && !urlAfterPublish.includes('/new')) {
    pass(currentStep, `发布成功，跳转到 ${urlAfterPublish.split('/').pop()}`)
  } else {
    fail(currentStep, '发布后未跳到详情页', urlAfterPublish)
  }
  await page.screenshot({ path: `${OUT}07-published.png` })

  // ============ 8. 编辑 ============
  currentStep = '8-编辑'
  const itemId = urlAfterPublish.split('/').pop()
  await goto(`/items/${itemId}/edit`)
  await page.waitForTimeout(800)
  const titleInput = page.getByPlaceholder('例如：考研数学复习全书 2026版')
  const oldTitle = await titleInput.inputValue()
  log(currentStep, `编辑页加载标题: ${oldTitle}`)
  if (oldTitle.includes('体验测试')) {
    pass(currentStep, '编辑页数据回填正确')
  } else {
    fail(currentStep, '编辑页数据未回填', oldTitle)
  }
  await titleInput.fill('【体验测试】已编辑的商品标题')
  await page.getByRole('button', { name: '保存修改' }).click()
  await page.waitForTimeout(1500)
  const newTitle = await page.locator('h1').first().textContent()
  if (newTitle?.includes('已编辑')) pass(currentStep, '编辑保存成功')
  else fail(currentStep, '编辑保存后标题未更新', newTitle ?? '')

  // ============ 9. 我的发布管理 ============
  currentStep = '9-发布管理'
  await goto('/my/items')
  await page.waitForTimeout(800)
  const row = page.locator('tr').filter({ hasText: '已编辑的商品标题' })
  if ((await row.count()) > 0) {
    pass(currentStep, '新商品出现在我发布的列表')
    // 打开操作菜单
    await row.getByRole('button').first().click()
    await page.waitForTimeout(300)
    // 下架
    const offShelf = page.getByRole('menuitem', { name: '下架' })
    if (await offShelf.count()) {
      await offShelf.click()
      await page.waitForTimeout(800)
      const badge = await row.locator('td').nth(2).textContent()
      if (badge?.includes('下架')) pass(currentStep, '下架操作成功')
      else fail(currentStep, '下架后状态未更新', badge ?? '')
    }
    // 重新上架
    await row.getByRole('button').first().click()
    await page.waitForTimeout(300)
    const onShelf = page.getByRole('menuitem', { name: '重新上架' })
    if (await onShelf.count()) {
      await onShelf.click()
      await page.waitForTimeout(800)
      pass(currentStep, '重新上架操作成功')
    } else fail(currentStep, '找不到重新上架菜单项')
  } else {
    fail(currentStep, '新商品未出现在我的发布')
  }

  // ============ 10. 个人资料 ============
  currentStep = '10-资料'
  await goto('/settings')
  await page.waitForTimeout(800)
  const nickInput = page.getByPlaceholder('展示给其他同学')
  const oldNick = await nickInput.inputValue()
  await nickInput.fill('体验测试昵称')
  await page.getByPlaceholder('13800000000').fill('13900001111')
  await page.getByRole('button', { name: '保存修改' }).click()
  await page.waitForTimeout(1200)
  await goto('/settings')
  const newNick = await page.getByPlaceholder('展示给其他同学').inputValue()
  if (newNick === '体验测试昵称') {
    pass(currentStep, '个人资料保存并刷新后保留')
    // 还原
    await page.getByPlaceholder('展示给其他同学').fill(oldNick)
    await page.getByPlaceholder('13800000000').fill('')
    await page.getByRole('button', { name: '保存修改' }).click()
    await page.waitForTimeout(800)
  } else {
    fail(currentStep, '个人资料保存失败', `${oldNick} -> ${newNick}`)
  }

  // ============ 11. 退出与会话 ============
  currentStep = '11-会话'
  await goto('/')
  // 侧边栏用户菜单
  const sidebarUser = page.locator('button:has-text("demo@campus.test")').first()
  if (await sidebarUser.count()) {
    await sidebarUser.click()
    await page.waitForTimeout(300)
    await page.getByRole('menuitem', { name: '退出登录' }).click()
    await page.waitForTimeout(400)
    const confirm = page.getByRole('button', { name: '退出登录' }).last()
    await confirm.click()
    await page.waitForURL('**/sign-in**', { timeout: 10000 })
    pass(currentStep, '退出登录成功')
  } else {
    fail(currentStep, '找不到侧边栏用户菜单')
  }
  // 刷新后仍是登录页
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  if (page.url().includes('/sign-in')) pass(currentStep, '退出后刷新保持登录页')
  else fail(currentStep, '退出后刷新出现异常', page.url())

  // ============ 12. 注册新账号 ============
  currentStep = '12-注册'
  await goto('/sign-up')
  const newEmail = `explore${Date.now()}@campus.test`
  await page.getByPlaceholder('name@campus.test').fill(newEmail)
  await page.getByPlaceholder('展示给其他同学的名字').fill('体验新用户')
  // 校区 select 默认东校区
  await page.getByPlaceholder('至少 8 位').fill('Explore123456!')
  await page.getByPlaceholder('再次输入密码').fill('Explore123456!')
  await page.getByRole('button', { name: '注册' }).click()
  await page.waitForTimeout(2000)
  if (new URL(page.url()).pathname === '/') pass(currentStep, '注册后自动登录并跳转首页')
  else fail(currentStep, '注册后未跳转首页', page.url())

  // ============ 13. 移动端视图 ============
  currentStep = '13-移动端'
  await page.setViewportSize({ width: 390, height: 844 })
  await goto('/')
  await page.screenshot({ path: `${OUT}13-mobile-market.png`, fullPage: false })
  const bodyWidth = await page.evaluate(() => document.body.scrollWidth)
  if (bodyWidth <= 410) pass(currentStep, `移动端无横向溢出 (${bodyWidth}px)`)
  else fail(currentStep, '移动端横向溢出', `scrollWidth=${bodyWidth}`)
  await page.setViewportSize({ width: 1440, height: 900 })

  // ============ 14. 清理测试商品 ============
  currentStep = '14-清理'
  await login('demo@campus.test', 'Test123456!')
  await goto('/my/items')
  const testRow = page.locator('tr').filter({ hasText: '体验测试' })
  if (await testRow.count()) {
    await testRow.getByRole('button').first().click()
    await page.waitForTimeout(300)
    await page.getByRole('menuitem', { name: '删除' }).click()
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: '删除' }).last().click()
    await page.waitForTimeout(1000)
    pass(currentStep, '测试商品已删除')
  }
  // 清理新注册用户（无需，留着不影响）

  console.log('\n================ 体验结果 ================')
  console.log(`功能问题: ${issues.length}`)
  issues.forEach((i, n) => console.log(`  ${n + 1}. [${i.step}] ${i.msg} ${i.detail}`))
  console.log(`\n控制台错误/警告: ${consoleErrors.length}`)
  const grouped = new Map()
  consoleErrors.forEach((e) => {
    const key = `${e.type}: ${e.text.slice(0, 160)}`
    grouped.set(key, (grouped.get(key) ?? 0) + 1)
  })
  for (const [k, v] of grouped) console.log(`  x${v} ${k}`)
  console.log(`\n后端 4xx/5xx: ${badResponses.length}`)
  const bg = new Map()
  badResponses.forEach((e) => {
    const key = `${e.status} ${e.url}`
    bg.set(key, (bg.get(key) ?? 0) + 1)
  })
  for (const [k, v] of bg) console.log(`  x${v} ${k}`)
} catch (e) {
  console.error('脚本异常:', e.message)
  await page.screenshot({ path: `${OUT}ERROR.png` }).catch(() => {})
  issues.push({ step: currentStep, msg: '脚本异常', detail: e.message })
} finally {
  await browser.close()
}
