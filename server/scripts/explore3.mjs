import { chromium } from 'playwright'
const BASE='http://localhost:5173', PB='http://127.0.0.1:8090'
const issues=[], errors=[]
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>errors.push('pageerror: '+e.message.slice(0,200)))
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,200))})
page.on('response',r=>{if(r.url().includes(PB)&&r.status()>=400)errors.push(`${r.status()} ${r.url().replace(PB,'').slice(0,120)}`)})
const P=(m)=>console.log('  ✅ '+m), F=(s,m,d='')=>{console.log('  ❌ '+m+' '+d);issues.push({s,m,d})}
async function login(email,pw){await page.goto(BASE+'/sign-in',{waitUntil:'networkidle'});await page.getByPlaceholder('name@campus.test').fill(email);await page.getByPlaceholder('请输入密码').fill(pw);await page.getByRole('button',{name:'登录'}).click();await page.waitForURL(u=>new URL(u).pathname==='/',{timeout:15000});await page.waitForTimeout(800)}

console.log('=== D. 交易：卖家视角 ===')
await login('xiaoyu@campus.test','Test123456!')
await page.goto(BASE+'/my/orders',{waitUntil:'networkidle'});await page.waitForTimeout(800)
await page.getByRole('tab',{name:/我卖出的/}).click();await page.waitForTimeout(500)
const pending=await page.getByText('待处理').count()
console.log('  卖家待处理订单数:',pending)
if(pending===0)F('D','卖家视角没有待处理意向单')
else{
  P('D','卖家看到待处理意向单')
  await page.getByRole('button',{name:'接受',exact:true}).first().click();await page.waitForTimeout(1000)
  P('D','卖家接受意向成功')
  await page.getByRole('tab',{name:/我卖出的/}).click();await page.waitForTimeout(500)
  if(await page.getByRole('button',{name:'确认完成交易'}).count()){
    await page.getByRole('button',{name:'确认完成交易'}).first().click();await page.waitForTimeout(1000)
    P('D','确认完成交易成功')
  }else F('D','接受后找不到「确认完成交易」按钮')
}

console.log('=== E. 表单边界：空表单 ===')
await page.goto(BASE+'/items/new',{waitUntil:'networkidle'});await page.waitForTimeout(500)
await page.getByRole('button',{name:'发布'}).click();await page.waitForTimeout(600)
const errs=await page.getByText(/请输入|请选择|至少/).count()
if(errs>=3)P('E',`空表单提交显示 ${errs} 条校验错误`)
else F('E','空表单校验提示不足',`${errs} 条`)

console.log('=== F. 英文残留 ===')
for(const path of ['/','/my/items','/settings/appearance','/settings/notifications','/settings/display','/settings/account']){
  await page.goto(BASE+path,{waitUntil:'networkidle'});await page.waitForTimeout(400)
  const txt=(await page.locator('main').textContent())||''
  const en=[...new Set((txt.match(/[A-Za-z]{4,}/g)||[]))].filter(w=>!['React','TanStack','Command','Palette','Search','Sidebar','Toggle','Kindle','iPad','Pro','RGB','TPE','WiFi','ATX','Open','Hover','Drag','Card','Font','Radius','Theme','Light','Dark','System','Toast','Sound','Email','Push','Inbox','Daily','Weekly','Never','Quality','Image','Compact','Default','Full'].includes(w))
  if(en.length)F('F',`${path} 英文文案残留`,en.slice(0,8).join(','))
  else P('F',`${path} 无英文残留`)
}

console.log('=== G. 移动端 ===')
await page.setViewportSize({width:390,height:844})
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(600)
const w=await page.evaluate(()=>document.body.scrollWidth)
if(w<=410)P('G',`移动端无横向溢出 (${w}px)`)
else F('G','移动端横向溢出',`${w}px`)
await page.goto(BASE+'/items/new',{waitUntil:'networkidle'});await page.waitForTimeout(500)
const w2=await page.evaluate(()=>document.body.scrollWidth)
if(w2<=410)P('G',`移动端发布页无横向溢出 (${w2}px)`)
else F('G','移动端发布页横向溢出',`${w2}px`)

console.log('=== H. 会话恢复 ===')
await page.setViewportSize({width:1440,height:900})
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(400)
await page.reload({waitUntil:'networkidle'});await page.waitForTimeout(400)
if(new URL(page.url()).pathname==='/')P('H','刷新后仍保持登录')
else F('H','刷新后会话丢失',page.url())

console.log('\n============ 汇总 ============')
console.log('功能问题:',issues.length)
issues.forEach((i,n)=>console.log(` ${n+1}. [${i.s}] ${i.m} ${i.d}`))
const uniq=[...new Set(errors)]
console.log('控制台/网络错误:',uniq.length)
uniq.slice(0,12).forEach(e=>console.log('  '+e))
await browser.close()
