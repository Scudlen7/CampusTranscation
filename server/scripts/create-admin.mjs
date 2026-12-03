import PocketBase from 'pocketbase'

const {
  PB_URL = 'http://127.0.0.1:8090',
  PB_SUPERUSER_EMAIL,
  PB_SUPERUSER_PASSWORD,
  PB_ADMIN_EMAIL,
  PB_ADMIN_PASSWORD,
} = process.env

try {
  if (
    !PB_SUPERUSER_EMAIL ||
    !PB_SUPERUSER_PASSWORD ||
    !PB_ADMIN_EMAIL ||
    !PB_ADMIN_PASSWORD
  ) {
    throw new Error(
      '请设置 PB_SUPERUSER_EMAIL、PB_SUPERUSER_PASSWORD、PB_ADMIN_EMAIL 和 PB_ADMIN_PASSWORD'
    )
  }

  const pb = new PocketBase(PB_URL)
  await pb
    .collection('_superusers')
    .authWithPassword(PB_SUPERUSER_EMAIL, PB_SUPERUSER_PASSWORD)
  const { fields } = await pb.collections.getOne('users')
  if (
    !fields.some((field) => field.name === 'isAdmin' && field.type === 'bool')
  ) {
    throw new Error('请先应用管理员相关的 PocketBase 数据库迁移')
  }
  const users = pb.collection('users')
  const {
    items: [existing],
  } = await users.getList(1, 1, {
    filter: pb.filter('email = {:email}', { email: PB_ADMIN_EMAIL }),
    skipTotal: true,
  })
  if (existing && !existing.isAdmin) {
    throw new Error('该邮箱已注册为普通用户，请使用一个新的管理员邮箱')
  }
  if (!existing) {
    await users.create({
      email: PB_ADMIN_EMAIL,
      password: PB_ADMIN_PASSWORD,
      passwordConfirm: PB_ADMIN_PASSWORD,
      nickname: '平台管理员',
      isAdmin: true,
    })
  }
  console.log(
    existing ? '管理员账号已存在，原密码仍有效。' : '管理员账号已创建。'
  )
} catch (error) {
  console.error(`创建管理员失败。${error.response?.message || error.message}`)
  process.exitCode = 1
}
