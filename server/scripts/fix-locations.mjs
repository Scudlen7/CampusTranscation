/**
 * 一次性脚本：把商品「交易位置」对齐华东师范大学真实校区布局
 * （旧文案如「东区宿舍6栋」「紫荆公寓」「书香园」等并非华师大地名）
 *
 * 运行：node server/scripts/fix-locations.mjs
 */
const API = process.env.PB_API || 'http://127.0.0.1:8090'

async function api(path, options = {}, token) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: token } : {}),
      ...(options.headers || {}),
    },
  })
  if (!res.ok) {
    throw new Error(`${options.method || 'GET'} ${path} -> ${res.status} ${await res.text()}`)
  }
  return res.json()
}

// seller 邮箱 → 校区（与 seed.mjs 的用户定义一致）
const SELLER_CAMPUS = {
  'xiaoyu@campus.test': '普陀校区',
  'chen@campus.test': '闵行校区',
  'lihua@campus.test': '滴水湖校区',
  'zhang@campus.test': '普陀校区',
}

// 按标题关键词指定位置（未命中的按卖家校区取默认）
const BY_TITLE = [
  [/考研数学|复习全书/, '中北5舍'],
  [/Kindle|墨水屏/, '中北5舍'],
  [/台灯/, '中北5舍'],
  [/羽绒服/, '同普路研究生公寓'],
  [/钢笔/, '河西食堂门口'],
  [/小冰箱/, '中北17舍'],
  [/羽毛球拍/, '普陀校区体育馆旁'],
  [/哑铃|瑜伽垫/, '中北18舍'],
  [/自行车|山地车/, '中山北路3663号校门车棚'],
  [/C语言|计科|程序/, '剑川路学生公寓15号楼'],
  [/鼠标|iPad|平板/, '虹梅南路研究生公寓'],
  [/洗面奶|衣架/, '剑川路学生公寓15号楼'],
]

// 旧位置文案兜底映射
const BY_LEGACY = {
  '东区宿舍6栋': '中北5舍',
  '东区宿舍9栋': '中北18舍',
  '东区车棚': '中山北路3663号校门车棚',
  '闵行校区紫荆公寓': '剑川路学生公寓15号楼',
  '紫荆公寓': '剑川路学生公寓15号楼',
  '滴水湖校区书香园': '滴水湖校区研究生公寓',
  '书香园': '滴水湖校区研究生公寓',
}

async function main() {
  const { token } = await api('/api/collections/_superusers/auth-with-password', {
    method: 'POST',
    body: JSON.stringify({
      identity: process.env.PB_SUPERUSER_EMAIL || 'admin@campus.test',
      password: process.env.PB_SUPERUSER_PASSWORD || 'CampusAdmin2026!',
    }),
  })

  // users 表拿 seller id → email
  const usersRes = await api('/api/collections/users/records?perPage=200&fields=id,email', {}, token)
  const emailById = Object.fromEntries(usersRes.items.map((u) => [u.id, u.email]))

  const itemsRes = await api('/api/collections/items/records?perPage=200&fields=id,title,location,seller', {}, token)
  let changed = 0
  for (const item of itemsRes.items) {
    const old = item.location || ''
    const campus = SELLER_CAMPUS[emailById[item.seller]] || '普陀校区'
    const rule = BY_TITLE.find(([re]) => re.test(item.title))
    const next = rule ? rule[1] : (BY_LEGACY[old] ?? defaultFor(campus))
    if (next === old) continue
    await api(`/api/collections/items/records/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ location: next }),
    }, token)
    console.log(`  ${item.title.slice(0, 18)}: 「${old || '(空)'}」→「${next}」`)
    changed++
  }
  console.log(`>> 完成，共更新 ${changed} 件商品的位置`)
}

function defaultFor(campus) {
  if (campus === '闵行校区') return '秋林阁食堂门口'
  if (campus === '滴水湖校区') return '滴水湖校区研究生公寓'
  return '丽娃河畔·大夏门'
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
