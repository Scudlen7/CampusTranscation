import { chromium } from 'playwright'
const BASE='http://localhost:5173', PB='http://127.0.0.1:8090'
const issues=[],errors=[]
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>errors.push('pageerror: '+e.message.slice(0,200)))
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,200))})
page.on('response',r=>{if(r.url().includes(PB)&&r.status()>=400)errors.push(`${r.status()} ${r.url().replace(PB,'').slice(0,130)}`)})
const P=(m)=>console.log('  ✅ '+m),F=(s,m,d='')=>{console.log('  ❌ '+m+' '+d);issues.push({s,m,d})}
async function login(email,pw){await page.goto(BASE+'/sign-in',{waitUntil:'networkidle'});await page.getByPlaceholder('name@campus.test').fill(email);await page.getByPlaceholder('请输入密码').fill(pw);await page.getByRole('button',{name:'登录'}).click();await page.waitForURL(u=>new URL(u).pathname==='/',{timeout:15000});await page.waitForTimeout(800)}

console.log('=== I. 未登录守卫 ===')
await page.goto(BASE, { waitUntil: 'domcontentloaded' })
await page.context().clearCookies()
await page.evaluate(()=>localStorage.clear())
await page.goto(BASE+'/my/orders',{waitUntil:'networkidle'});await page.waitForTimeout(600)
if(page.url().includes('/sign-in'))P('I','未登录访问保护页跳转登录页')
else F('I','未登录守卫失效',page.url())

console.log('=== J. 注册新账号 ===')
const email=`explore${Date.now()}@campus.test`
await page.goto(BASE+'/sign-up',{waitUntil:'networkidle'});await page.waitForTimeout(400)
await page.getByPlaceholder('name@campus.test').fill(email)
await page.getByPlaceholder('展示给其他同学的名字').fill('体验新用户')
await page.getByPlaceholder('至少 8 位').fill('Explore123456!')
await page.getByPlaceholder('再次输入密码').fill('Explore123456!')
await page.getByRole('button',{name:'注册'}).click();await page.waitForTimeout(2000)
if(new URL(page.url()).pathname==='/')P('J','注册后自动登录进入首页')
else F('J','注册后未进入首页',page.url()+ ' | '+(await page.locator('body').textContent()).slice(-200))

console.log('=== K. 搜索特殊字符 ===')
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(500)
for(const q of ["'","\"","考研 数学","<script>"]){
  await page.getByPlaceholder('搜索商品关键词…').fill(q)
  await page.waitForTimeout(1000)
  const body=(await page.locator('main').textContent())||''
  if(body.includes('没有找到相关商品')||body.includes('¥'))P('K',`搜索 ${JSON.stringify(q)} 未崩溃`)
  else F('K',`搜索 ${JSON.stringify(q)} 页面异常`,body.slice(0,80))
}
await page.getByPlaceholder('搜索商品关键词…').fill('');await page.waitForTimeout(800)

console.log('=== L. 分页 ===')
await page.goto(BASE+'/',{waitUntil:'networkidle'});await page.waitForTimeout(600)
const next=page.getByRole('button',{name:/下一页/})
if(await next.count()){
  await next.click();await page.waitForTimeout(800)
  const url=page.url()
  if(url.includes('page=2'))P('L','分页跳转正常')
  else F('L','分页 URL 未更新',url)
}else F('L','未找到分页按钮')

console.log('=== M. 重复下单 ===')
await login('demo@campus.test','Test123456!')
await page.goto(BASE+'/items/vy8wks743np704p',{waitUntil:'networkidle'});await page.waitForTimeout(800)
const want=page.getByRole('button',{name:/我想要/})
console.log('  我想要按钮:',await want.count())
if(await want.count()){
  await want.click();await page.waitForTimeout(400)
  await page.getByRole('dialog').getByRole('button',{name:'发送意向'}).click();await page.waitForTimeout(1000)
  // 再下一次
  if(await page.getByRole('button',{name:/我想要/}).count()){
    await page.getByRole('button',{name:/我想要/}).click();await page.waitForTimeout(400)
    await page.getByRole('dialog').getByRole('button',{name:'发送意向'}).click();await page.waitForTimeout(1000)
    const toast=(await page.locator('body').textContent())||''
    if(toast.includes('下过意向'))P('M','重复下单被阻止并有提示')
    else F('M','重复下单缺少明确提示',toast.slice(-150))
  }
}

console.log('=== N. 设置页实际文案（人工查看）===')
await page.goto(BASE+'/settings/appearance',{waitUntil:'networkidle'});await page.waitForTimeout(500)
const txt=(await page.locator('main').textContent())||''
console.log('  appearance 前300字:',txt.slice(0,300).replace(/\s+/g,' '))

console.log('\n============ 汇总 ============')
console.log('功能问题:',issues.length)
issues.forEach((i,n)=>console.log(` ${n+1}. [${i.s}] ${i.m} ${i.d}`))
const uniq=[...new Set(errors)]
console.log('控制台/网络错误:',uniq.length)
uniq.slice(0,12).forEach(e=>console.log('  '+e))
await browser.close()
