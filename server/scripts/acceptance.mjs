import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

// Only the disposable demo exposes the role buttons. Never run a writing test on the regular data directory.
const port = process.argv[2] || '5174'
assert.match(port, /^\d{1,5}$/)
const base = 'http://127.0.0.1:' + port
const browser = await chromium.launch()
const errors = []
const stamp = Date.now().toString().slice(-7)
const keyword = '通勤山地车 ' + stamp
const title = keyword + ' 黑色 26 寸'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const card = (p, text) =>
  p.getByRole('article').filter({ hasText: text }).first()
const notice = (p) => p.getByRole('button', { name: /^通知/ })
const image = (name) =>
  fileURLToPath(new URL('../fixtures/' + name + '.webp', import.meta.url))

async function login(name, width) {
  const mobile = width < 500
  const p = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    const url = new URL(r.url())
    if (r.status() >= 400)
      errors.push(r.request().method() + ' ' + url.pathname + ' ' + r.status())
  })
  await p.goto(base)
  await button(p, name + '体验').click()
  await p.waitForURL(name === '管理' ? base + '/admin' : base + '/')
  if (name !== '管理') await p.getByRole('article').first().waitFor()
  return p
}

async function select(p, name, value) {
  await p.getByRole('combobox', { name, exact: true }).click()
  await p.getByRole('option', { name: value, exact: true }).click()
}

async function checkLayout(p) {
  const result = await p.evaluate(() => ({
    width: innerWidth,
    content: document.documentElement.scrollWidth,
  }))
  assert(result.content <= result.width, 'page overflows at ' + p.url())
}

async function checkCovers(page) {
  const covers = await page
    .locator('article img')
    .evaluateAll((images) => images.map((image) => image.src))
  assert.equal(covers.length, 12)
  let original = 0
  let resized = 0
  for (const src of covers) {
    const url = new URL(src)
    assert.equal(url.hostname, '127.0.0.1')
    assert.match(url.pathname, /\/compact_.*\.webp$/)
    assert(!url.searchParams.has('thumb'))
    url.searchParams.set('thumb', '600x600f')
    const [small, thumb] = await Promise.all([fetch(src), fetch(url)])
    assert(small.ok && thumb.ok)
    original += (await small.arrayBuffer()).byteLength
    resized += (await thumb.arrayBuffer()).byteLength
  }
  assert(
    original < resized,
    'Small demo covers should use fewer bytes than converted thumbnails'
  )
  console.log(
    '首页首批 12 张封面，原图 ' +
      original +
      ' B，服务端缩略图 ' +
      resized +
      ' B'
  )
}

try {
  const [buyer, seller] = await Promise.all([
    login('买家', 390),
    login('卖家', 1440),
  ])
  await checkLayout(buyer)
  await checkCovers(buyer)
  await select(buyer, '排序方式', '价格从低到高')
  await buyer.waitForURL(/sort=price_asc/)
  const chosen = buyer.getByRole('article').nth(9)
  await chosen.scrollIntoViewIfNeeded()
  const originalY = await buyer.evaluate(() => window.scrollY)
  const sortedURL = buyer.url()
  const itemName = await chosen.getByRole('heading').innerText()
  await chosen.getByRole('link').click()
  await buyer
    .getByRole('heading', { level: 1, name: itemName, exact: true })
    .waitFor()
  await buyer.waitForFunction((name) => document.title.includes(name), itemName)
  await button(buyer, '返回').click()
  await buyer.waitForURL(sortedURL)
  await chosen.waitFor()
  assert(originalY > 0)
  await buyer.waitForFunction(
    (y) => Math.abs(window.scrollY - y) < 20,
    originalY
  )
  await buyer.setViewportSize({ width: 320, height: 680 })
  await buyer.goto(base + '/wishes')
  await buyer.getByRole('article').first().waitFor()
  assert.equal(
    await buyer.evaluate(() => document.documentElement.scrollWidth),
    320
  )
  await button(buyer, '展开分类').click()
  await button(buyer, '收起分类').waitFor()
  await button(buyer, '美妆个护').click()
  await button(buyer, '展开分类').waitFor()
  await buyer.waitForURL(/cat=/)
  await buyer.reload()
  const selected = button(buyer, '美妆个护')
  await selected.waitFor()
  await buyer.waitForFunction(
    () =>
      document
        .querySelector('[aria-label="分类"] [aria-pressed=true]')
        ?.getBoundingClientRect().right <= innerWidth
  )
  assert.equal(await selected.getAttribute('aria-pressed'), 'true')
  await buyer.keyboard.press('Tab')
  await selected.focus()
  // The focus outline transitions from the default ring to the active label color.
  await buyer.waitForFunction(() => {
    const active = document.querySelector(
      '[aria-label="分类"] [aria-pressed=true]:focus-visible'
    )
    if (!active) return false
    const style = getComputedStyle(active)
    return (
      style.outlineColor === style.color && parseFloat(style.outlineWidth) >= 2
    )
  })
  await buyer.keyboard.press('Tab')
  await buyer.waitForFunction(() => {
    const current = document.activeElement
    const list = current?.closest('[aria-label="分类"]')
    return (
      current?.textContent === '其他' &&
      list &&
      current.getBoundingClientRect().right <=
        list.getBoundingClientRect().right
    )
  })
  await buyer.setViewportSize({ width: 390, height: 844 })
  console.log('手机返回商品列表保留排序与浏览位置，窄屏许愿墙正常')
  await notice(buyer).click()
  const menu = buyer.locator('[data-slot=popover-content]')
  await menu.getByRole('listitem').first().waitFor()
  if (await button(menu, '全部已读').count()) {
    await button(menu, '全部已读').click()
    await button(buyer, '通知').waitFor()
  }
  await buyer.keyboard.press('Escape')
  await buyer.goto(base + '/settings')
  await buyer.getByRole('combobox', { name: '所在校区' }).click()
  assert.deepEqual(await buyer.getByRole('option').allTextContents(), [
    '普陀校区',
    '闵行校区',
    '滴水湖校区',
  ])
  await buyer.getByRole('option', { name: '闵行校区' }).click()
  await button(buyer, '保存修改').click()
  await buyer.getByText('个人资料已保存').waitFor()
  for (const [path, text] of [
    ['appearance', '保存字体设置'],
    ['notifications', '许愿匹配提醒'],
    ['display', '每页显示'],
  ]) {
    await buyer.goto(base + '/settings/' + path)
    await buyer.locator('main').getByText(text).first().waitFor()
    await checkLayout(buyer)
  }
  console.log('账号、通知和手机设置通过')

  await buyer.goto(base + '/')
  await select(buyer, '筛选校区', '普陀校区')
  await buyer.getByRole('button', { name: '运动健身' }).click()
  await buyer.getByRole('searchbox').fill(keyword)
  await buyer.getByRole('searchbox').press('Enter')
  await button(buyer, '筛选').click()
  await buyer.getByLabel('最低价').fill('500')
  await buyer.getByLabel('最高价').fill('420.25')
  await button(buyer, '应用筛选').click()
  await buyer.getByText('最低价不能高于最高价').waitFor()
  await buyer.getByLabel('最低价').fill('30')
  await button(buyer, '应用筛选').click()
  await buyer.getByRole('link', { name: '去许愿' }).click()
  const dialog = buyer.getByRole('dialog')
  assert.equal(await dialog.getByLabel('想要什么').inputValue(), keyword)
  assert.equal(await dialog.getByLabel(/预算上限/).inputValue(), '420.25')
  await dialog.getByText('运动健身', { exact: true }).first().waitFor()
  await dialog
    .getByLabel(/补充说明/)
    .fill('能骑去图书馆就好，希望可以当面试骑。')
  await button(dialog, '许愿').click()
  await card(buyer, keyword).getByText('我的许愿').waitFor()
  await checkLayout(buyer)
  console.log('无结果搜索、价格边界、分类及预算预填、许愿发布通过')

  await seller.goto(base + '/wishes')
  await seller.locator('main').getByText('民谣吉他').first().waitFor()
  await card(seller, keyword)
    .getByRole('link', { name: '我有，去发布' })
    .click()
  const heading = seller.getByRole('textbox', { name: '商品标题' })
  assert.equal(await heading.inputValue(), keyword)
  await heading.fill(title)
  await seller
    .getByLabel('商品描述')
    .fill('通勤用车，轮胎和刹车状态很好，附赠车锁。')
  await select(seller, '成色', '轻微使用痕迹')
  await seller.getByLabel('原价（选填）').fill('100')
  await seller.getByText(/¥40\s*–\s*¥60/).waitFor()
  await seller.getByLabel('售价（元）').fill('120')
  await seller.getByText(/售价高于原价/).waitFor()
  await seller.getByLabel('原价（选填）').fill('899')
  await seller.getByLabel('售价（元）').fill('419.999')
  await button(seller, '确认发布').click()
  await seller.getByText(/最多 8 位整数/).waitFor()
  await seller.getByText('请至少上传一张商品照片').waitFor()
  await seller.getByLabel('售价（元）').fill('419.95')
  await seller.getByLabel('面交位置（选填）').fill('图书馆东门')
  await seller.reload()
  await seller.getByText(/已恢复文字草稿/).waitFor()
  assert.equal(await heading.inputValue(), title)
  assert.equal(await seller.getByLabel('售价（元）').inputValue(), '419.95')
  await seller
    .locator('input[type=file]')
    .setInputFiles([image('bike-detail'), image('bike')])
  await button(seller, '将第 2 张设为封面').click()
  await seller.getByRole('link', { name: '许愿墙' }).first().click()
  await button(seller.getByRole('alertdialog'), '继续编辑').click()
  await checkLayout(seller)
  await button(seller, '确认发布').click()
  await seller.waitForURL(/\/items\/[a-z0-9]{15}\/?$/)
  const listing = seller.url()
  await seller.getByRole('heading', { name: title }).waitFor()
  assert.match(
    await button(seller, '查看大图').locator('img').getAttribute('src'),
    /\/compact_bike_[a-z0-9]+\.webp/
  )
  await button(seller, '查看大图').click()
  await seller.keyboard.press('ArrowRight')
  await seller.getByRole('dialog').getByText('2 / 2').waitFor()
  await seller.keyboard.press('Escape')
  assert.equal(
    await seller.evaluate(
      () =>
        Object.keys(sessionStorage).filter((key) =>
          key.startsWith('campus-market-draft')
        ).length
    ),
    0
  )
  console.log('校验、草稿、离开保护、多图封面、发布与图集通过')

  await button(seller, '编辑商品')
    .or(seller.getByRole('link', { name: '编辑商品' }))
    .first()
    .click()
  await seller.locator('input[type=file]').setInputFiles(image('bike-detail'))
  await button(seller, '将第 3 张设为封面').click()
  await button(seller, '删除图片 3').click()
  const itemRecord =
    '/api/collections/items/records/' + new URL(listing).pathname.split('/')[2]
  await seller.route('**' + itemRecord + '*', async (route) => {
    if (route.request().method() === 'GET')
      await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  const updated = seller.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === itemRecord &&
      r.request().method() === 'PATCH'
  )
  await button(seller, '保存修改').click()
  const { images } = await (await updated).json()
  assert.equal(images.length, 2)
  assert.match(images[0], /^compact_bike_detail_[^/]+\.webp$/)
  assert.match(images[1], /^compact_bike_[a-z0-9]+\.webp$/)
  await seller.waitForURL(listing)
  await button(seller, '查看大图').waitFor()
  assert.match(
    await button(seller, '查看大图').locator('img').getAttribute('src'),
    /\/compact_bike_detail_[^/]+\.webp/
  )
  await button(seller, '查看第 2 张').click()
  assert.match(
    await button(seller, '查看大图').locator('img').getAttribute('src'),
    /\/compact_bike_[a-z0-9]+\.webp/
  )
  await button(buyer, '通知，1 条未读').click()
  await menu.getByRole('button').filter({ hasText: keyword }).first().click()
  await buyer.waitForURL(listing)
  await button(buyer, '通知').waitFor()
  await checkLayout(buyer)
  const main = buyer.locator('main')
  await button(main, '收藏').first().click()
  await button(main, '取消收藏').first().waitFor()
  await buyer.getByRole('link', { name: '我的收藏' }).first().click()
  await card(buyer, title).getByRole('link').click()
  await buyer.waitForURL(listing)
  await button(main, '取消收藏').first().click()
  await button(main, '收藏').first().waitFor()
  await buyer.getByLabel('商品留言').fill('请问车锁一起送吗？')
  await button(main, '发送留言').click()
  await seller.getByText('请问车锁一起送吗？', { exact: true }).waitFor()
  await button(main, '我想要').click()
  await dialog.getByRole('textbox').fill('明晚能试骑吗？')
  await button(dialog, '发送意向').click()
  await buyer.waitForURL(/\/my\/orders\?.*order=/)
  const order = new URL(buyer.url()).searchParams.get('order')
  const b = card(buyer, title),
    s = card(seller, title)
  await b.getByText('待卖家接受').waitFor()
  assert.doesNotMatch(await b.innerText(), /微信|1380000/)
  await notice(seller).click()
  await seller
    .locator('[data-slot=popover-content]')
    .getByRole('button')
    .filter({ hasText: '发起了购买意向' })
    .first()
    .click()
  await seller.waitForURL(
    (url) =>
      url.searchParams.get('order') === order &&
      url.searchParams.get('tab') === 'sold'
  )
  await button(s, '接受意向').click()
  await button(seller.getByRole('alertdialog'), '接受意向').click()
  await b.getByText('微信 xiaoyu01').waitFor()
  await s.getByText(/13800000005/).waitFor()
  console.log('实时匹配、收藏、留言、定向通知与接受意向通过')

  await buyer.route(
    '**/api/collections/trade_messages/records**',
    async (route) => {
      if (route.request().method() !== 'GET') return route.continue()
      const response = await route.fetch()
      if (!(await response.json()).totalItems)
        await new Promise((resolve) => setTimeout(resolve, 1800))
      await route.fulfill({ response })
    }
  )
  await Promise.all([
    button(s, '面交消息').click(),
    button(b, '面交消息').click(),
  ])
  const question = '下午三点，图书馆东门见？'
  for (const [from, to, message] of [
    [buyer, seller, question],
    [seller, buyer, '好，车锁也一起给你。'],
  ]) {
    await from.getByRole('textbox', { name: '面交消息' }).fill(message)
    await button(from, '发送').click()
    await to.getByText(message, { exact: true }).waitFor()
    await from.getByText(message, { exact: true }).waitFor()
  }
  for (const p of [buyer, seller]) {
    await checkLayout(p)
    await p.keyboard.press('Escape')
  }
  await button(b, '确认完成').click()
  await button(buyer.getByRole('alertdialog'), '确认完成').click()
  await Promise.all([
    s.getByText('已完成').waitFor(),
    b.getByText('已完成').waitFor(),
  ])
  for (const article of [s, b])
    assert.doesNotMatch(await article.innerText(), /微信|1380000/)
  await button(b, '聊天记录').click()
  await buyer.getByText(question, { exact: true }).waitFor()
  assert.equal(await dialog.getByRole('textbox').count(), 0)
  await buyer.keyboard.press('Escape')
  await buyer.goto(listing)
  await buyer.getByText('已售出').first().waitFor()
  console.log('延迟下双向面交消息、交易完成、联系方式隐藏和只读历史通过')
  await button(buyer, '举报商品').click()
  await dialog.getByLabel('举报原因').fill('验收测试，核对商品描述')
  await button(dialog, '提交举报').click()
  await buyer.getByText(/举报已提交/).waitFor()
  const admin = await login('管理', 1280)
  const entry = admin.locator('main li').filter({ hasText: title }).first()
  await entry.getByText('查看详情').click()
  await entry.getByText(/当前内容/).waitFor()
  await button(entry, '隐藏 ' + title).click()
  const review = admin.getByRole('alertdialog')
  assert(await button(review, '隐藏').isDisabled())
  await review.getByLabel('处置原因').fill('核实存在描述不符')
  await button(review, '隐藏').click()
  await admin.getByText('处置已保存').waitFor()
  await admin.getByRole('link', { name: '处置记录' }).first().click()
  const log = admin.locator('main li').filter({ hasText: title }).first()
  await log.getByText('查看详情').click()
  await log.getByText(/核实存在描述不符/).waitFor()
  await checkLayout(admin)
  for (const [width, section] of [
    [320, 'orders'],
    [390, 'reports'],
  ]) {
    await admin.setViewportSize({ width, height: 720 })
    await admin.goto(base + '/admin/' + section)
    const searchBox = await admin.getByLabel('搜索记录').boundingBox()
    const statusBox = await admin.getByLabel('筛选记录').boundingBox()
    assert(
      statusBox.y >= searchBox.y + searchBox.height,
      'Filters should stack on narrow screens'
    )
    await checkLayout(admin)
  }
  await buyer.getByRole('button', { name: /个人菜单/ }).click()
  await buyer.getByRole('menuitem', { name: '我的举报' }).click()
  await card(buyer, title).getByText('已隐藏', { exact: true }).waitFor()
  console.log('举报、管理员核查、记录和用户反馈通过')
  await buyer.evaluate(() =>
    localStorage.setItem('campus-demo-instance', 'previous-instance')
  )
  await buyer.reload()
  await button(buyer, '买家体验').waitFor()
  console.log('演示库重置后回到登录页')
  await buyer.goto(base + '/sign-up?redirect=%2Fsettings')
  await buyer.setViewportSize({ width: 320, height: 640 })
  await buyer
    .getByPlaceholder('name@campus.test')
    .fill('q'.repeat(44) + stamp + '@campus.test')
  await buyer
    .getByPlaceholder('展示给其他同学的名字')
    .fill('华东师范大学教育技术和计算机双学位的小同学')
  await buyer.getByPlaceholder('至少 8 位').fill('DemoPass123!')
  await buyer.getByPlaceholder('再次输入密码').fill('DemoPass123!')
  await button(buyer, '注册').click()
  await buyer.waitForURL(base + '/settings')
  await buyer.getByRole('heading', { name: '个人资料', exact: true }).waitFor()
  const nickname = buyer.getByLabel('昵称', { exact: true })
  await nickname.waitFor()
  assert.equal(
    await buyer.evaluate(() => document.documentElement.scrollWidth),
    320
  )
  await nickname.fill('    ')
  await button(buyer, '保存修改').click()
  await buyer.getByText('请输入昵称', { exact: true }).waitFor()
  await buyer.getByRole('button', { name: /个人菜单/ }).click()
  await buyer.getByRole('menuitem', { name: /快捷搜索/ }).click()
  const quick = buyer.getByPlaceholder('输入命令或搜索功能…')
  await quick.fill('许愿墙')
  await quick.press('Enter')
  await buyer.waitForURL(base + '/wishes')
  console.log('注册后回跳、超长邮箱、空白昵称与键盘快捷搜索通过')
  assert.deepEqual(errors, [])
} catch (error) {
  mkdirSync('.preview', { recursive: true })
  for (const [i, context] of browser.contexts().entries()) {
    const page = context.pages()[0]
    console.error(
      page.url(),
      (await page.locator('body').innerText()).slice(-420)
    )
    await page
      .screenshot({ path: '.preview/acceptance-failure-' + i + '.png' })
      .catch(() => {})
  }
  console.error(errors)
  throw error
} finally {
  await browser.close()
}
