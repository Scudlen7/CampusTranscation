import { chromium } from 'playwright'
const BASE='http://localhost:5173',PB='http://127.0.0.1:8090'
const browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:900}})
await page.goto(BASE+'/sign-in',{waitUntil:'networkidle'})
await page.getByPlaceholder('name@campus.test').fill('demo@campus.test')
await page.getByPlaceholder('请输入密码').fill('Test123456!')
await page.getByRole('button',{name:'登录'}).click()
await page.waitForURL(u=>new URL(u).pathname==='/',{timeout:15000});await page.waitForTimeout(800)
const auth=await page.evaluate(()=>JSON.parse(localStorage.getItem('pocketbase_auth')||'{}'))
// 找一个 demo 未下单、非本人的在售商品
const items=await (await fetch(PB+'/api/collections/items/records?perPage=100&filter='+encodeURIComponent("status='on_sale'"),{headers:{Authorization:auth.token}})).json()
const orders=await (await fetch(PB+'/api/collections/orders/records?perPage=100',{headers:{Authorization:auth.token}})).json()
const target=items.items.find(i=>i.seller!==auth.record.id && !orders.items.some(o=>o.item===i.id))
console.log('[target]',target.title,target.id)
await page.goto(BASE+'/items/'+target.id,{waitUntil:'networkidle'});await page.waitForTimeout(800)
async function placeOrder(){
  const btn=page.getByRole('button',{name:/我想要/})
  if(!await btn.count())return false
  await btn.click();await page.waitForTimeout(400)
  await page.getByRole('dialog').getByRole('button',{name:'发送意向'}).click();await page.waitForTimeout(1200)
  return true
}
console.log('[first order]',await placeOrder())
console.log('[second order attempt]',await placeOrder())
const body=(await page.locator('body').textContent())||''
const toasts=body.match(/(已向卖家发送|下过意向|下单失败)[^。]*/g)||[]
console.log('[toast traces]',toasts.slice(-3))
console.log('[buy button after]',await page.getByRole('button',{name:/我想要/}).count())
console.log('\n=== 设置页英文文案采集 ===')
for(const path of ['/settings/appearance','/settings/notifications','/settings/display']){
  await page.goto(BASE+path,{waitUntil:'networkidle'});await page.waitForTimeout(500)
  const txt=((await page.locator('main').textContent())||'').replace(/\s+/g,' ')
  const enBlocks=txt.match(/[A-Za-z][A-Za-z ,.'-]{12,}/g)||[]
  console.log(path,':',enBlocks.slice(0,6).join(' | '))
}
await browser.close()
