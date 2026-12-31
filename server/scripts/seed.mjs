/**
 * 校园二手交易平台 — 种子数据脚本
 * 用法: node --env-file-if-exists=.env.local server/scripts/seed.mjs
 * 前置: pnpm dev 已启动 PocketBase (127.0.0.1:8090)
 */
import { readFileSync } from 'node:fs'

const BASE = process.env.PB_URL || 'http://127.0.0.1:8090'
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(BASE))
  throw new Error('演示数据仅可写入本机的 PocketBase')
const { PB_SUPERUSER_EMAIL, PB_SUPERUSER_PASSWORD } = process.env
const DEMO_EMAIL = process.env.PB_DEMO_EMAIL || 'demo@campus.test'
const SELLER_EMAIL = process.env.PB_SELLER_EMAIL || 'xiaoyu@campus.test'
const TEST_USER_PASS = 'Test123456!'

let TOKEN = ''

async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {}
  if (TOKEN) headers.Authorization = TOKEN
  let payload
  if (formData) {
    payload = formData
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: payload,
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = text
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`)
  }
  return json
}

async function findRecord(collection, fields) {
  const filter = Object.entries(fields)
    .map(([key, value]) => `${key} = ${JSON.stringify(value)}`)
    .join(' && ')
  const query = new URLSearchParams({ filter, perPage: '1' })
  const { items } = await api(`/api/collections/${collection}/records?${query}`)
  return items[0]
}

function imageFormData(fields, images) {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null) fd.append(k, String(v))
  }
  images.forEach((image) => {
    const bytes = readFileSync(
      new URL(`../fixtures/${image}.webp`, import.meta.url)
    )
    fd.append(
      'images',
      new Blob([bytes], { type: 'image/webp' }),
      `${image}.webp`
    )
  })
  return fd
}

async function main() {
  if (!PB_SUPERUSER_EMAIL || !PB_SUPERUSER_PASSWORD) {
    throw new Error('请设置 PB_SUPERUSER_EMAIL 和 PB_SUPERUSER_PASSWORD')
  }
  for (const role of ['DEMO', 'SELLER']) {
    if (
      Boolean(process.env[`PB_${role}_EMAIL`]) !==
      Boolean(process.env[`PB_${role}_PASSWORD`])
    ) {
      throw new Error(`请同时设置 PB_${role}_EMAIL 和 PB_${role}_PASSWORD`)
    }
  }
  console.log('>> 认证超级用户...')
  const auth = await api('/api/collections/_superusers/auth-with-password', {
    method: 'POST',
    body: { identity: PB_SUPERUSER_EMAIL, password: PB_SUPERUSER_PASSWORD },
  })
  TOKEN = auth.token

  // ---------- 分类 ----------
  console.log('>> 创建分类...')
  const categoryDefs = [
    { name: '教材书籍', slug: 'books', sort: 1 },
    { name: '数码电子', slug: 'electronics', sort: 2 },
    { name: '生活用品', slug: 'daily', sort: 3 },
    { name: '运动健身', slug: 'sports', sort: 4 },
    { name: '服饰鞋包', slug: 'fashion', sort: 5 },
    { name: '乐器文创', slug: 'music-art', sort: 6 },
    { name: '美妆个护', slug: 'beauty', sort: 7 },
    { name: '其他', slug: 'others', sort: 8 },
  ]
  const categories = {}
  for (const category of categoryDefs) {
    const existing = await findRecord('categories', { slug: category.slug })
    const record =
      existing ??
      (await api('/api/collections/categories/records', {
        method: 'POST',
        body: category,
      }))
    categories[category.slug] = record.id
  }
  console.log('   分类就绪:', Object.keys(categories).join(', '))

  // ---------- 用户 ----------
  console.log('>> 创建测试用户...')
  const userDefs = [
    {
      email: SELLER_EMAIL,
      name: '小鱼',
      nickname: '小鱼爱自习',
      campus: '普陀校区',
      phone: '13800000001',
      wechat: 'xiaoyu01',
      bio: '大四毕业清仓，都是自用好物，可小刀~',
    },
    {
      email: 'chen@campus.test',
      name: '陈同学',
      nickname: '阿陈不熬夜',
      campus: '闵行校区',
      phone: '13800000002',
      wechat: 'chen02',
      bio: '大二计科，出一些闲置数码。',
    },
    {
      email: 'lihua@campus.test',
      name: '李华',
      nickname: '李华本华',
      campus: '滴水湖校区',
      phone: '13800000003',
      wechat: 'lihua03',
      bio: '英语专业，书籍多，欢迎来淘。',
    },
    {
      email: 'zhang@campus.test',
      name: '张同学',
      nickname: '老张健身房',
      campus: '普陀校区',
      phone: '13800000004',
      wechat: 'zhang04',
      bio: '健身三年，器材低价转。',
    },
    {
      email: DEMO_EMAIL,
      name: '演示账号',
      nickname: '校园淘客',
      campus: '普陀校区',
      phone: '13800000005',
      wechat: 'demo05',
      bio: '喜欢逛校园集市，找教材和好用的二手数码。',
    },
  ]
  const users = {}
  const passwords = {
    [DEMO_EMAIL]: process.env.PB_DEMO_PASSWORD,
    [SELLER_EMAIL]: process.env.PB_SELLER_PASSWORD,
  }
  for (const u of userDefs) {
    let rec = await findRecord('users', { email: u.email })
    if (!rec) {
      const password = passwords[u.email] || TEST_USER_PASS
      rec = await api('/api/collections/users/records', {
        method: 'POST',
        body: {
          ...u,
          password,
          passwordConfirm: password,
          verified: true,
        },
      })
    }
    users[u.email] = rec.id
  }

  // ---------- 商品 ----------
  console.log('>> 创建商品...')
  const itemDefs = [
    {
      title: '考研数学复习全书（数一）2026版',
      description:
        '考研上岸了，全书九成新，无笔记无划线。配套660题一起送（有少量铅笔笔记可擦）。自提可小刀。',
      price: 35,
      originalPrice: 98,
      condition: '几乎全新',
      category: 'books',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['math'],
    },
    {
      title: 'Kindle Paperwhite 4 8G 墨水屏阅读器',
      description:
        '用了两年，屏幕无划痕，电池健康。带原装保护套和数据线。宿舍熄灯后看小说神器，毕业带不走了。',
      price: 320,
      originalPrice: 998,
      condition: '轻微使用痕迹',
      category: 'electronics',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['reader', 'reader-back'],
    },
    {
      title: '小米米家台灯 Pro',
      description: '国AA级照度，无频闪，学习护眼。功能一切正常，附原装电源。',
      price: 89,
      originalPrice: 199,
      condition: '轻微使用痕迹',
      category: 'daily',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['lamp', 'lamp-base'],
    },
    {
      title: 'C语言程序设计（第五版）谭浩强',
      description: '计算机必修教材，八成新，目录页有点折角，正文干净。配套习题解答一起出。',
      price: 15,
      originalPrice: 45,
      condition: '明显使用痕迹',
      category: 'books',
      seller: 'chen@campus.test',
      location: '剑川路学生公寓15号楼',
      images: ['code'],
    },
    {
      title: '罗技 G102 游戏鼠标',
      description: '宿舍打游戏用的，微动正常，RGB灯效可自定义。送鼠标垫。换无线了所以出。',
      price: 45,
      originalPrice: 99,
      condition: '轻微使用痕迹',
      category: 'electronics',
      seller: 'chen@campus.test',
      location: '剑川路学生公寓15号楼',
      images: ['mouse'],
    },
    {
      title: 'iPad 2021 第九代 64G WiFi版',
      description: '上课记笔记用的，屏幕贴膜至今无划痕，边框有细微磕碰。含笔尖膜和清水套。电池健康度89%。',
      price: 1350,
      originalPrice: 2499,
      condition: '轻微使用痕迹',
      category: 'electronics',
      seller: 'chen@campus.test',
      location: '剑川路学生公寓15号楼',
      images: ['tablet', 'tablet-back'],
    },
    {
      title: '英语专业八级真题套卷（近10年）',
      description: '备考专八用的，做了前两套有笔记，其余全新。附星火词汇手册。',
      price: 25,
      originalPrice: 68,
      condition: '明显使用痕迹',
      category: 'books',
      seller: 'lihua@campus.test',
      location: '滴水湖校区研究生公寓',
      images: ['tem'],
    },
    {
      title: '大学英语四级真题套卷 全新未拆',
      description: '买多了两套，全新塑封未拆。拍下自取或放宿管处。',
      price: 18,
      originalPrice: 42,
      condition: '全新',
      category: 'books',
      seller: 'lihua@campus.test',
      location: '滴水湖校区研究生公寓',
      images: ['cet'],
    },
    {
      title: '尤尼克斯羽毛球拍 天斧88D Pro 4U',
      description: '打了半年，拍框无磕碰，磅数26。送的拍套有点旧。急着回血，诚心来。',
      price: 620,
      originalPrice: 1480,
      condition: '轻微使用痕迹',
      category: 'sports',
      seller: 'zhang@campus.test',
      location: '普陀校区体育馆旁',
      images: ['racket'],
    },
    {
      title: '可调节哑铃一对 20kg',
      description: '宿舍健身用的，包胶不伤地板。毕业出，仅自提（挺沉的），普陀校区可送。',
      price: 120,
      originalPrice: 299,
      condition: '轻微使用痕迹',
      category: 'sports',
      seller: 'zhang@campus.test',
      location: '中北18舍',
      images: ['weights'],
    },
    {
      title: '瑜伽垫 TPE加厚防滑',
      description: '跟练keep用的，已消毒清洗，卷起来无裂缝。附背带。',
      price: 30,
      originalPrice: 79,
      condition: '几乎全新',
      category: 'sports',
      seller: 'zhang@campus.test',
      location: '中北18舍',
      images: ['mat'],
    },
    {
      title: '黑色短款羽绒服 L 码',
      description: '去年冬天买的，洗过一次收纳很好，无破损无起球。身高175-180合适。',
      price: 380,
      originalPrice: 1280,
      condition: '几乎全新',
      category: 'fashion',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['coat'],
    },
    {
      title: '雅马哈 F310 民谣吉他 + 琴包变调夹',
      description: '社团退了不弹了。音准没问题，面板有一处小掉漆（图2）。全套带走。',
      price: 450,
      originalPrice: 999,
      condition: '明显使用痕迹',
      category: 'music-art',
      seller: 'lihua@campus.test',
      location: '滴水湖校区研究生公寓',
      images: ['guitar', 'guitar-detail'],
    },
    {
      title: '英雄钢笔 礼盒装 1001',
      description: '考研上岸奖励自己买的，用了不到一支墨囊，附两瓶墨水。适合练字。',
      price: 55,
      originalPrice: 128,
      condition: '几乎全新',
      category: 'music-art',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['pen'],
    },
    {
      title: '宿舍小冰箱 10L 迷你静音',
      description: '夏天囤酸奶冰可乐神器，制冷正常噪音小。毕业带不走，痛出。仅自提。',
      price: 150,
      originalPrice: 399,
      condition: '轻微使用痕迹',
      category: 'daily',
      seller: SELLER_EMAIL,
      location: '中北5舍',
      images: ['fridge', 'fridge-open'],
    },
    {
      title: '男士洗面奶 全新 150ml',
      description: '囤多了，全新未拆封，日期到2028年。低价转。',
      price: 25,
      originalPrice: 59,
      condition: '全新',
      category: 'beauty',
      seller: 'chen@campus.test',
      location: '剑川路学生公寓15号楼',
      images: ['cleanser'],
    },
    {
      title: '捷安特 ATX610 山地自行车 26寸',
      description: '大二买的通勤用，前后刹换过新的，链条上过油。毕业出，送车锁和打气筒。自提可试骑。',
      price: 400,
      originalPrice: 1398,
      condition: '明显使用痕迹',
      category: 'others',
      seller: 'zhang@campus.test',
      location: '中山北路3663号校门车棚',
      images: ['bike', 'bike-detail'],
    },
    {
      title: '宿舍落地衣架 双杆加固款',
      description: '搬家出。承重好不晃，已拆好方便搬运。闵行校区剑川路公寓面交。',
      price: 35,
      originalPrice: 89,
      condition: '轻微使用痕迹',
      category: 'daily',
      seller: 'chen@campus.test',
      location: '剑川路学生公寓15号楼',
      images: ['rack'],
    },
    {
      title: '雾蓝色真无线蓝牙耳机',
      description: '双十一凑单买的，试听一次不合适耳型，全新成色。发票还在。',
      price: 210,
      originalPrice: 349,
      condition: '几乎全新',
      category: 'electronics',
      seller: 'lihua@campus.test',
      location: '滴水湖校区研究生公寓',
      images: ['earbuds'],
    },
  ]

  const createdItems = []
  for (const def of itemDefs) {
    const seller = users[def.seller]
    let record = await findRecord('items', { title: def.title, seller })
    if (!record) {
      record = await api('/api/collections/items/records', {
        method: 'POST',
        formData: imageFormData(
          {
            title: def.title,
            description: def.description,
            price: def.price,
            originalPrice: def.originalPrice,
            condition: def.condition,
            category: categories[def.category],
            seller,
            location: def.location,
            status: 'on_sale',
            views: 0,
          },
          def.images
        ),
      })
      process.stdout.write(`   + ${def.title}\n`)
    }
    createdItems.push(record)
  }

  // ---------- 收藏 & 订单（演示数据） ----------
  const buyer = users[DEMO_EMAIL]
  if (process.argv.includes('--demo')) {
    const example = createdItems.find((item) => item.title.includes('吉他'))
    if (
      example &&
      !(await findRecord('reports', { kind: 'items', target: example.id }))
    ) {
      await api('/api/collections/reports/records', {
        method: 'POST',
        body: {
          kind: 'items',
          target: example.id,
          reporter: buyer,
          targetLabel: example.title,
          status: 'pending',
          reason: '图中的型号和描述似乎不一致，请协助核实。',
        },
      })
    }
  }
  const otherItems = createdItems.filter((item) => item.seller !== buyer)
  console.log('>> 创建演示收藏与订单...')
  for (const item of otherItems.slice(0, 3)) {
    const favorite = { user: buyer, item: item.id }
    if (!(await findRecord('favorites', favorite))) {
      await api('/api/collections/favorites/records', {
        method: 'POST',
        body: favorite,
      })
    }
  }
  const orderTarget = otherItems[0]
  if (
    orderTarget?.status === 'on_sale' &&
    !(await findRecord('orders', { buyer, item: orderTarget.id }))
  ) {
    await api('/api/collections/orders/records', {
      method: 'POST',
      body: {
        item: orderTarget.id,
        buyer,
        seller: orderTarget.seller,
        price: orderTarget.price,
        message: '同学你好，我想要这个，今晚可以丽娃食堂门口面交吗？',
        status: 'pending',
      },
    })
  }

  // ---------- 许愿 & 通知（演示数据） ----------
  console.log('>> 创建演示许愿与通知...')
  const wishDefs = [
    {
      email: DEMO_EMAIL,
      title: '考研数学复习全书',
      description: '2026 版最好，笔记少一点的，普陀校区面交',
      category: 'books',
      budgetMax: 40,
      // 用于生成一条演示提醒：匹配到的商品关键词
      matchItemKeyword: '考研数学复习全书',
    },
    {
      email: DEMO_EMAIL,
      title: 'Kindle 电子书阅读器',
      description: 'Paperwhite 系列都行，屏幕无划痕即可',
      category: 'electronics',
      budgetMax: 350,
      matchItemKeyword: 'Kindle',
    },
    {
      email: 'chen@campus.test',
      title: '民谣吉他',
      description: '初学者用过的就行，闵行校区自提',
      category: 'music-art',
      budgetMax: 200,
    },
    {
      email: 'lihua@campus.test',
      title: '小米台灯 护眼',
      description: '宿舍用，能调亮度的',
      category: 'daily',
      budgetMax: 30,
    },
    {
      email: 'zhang@campus.test',
      title: '瑜伽垫',
      description: 'TPE 材质，厚度 8mm 以上',
      category: 'sports',
      budgetMax: 25,
    },
  ]
  for (const def of wishDefs) {
    const userId = users[def.email]
    const payload = {
      title: def.title,
      description: def.description,
      category: categories[def.category],
      budgetMax: def.budgetMax,
      status: 'open',
    }
    let record = await findRecord('wishes', { user: userId, title: def.title })
    if (!record) {
      record = await api('/api/collections/wishes/records', {
        method: 'POST',
        body: { ...payload, user: userId },
      })
      process.stdout.write(`   + 许愿 ${def.title}\n`)
    }

    // 演示提醒：为该许愿匹配一件在售商品
    if (!def.matchItemKeyword) continue
    const existing = await findRecord('notifications', {
      user: userId,
      wish: record.id,
    })
    if (existing) continue
    const query = new URLSearchParams({
      filter: `title ~ ${JSON.stringify(def.matchItemKeyword)} && status = 'on_sale'`,
      perPage: '1',
    })
    const { items: matched } = await api(`/api/collections/items/records?${query}`)
    const item = matched[0]
    if (!item || (record.budgetMax && item.price > record.budgetMax)) continue
    await api('/api/collections/notifications/records', {
      method: 'POST',
      body: {
        user: userId,
        wish: record.id,
        type: 'wish_match',
        item: item.id,
        message: `有卖家发布了与你许愿「${record.title}」相关的商品：${item.title}（¥${item.price}），快去看看吧`,
        read: false,
      },
    })
  }

  console.log('\n✅ Seed 完成!')
  console.log(
    `   用户 ${Object.keys(users).length} 个, 商品 ${createdItems.length} 件, 许愿 ${wishDefs.length} 条`
  )
}

main().catch((e) => {
  console.error('❌ Seed 失败:', e.message)
  process.exit(1)
})
