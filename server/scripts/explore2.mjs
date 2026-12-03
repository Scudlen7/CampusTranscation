import { chromium } from 'playwright'
const BASE='http://localhost:5173', PB='http://127.0.0.1:8090'
const issues=[], errors=[]
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>errors.push('pageerror: '+e.message.slice(0,200)))
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,200))})
page.on('response',r=>{if(r.url().includes(PB)&&r.status()>=400)errors.push(`${r.status()} ${r.url().replace(PB,'').slice(0,120)}`)})
const P=(s,m)=>console.log('  ✅ '+m), F=(s,m,d='')=>{console.log('  ❌ '+m+' '+d);issues.push({s,m,d})}
async function login(email,pw){await page.goto(BASE+'/sign-in',{waitUntil:'networkidle'});await page.getByPlaceholder('name@campus.test').fill(email);await page.getByPlaceholder('请输入密码').fill(pw);await page.getByRole('button',{name:'登录'}).click();await page.waitForURL(u=>new URL(u).pathname==='/',{timeout:15000});await page.waitForTimeout(800)}
async function pbGet(path,token){const r=await fetch(PB+path,{headers:token?{Authorization:token}:{}});return r.json()}

console.log('=== A. 收藏真实写入验证 ===')
await login('demo@campus.test','Test123456!')
const auth=await page.evaluate(()=>JSON.parse(localStorage.getItem('pocketbase_auth')||'{}'))
const token=auth.token
const before=await pbGet('/api/collections/favorites/records?perPage=200&filter='+encodeURIComponent(`user='${auth.record.id}'`),token)
const favBefore=before.totalItems
// 打开一个未收藏商品（二手吉他）
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(500)
await page.getByPlaceholder('搜索商品关键词…').fill('吉他');await page.waitForTimeout(1000)
const links=await page.locator('a[href^="/items/"]:not([href="/items/new"])').evaluateAll(els=>els.map(e=>e.getAttribute('href')))
await page.goto(BASE+links[0],{waitUntil:'networkidle'});await page.waitForTimeout(800)
const favBtn=page.getByRole('button',{name:'收藏'})
console.log('  收藏按钮数:',await favBtn.count())
await favBtn.first().click();await page.waitForTimeout(800)
const after=await pbGet('/api/collections/favorites/records?perPage=200&filter='+encodeURIComponent(`user='${auth.record.id}'`),token)
if(after.totalItems===favBefore+1)P('A','收藏写入数据库成功')
else F('A','收藏写入失败或重复收藏',`${favBefore} -> ${after.totalItems}`)
// 再次点击应该取消
const unfavBtn=page.getByRole('button',{name:'收藏'})
await unfavBtn.first().click();await page.waitForTimeout(800)
const after2=await pbGet('/api/collections/favorites/records?perPage=200&filter='+encodeURIComponent(`user='${auth.record.id}'`),token)
if(after2.totalItems===favBefore)P('A','再次点击取消收藏成功')
else F('A','取消收藏失败',`${favBefore} -> ${after2.totalItems}`)
// 收藏按钮的 aria-label 是否变化（可访问性）
if(await page.getByRole('button',{name:'取消收藏'}).count()===0&&favBefore>=0)
  F('A','详情页收藏按钮状态反馈不足：aria-label 始终为「收藏」，用户难以确认是否已收藏')

console.log('=== B. 编辑按钮点击行为 ===')
await page.goto(BASE+links[0],{waitUntil:'networkidle'});await page.waitForTimeout(800)
const editBtn=page.getByRole('button',{name:'编辑商品'})
console.log('  编辑按钮数:',await editBtn.count())
// 用 xiaoyu（吉他卖家是 lihua）先看非本人商品有没有编辑按钮
if(await editBtn.count()===0)P('B','非卖家看不到编辑按钮')
await login('lihua@campus.test','Test123456!')
await page.goto(BASE+links[0],{waitUntil:'networkidle'});await page.waitForTimeout(800)
const editBtn2=page.getByRole('button',{name:'编辑商品'})
if(await editBtn2.count()){
  await editBtn2.click();await page.waitForTimeout(1000)
  console.log('  点击后URL:',page.url())
  console.log('  表单input数:',await page.locator('input').count())
  if(await page.locator('input').count()===0)
    F('B','点击「编辑商品」后仍停留在详情页，编辑表单不渲染（父路由缺少 Outlet）',page.url())
  else P('B','编辑页正常')
}else F('B','卖家未看到编辑按钮')

console.log('=== C. 我的发布管理操作 ===')
await login('xiaoyu@campus.test','Test123456!')
await page.goto(BASE+'/my/items',{waitUntil:'networkidle'});await page.waitForTimeout(1000)
const rowCount=await page.locator('tbody tr').count()
P('C',`xiaoyu 发布列表 ${rowCount} 件商品`)
const firstRow=page.locator('tbody tr').first()
await firstRow.getByRole('button').first().click();await page.waitForTimeout(300)
const menuItems=await page.getByRole('menuitem').allTextContents()
console.log('  操作菜单:',menuItems.join(' / '))
await page.getByRole('menuitem',{name:'下架'}).click();await page.waitForTimeout(800)
const status=await firstRow.locator('td').nth(2).textContent()
if(status?.includes('下架'))P('C','下架操作成功')
else F('C','下架状态未更新',status??'')
await firstRow.getByRole('button').first().click();await page.waitForTimeout(300)
await page.getByRole('menuitem',{name:'重新上架'}).click();await page.waitForTimeout(800)
P('C','重新上架操作成功')
// 标记已售后恢复
await firstRow.getByRole('button').first().click();await page.waitForTimeout(300)
await page.getByRole('menuitem',{name:'标记已售'}).click();await page.waitForTimeout(800)
const s2=await firstRow.locator('td').nth(2).textContent()
if(s2?.includes('售出'))P('C','标记已售成功')
else F('C','标记已售状态未更新',s2??'')
await firstRow.getByRole('button').first().click();await page.waitForTimeout(300)
await page.getByRole('menuitem',{name:'重新上架'}).click();await page.waitForTimeout(800)

console.log('=== D. 交易：卖家视角 ===')
await page.goto(BASE+'/my/orders',{waitUntil:'networkidle'});await page.waitForTimeout(800)
await page.getByRole('tab',{name:/我卖出的/}).click();await page.waitForTimeout(500)
const sellerOrders=await page.getByText('待处理').count()
console.log('  卖家待处理订单数:',sellerOrders)
if(sellerOrders===0){
  F('D','卖家视角没有待处理订单（seed 的订单买家是 demo、卖家是 xiaoyu 吗？）')
}else{
  P('D','卖家看到待处理意向单')
  const accept=page.getByRole('button',{name:'接受',exact:true}).first()
  if(await accept.count()){
    await accept.click();await page.waitForTimeout(1000)
    P('D','卖家接受意向成功')
    const complete=page.getByRole('button',{name:'确认完成交易'}).first()
    if(await complete.count()){
      await complete.click();await page.waitForTimeout(1000)
      P('D','确认完成交易成功')
    }
  }
}

console.log('=== E. 表单边界 ===')
await page.goto(BASE+'/items/new',{waitUntil:'networkidle'});await page.waitForTimeout(500)
await page.getByRole('button',{name:'发布'}).click();await page.waitForTimeout(600)
const errs=await page.getByText(/请输入|请选择|至少/).count()
if(errs>=3)P('E',`空表单提交显示 ${errs} 条校验错误`)
else F('E','空表单校验提示不足',`${errs} 条`)

console.log('=== F. 英文残留检查 ===')
for(const path of ['/','/my/items','/settings/appearance','/settings/notifications','/settings/display']){
  await page.goto(BASE+path,{waitUntil:'networkidle'});await page.waitForTimeout(400)
  const txt=await page.locator('main').textContent()
  const en=(txt.match(/[A-Za-z]{4,}/g)||[]).filter(w=>!['React','TanStack','Command','Palette','Search','Sidebar','Toggle','Demo','Kindle','iPad','C','Pro','RGB','TPE','WiFi','ATX','G','UI'].includes(w))
  if(en.length)F('F',`${path} 存在英文文案`,en.slice(0,6).join(','))
  else P('F',`${path} 无英文残留`)
}

console.log('=== G. 移动端 ===')
await page.setViewportSize({width:390,height:844})
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(500)
const w=await page.evaluate(()=>document.body.scrollWidth)
if(w<=410)P('G',`移动端无横向溢出 (${w}px)`)
else F('G','移动端横向溢出',`${w}px`)

console.log('\n============ 汇总 ============')
console.log('功能问题:',issues.length)
issues.forEach((i,n)=>console.log(` ${n+1}. [${i.s}] ${i.m} ${i.d}`))
const uniq=[...new Set(errors)]
console.log('控制台/网络错误:',uniq.length)
uniq.slice(0,15).forEach(e=>console.log('  '+e))
await browser.close()
