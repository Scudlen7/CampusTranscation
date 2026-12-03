/// <reference path="../pb_data/types.d.ts" />

// 校区选项更新：东/西/南校区 → 普陀/闵行/滴水湖校区
// 1) 先替换 users.campus 的可选值（否则保存新值时校验不通过）
// 2) 再按原始值查找旧数据并映射到新校区，避免老数据因取值非法而无法保存
const CAMPUSES = ['普陀校区', '闵行校区', '滴水湖校区']
const LEGACY = ['东校区', '西校区', '南校区']

function remapCampus(app, mapping, values) {
  const users = app.findCollectionByNameOrId('users')
  users.fields.getByName('campus').values = values
  app.save(users)

  for (const [from, to] of Object.entries(mapping)) {
    const records = app.findRecordsByFilter(
      'users',
      'campus = {:campus}',
      '',
      0,
      0,
      { campus: from }
    )
    for (const record of records) {
      record.set('campus', to)
      app.save(record)
    }
  }
}

migrate(
  (app) => {
    remapCampus(
      app,
      { 东校区: '普陀校区', 西校区: '闵行校区', 南校区: '滴水湖校区' },
      CAMPUSES
    )
  },
  (app) => {
    remapCampus(
      app,
      { 普陀校区: '东校区', 闵行校区: '西校区', 滴水湖校区: '南校区' },
      LEGACY
    )
  }
)
