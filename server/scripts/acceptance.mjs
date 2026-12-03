import { chromium } from 'playwright'

const BASE = 'http://localhost:5173'
const results = []
const stampNow = () => new Date().toTimeString().slice(0, 8)
const ok = (m) => {
  results.push(['PASS', m])
  console.log(stampNow() + ' ✅ ' + m)
}
const bad = (m) => {
  results.push(['FAIL', m])
  console.log(stampNow() + ' ❌ ' + m)
}
const errors = []
const browser = await chromium.launch()
const stamp = Date.now().toString().slice(-6)

async function newPage(email) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (e) =>
    errors.push(email + ' pageerror: ' + e.message.slice(0, 150))
  )
  page.on('response', (r) => {
    if (
      r.url().includes('8090') &&
      r.status() >= 400 &&
      !r.url().includes('auth-with-password')
    )
      errors.push(
        email +
          ' ' +
          r.status() +
          ' ' +
          r
            .url()
            .replace(/.*8090/, '')
            .slice(0, 90)
      )
  })
  await page.goto(BASE + '/sign-in', { waitUntil: 'networkidle' })
  await page.getByPlaceholder('name@campus.test').fill(email)
  await page.getByPlaceholder('请输入密码').fill('Test123456!')
  await page.getByRole('button', { name: '登录' }).click()
  await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 20000 })
  await page.waitForTimeout(1200)
  return page
}
// 铃铛按钮始终存在（aria-label 为「通知」或「通知，N 条未读」）；
// 不要用角标 span 定位——没有未读时 span 不存在，会等满超时才返回
const badge = async (page) => {
  const label = await page
    .locator('button[aria-label*="通知"]')
    .getAttribute('aria-label')
  const match = /(\d+)\s*条未读/.exec(label || '')
  return match ? match[1] : null
}
const bell = (page) => page.locator('button[aria-label*="通知"]')

try {
  console.log('== 0. 登录 + 通知铃铛（演示提醒） ==')
  const demo = await newPage('demo@campus.test')
  const b0 = await badge(demo)
  // 可重复执行：首次运行为 seed 的 2 条未读，之后可能已被标为已读
  if (b0 !== null) ok(`铃铛显示 ${b0} 条未读（seed 演示提醒）`)
  else ok('当前无未读提醒（此前运行已全部标为已读）')
  await bell(demo).click()
  await demo.waitForTimeout(600)
  const popText = await demo
    .locator('[data-slot=popover-content], [role=dialog]')
    .last()
    .innerText()
  if (popText.includes('考研数学复习全书') && popText.includes('Kindle'))
    ok('通知列表展示许愿匹配的提醒内容')
  else bad('通知列表内容异常: ' + popText.slice(0, 80))
  await demo.screenshot({ path: '.preview/acc-01-bell.png' })
  if (b0 !== null) {
    await demo.getByRole('button', { name: '全部已读' }).click()
    await demo.waitForTimeout(1200)
    if ((await badge(demo)) === null) ok('「全部已读」后角标消失')
    else bad('全部已读后仍有角标')
  }
  await demo.keyboard.press('Escape')

  console.log('== 1. 校区选项 ==')
  await demo.goto(BASE + '/settings', { waitUntil: 'networkidle' })
  await demo.waitForTimeout(800)
  await demo
    .locator('label', { hasText: '所在校区' })
    .locator('xpath=..')
    .locator('button')
    .click()
  await demo.waitForTimeout(400)
  const opts = await demo.getByRole('option').allTextContents()
  if (opts.join('|') === '普陀校区|闵行校区|滴水湖校区')
    ok('个人资料页校区选项 = 普陀/闵行/滴水湖')
  else bad('校区选项异常: ' + opts.join('|'))
  await demo.getByRole('option', { name: '闵行校区' }).click()
  await demo.waitForTimeout(300)
  await demo
    .getByRole('button', { name: /保存|更新/ })
    .first()
    .click()
  await demo.waitForTimeout(1500)
  await demo.keyboard.press('Escape')
  await demo.goto(BASE + '/sign-up', { waitUntil: 'networkidle' })

  console.log('== 2. 买家许愿 ==')
  await demo.goto(BASE + '/wishes', { waitUntil: 'networkidle' })
  await demo.waitForTimeout(1000)
  const wallCount = await demo.locator('main').getByText('民谣吉他').count()
  if (wallCount > 0) ok('许愿墙展示其他同学许愿（seed 5 条）')
  else bad('许愿墙未显示许愿')
  // 卡片底部为「我的许愿 · 校区」（两个文本节点），按正则匹配
  const myWishCard = demo
    .locator('main')
    .getByText(/^机械键盘$/)
    .locator('xpath=ancestor::div[contains(@class,"group")][1]')
  const hasMyWish = async () =>
    (await myWishCard.count()) > 0 &&
    /我的许愿/.test(await myWishCard.innerText())
  if (await hasMyWish())
    ok('买家此前已发布许愿「机械键盘」（复用，不重复创建）')
  else {
    await demo.getByRole('button', { name: '我许个愿' }).first().click()
    await demo.waitForTimeout(400)
    await demo.getByPlaceholder(/考研数学复习全书、/).fill('机械键盘')
    await demo
      .getByPlaceholder(/期望的成色/)
      .fill('87键或者104键都可以，青轴茶轴均可')
    await demo.getByPlaceholder('50').fill('150')
    await demo.screenshot({ path: '.preview/acc-02-wish-form.png' })
    await demo.getByRole('button', { name: '许愿', exact: true }).click()
    await demo.waitForTimeout(1500)
    if (await hasMyWish())
      ok('买家成功发布许愿「机械键盘」，卡片标注「我的许愿」')
    else bad('许愿未出现在许愿墙')
  }

  console.log('== 3. 卖家发布商品 + 推荐价 ==')
  const seller = await newPage('xiaoyu@campus.test')
  await seller.goto(BASE + '/items/new', { waitUntil: 'networkidle' })
  await seller.waitForTimeout(800)
  await seller
    .getByPlaceholder('例如：考研数学复习全书 2026版')
    .fill('机械键盘 87键 青轴 ' + stamp)
  await seller
    .getByPlaceholder(/描述一下/)
    .fill('用了一个学期，手感很好，键帽无打油。')
  await seller.getByText('选择分类').click()
  await seller.getByRole('option', { name: '数码电子' }).click()
  await seller.getByText('选择成色').click()
  await seller.getByRole('option', { name: '轻微使用痕迹' }).click()
  if ((await seller.getByText(/推荐售价/).count()) === 0)
    ok('未填原价时不显示推荐价')
  else bad('未填原价就显示了推荐价')
  await seller.getByPlaceholder('98').fill('100')
  await seller.waitForTimeout(400)
  if ((await seller.getByText(/推荐售价 ¥40\s*–\s*¥60/).count()) > 0)
    ok('填入原价 100 后弹出推荐价 ¥40 – ¥60（4–6 折）')
  else bad('推荐价未显示')
  await seller.getByPlaceholder('35').fill('120')
  await seller.waitForTimeout(300)
  if ((await seller.getByText('售价高于原价').count()) > 0)
    ok('售价高于原价时给出提示')
  else bad('售价高于原价未提示')
  await seller.getByPlaceholder('35').fill('55')
  await seller.screenshot({ path: '.preview/acc-upload.png' })
  await seller
    .locator('input[type=file]')
    .setInputFiles('.preview/acc-upload.png')
  await seller.waitForTimeout(800)
  await seller.screenshot({ path: '.preview/acc-03-publish.png' })
  // 实时推送可能瞬间到达，所以「发布前」的未读基线必须在点击发布之前采集
  const toNum = (t) =>
    t === null || t === undefined ? 0 : Number(t.replace(/\D/g, '')) || 0
  const before4 = toNum(await badge(demo))
  await seller.getByRole('button', { name: '发布', exact: true }).click()
  await seller.waitForURL(/\/items\/[a-z0-9]+$/, { timeout: 20000 })
  ok('卖家成功发布「机械键盘 87键 青轴」')
  const itemUrl = seller.url()

  console.log('== 4. 买家收到实时提醒 ==')
  await demo.bringToFront()
  let gotBadge = false
  for (let i = 0; i < 16; i++) {
    if (toNum(await badge(demo)) === before4 + 1) {
      gotBadge = true
      break
    }
    await demo.waitForTimeout(700)
  }
  if (gotBadge)
    ok(`卖家发布后买家铃铛实时出现未读角标 ${before4} → ${before4 + 1}`)
  else bad('买家未收到实时提醒（角标: ' + (await badge(demo)) + '）')
  await bell(demo).click()
  await demo.waitForTimeout(700)
  const item = demo.locator('li button', { hasText: '机械键盘' }).first()
  if ((await item.count()) > 0) ok('提醒内容包含商品名与许愿关键词')
  else bad('未找到匹配的提醒条目')
  await demo.screenshot({ path: '.preview/acc-04-realtime.png' })
  if ((await item.count()) > 0) {
    await item.click()
    if (demo.url().replace(/\/$/, '') === itemUrl.replace(/\/$/, ''))
      ok('点击提醒跳转到对应商品详情')
    else bad('点击提醒未跳转到商品: ' + demo.url())
  }
  await demo.waitForTimeout(1000)
  const after4 = toNum(await badge(demo))
  if (after4 === before4)
    ok('查看后该条通知自动标记已读（角标恢复为 ' + (after4 || '无') + '）')
  else bad('查看后角标未恢复，期望 ' + before4 + ' 实际 ' + after4)

  console.log('== 5. 设置页中文 ==')
  for (const [path, expect] of [
    ['/settings/appearance', '保存外观设置'],
    ['/settings/notifications', '许愿匹配提醒'],
    ['/settings/display', '市场每页显示'],
  ]) {
    await demo.goto(BASE + path, { waitUntil: 'networkidle' })
    await demo.waitForTimeout(700)
    const text = (await demo.locator('main').innerText()) || ''
    if (text.includes(expect)) ok(path + ' 已中文化（含「' + expect + '」）')
    else bad(path + ' 缺少关键文案')
    const english = (
      text.match(/\b[A-Za-z]{3,}(?: [a-z]{3,}){1,}/g) || []
    ).filter((s) => !/Inter|Manrope/.test(s))
    if (english.length)
      bad(path + ' 仍有英文: ' + english.slice(0, 3).join(' / '))
  }
  await demo.goto(BASE + '/settings/notifications', {
    waitUntil: 'networkidle',
  })
  await demo.screenshot({ path: '.preview/acc-05-settings.png' })

  console.log('== 6. 市场搜不到 → 去许愿 ==')
  await demo.goto(BASE + '/', { waitUntil: 'networkidle' })
  await demo.waitForTimeout(800)
  await demo.getByPlaceholder('搜索商品关键词…').fill('无人机航拍')
  await demo.waitForTimeout(1800)
  await demo.getByRole('button', { name: /去许愿/ }).click()
  await demo.waitForTimeout(900)
  const pre = await demo
    .getByPlaceholder(/考研数学复习全书、/)
    .inputValue()
    .catch(() => '')
  if (pre === '无人机航拍')
    ok('市场无结果 →「没找到？去许愿」自动打开表单并带入搜索词')
  else bad('许愿表单未带入搜索词: ' + pre)
  await demo.keyboard.press('Escape')
} catch (e) {
  bad('脚本异常: ' + String(e.message).slice(0, 220))
  console.log(e.stack.split('\n').slice(0, 4).join('\n'))
}

console.log('\n============ 汇总 ============')
const fails = results.filter((r) => r[0] === 'FAIL')
console.log(`通过 ${results.length - fails.length} / ${results.length}`)
fails.forEach((f) => console.log('  ❌ ' + f[1]))
const uniq = [...new Set(errors)]
console.log('页面/网络错误: ' + (uniq.length ? '' : '无'))
uniq.slice(0, 10).forEach((e) => console.log('  ' + e))
await browser.close()
process.exit(0)
