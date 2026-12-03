# 校园集市 - Campus Marketplace

面向高校学生的校园二手交易平台。基于 [shadcn-admin](https://github.com/satnaing/shadcn-admin) 前端模板改造，使用 [PocketBase](https://pocketbase.io) 作为后端。

## 技术栈

- **前端**: React 19 + TypeScript + Vite 8 + TanStack Router/Query + shadcn/ui + Tailwind CSS 4
- **后端**: PocketBase v0.40.6（BaaS：数据库 + 认证 + 文件存储 + API 规则）

## 快速启动

```bash
# 1. 启动 PocketBase（首次启动自动应用 migration）
cd server
./pocketbase.exe serve --http=127.0.0.1:8090

# 2. 初始化种子数据（可选，首次执行）
cd ..
node server/scripts/seed.mjs

# 3. 启动前端
corepack pnpm install
corepack pnpm exec vite --port 5173
```

打开 http://localhost:5173 即可使用。

## 演示账号

| 账号 | 密码 | 说明 |
|---|---|---|
| demo@campus.test | Test123456! | 普通用户（含收藏与意向单演示数据） |
| xiaoyu@campus.test | Test123456! | 卖家账号（发布 6 件商品） |
| admin@campus.test | CampusAdmin2026! | PocketBase 超级用户（管理后台 127.0.0.1:8090/_/） |

## 功能

- **认证**：邮箱注册 / 登录 / 退出，路由守卫（未登录自动跳转登录页并回跳）
- **市场**：商品卡片网格、关键词搜索（防抖）、分类筛选、成色/价格区间筛选、排序、分页
- **商品**：发布（最多 9 图上传）、编辑、查看、上下架、标记已售、删除
- **详情页**：多图浏览、卖家信息与联系方式、浏览量统计、收藏
- **交易**：买家发起意向单（附留言）→ 卖家接受（商品转已预订）→ 确认完成（商品转已售）→ 可取消（商品回在售）
- **收藏**：一键收藏 / 取消，收藏夹管理
- **个人中心**：昵称/校区/电话/微信/简介维护、头像上传、修改密码

## 目录结构

```
server/                    PocketBase
  pocketbase.exe           可执行文件（git 忽略）
  pb_migrations/           集合结构与规则（JS migration，版本化）
  pb_data/                 运行时数据库（git 忽略）
  scripts/
    seed.mjs               种子数据（用户/分类/19件商品/演示订单）
    e2e-check.mjs          API 端到端校验（22 项断言）
    ui-preview.mjs         浏览器 UI 验收（Playwright 截图到 .preview/）
src/
  lib/pb.ts                PB 客户端 + 类型定义 + 工具函数
  stores/auth-store.ts     zustand ↔ PocketBase authStore 桥接
  features/
    market/                市场首页（api.ts 为全部数据 hooks）
    items/                 商品详情 / 发布编辑表单
    my/                    我的发布 / 收藏 / 交易
    auth/                  登录注册
    settings/              个人资料 / 修改密码
  routes/                  TanStack Router 文件路由
```

## 数据模型

| 集合 | 说明 | 关键规则 |
|---|---|---|
| `users` | 用户（auth），含昵称/校区/电话/微信/简介 | — |
| `categories` | 8 个商品分类 | 公开只读 |
| `items` | 商品（图片≤9、价格、成色、状态、浏览量） | 公开浏览；仅卖家可改删；发布时 seller 必须是本人 |
| `favorites` | 收藏（用户-商品） | 仅本人读写 |
| `orders` | 意向单（买家/卖家/价格/留言/状态） | 仅买卖双方可见可流转 |

## 验收

```bash
node server/scripts/e2e-check.mjs   # 22 项 API 断言（权限/越权/交易闭环）
node server/scripts/ui-preview.mjs  # 浏览器走通 9 个页面流程
corepack pnpm exec tsc -b           # TypeScript 严格检查
corepack pnpm build                 # 生产构建
```
