# 校园集市

面向高校学生的二手交易平台。学生可以发布闲置商品、搜索和收藏商品，并向卖家发起购买意向，约定校内面交。

## 本地启动

1. 安装 Node.js 24 和 pnpm。尚未安装 pnpm 时，可运行 `npm install -g pnpm@12.23.0`。如果系统里已有同名命令，先确认终端解析到的是独立安装的 pnpm。
2. 下载适合本机系统和架构的 PocketBase v0.40.6，将解压出的可执行文件放进 `server/`。Windows 使用 `pocketbase.exe`，macOS 和 Linux 使用 `pocketbase`。[PocketBase v0.40.6 下载](https://github.com/pocketbase/pocketbase/releases/tag/v0.40.6)
3. 在仓库根目录运行以下命令。

```bash
pnpm install --frozen-lockfile
pnpm dev
```

一条 `pnpm dev` 同时启动前端和 PocketBase，并自动应用数据库迁移。按 `Ctrl+C` 可停止两个服务。

| 入口                | 地址                                                  |
| ------------------- | ----------------------------------------------------- |
| 校园集市            | [http://127.0.0.1:5173](http://127.0.0.1:5173)        |
| PocketBase 管理后台 | [http://127.0.0.1:8090/\_/](http://127.0.0.1:8090/_/) |

## 初始化演示数据

1. 首次启动时，打开 PocketBase 输出的安装链接，创建一个本地超级用户。
2. 在仓库根目录创建 `.env.local`，填入该超级用户的邮箱和密码。另开一个终端运行种子脚本，保留 `pnpm dev` 运行。

```dotenv
PB_SUPERUSER_EMAIL=替换为你的本地超级用户邮箱
PB_SUPERUSER_PASSWORD=替换为你的本地超级用户密码
```

```bash
node --env-file-if-exists=.env.local server/scripts/seed.mjs
```

脚本会导入 8 个分类、19 件示例商品、演示收藏和一笔购买意向。重复执行会补齐缺少的记录，保留已存在的账号密码和商品状态。商品配图来自 Lorem Picsum，下载失败时仍会导入商品记录。

默认本地演示账号如下。可在首次导入前设置 `PB_DEMO_EMAIL` / `PB_DEMO_PASSWORD` 和 `PB_SELLER_EMAIL` / `PB_SELLER_PASSWORD`，分别替换买家和卖家账号。

| 角色 | 默认邮箱             | 默认密码      | 可以体验                       |
| ---- | -------------------- | ------------- | ------------------------------ |
| 买家 | `demo@campus.test`   | `Test123456!` | 浏览商品、查看收藏及发出的意向 |
| 卖家 | `xiaoyu@campus.test` | `Test123456!` | 管理自己的商品、处理收到的意向 |

`.env.local`、PocketBase 可执行文件及 `server/pb_data/` 均由 Git 忽略。数据库和上传文件保存在本机的 `server/pb_data/`。

## 创建平台管理员

启动 PocketBase 并应用迁移后，在 `.env.local` 中填入本地超级用户的 `PB_SUPERUSER_EMAIL` 和 `PB_SUPERUSER_PASSWORD`，再设置一个尚未注册的 `PB_ADMIN_EMAIL` 和独立的 `PB_ADMIN_PASSWORD`。

```bash
node --env-file-if-exists=.env.local server/scripts/create-admin.mjs
```

管理员使用校园集市的登录页进入 `/admin`，侧栏提供平台概况、账户管理、商品管理、许愿管理、交易意向和处置记录。

- **账户管理**可搜索账号，查看邮箱、姓名、校区和注册时间，限制或恢复普通账号发布内容和发起购买意向的权限。受限账号仍可登录并处理已存在的意向。
- **商品与许愿管理**可查看发布者、标题、描述和商品图片，隐藏或恢复内容。隐藏商品暂停新的购买意向和接受操作，已接受的意向仍可处理。隐藏许愿暂停匹配提醒。
- **交易意向**可按商品、买卖双方或意向 ID 搜索，查看价格、留言和状态。管理员可取消待处理或已接受的意向。取消已接受的意向时会同步释放该商品的预订。
- **处置记录**保存每次状态变更的操作人、时间、对象和原因。

线上环境可由该环境的 PocketBase 超级用户在 `users` 集合中创建账号并勾选 `isAdmin`。市场隐藏控制商品记录与交易入口，已经分享的公开图片链接仍可访问。

## 功能与代码位置

校园集市的用户和平台管理员登录后，最多可连续使用 2 小时。到期后工作台会返回登录页，需要重新登录。部署此版本时，先更新 PocketBase 的迁移和钩子，再发布前端。迁移会使此前的校园集市会话失效一次。

| 功能                                   | 代码位置                                       |
| -------------------------------------- | ---------------------------------------------- |
| 注册、登录、登录后回跳                 | `src/features/auth/`                           |
| 市场搜索、分类、校区、价格、成色与排序 | `src/features/market/`                         |
| 商品详情、发布、多图上传、留言与编辑   | `src/features/items/`                          |
| 许愿墙                                 | `src/features/wishes/`                         |
| 许愿匹配、交易和留言通知               | `src/components/layout/notifications-bell.tsx` |
| 我的发布、收藏和交易                   | `src/features/my/`                             |
| 管理后台与内容审核                     | `src/features/admin/`                          |
| 个人资料、头像、密码与通知偏好         | `src/features/settings/`                       |
| PocketBase 集合结构、迁移与钩子规则    | `server/pb_migrations/`、`server/pb_hooks/`    |

交易从买家发起意向开始。卖家接受后商品为已预订，交易完成后为已售，取消后可回到在售状态。

前端使用 React、TypeScript、Vite、TanStack Router / Query、shadcn/ui 和 Tailwind CSS，基于 shadcn-admin 模板改造。后端使用 PocketBase 管理 SQLite、账号、图片文件和访问规则。[shadcn-admin 模板](https://github.com/satnaing/shadcn-admin)

## 验证

```bash
pnpm lint
pnpm build
pnpm exec playwright install chromium
pnpm test
node server/scripts/admin-check.mjs
```

本地服务启动并导入种子数据后，还可以用以下脚本检查 API 和浏览器流程。API 检查在本地演示库中创建测试记录，浏览器截图保存到 `.preview/`。

```bash
node --env-file-if-exists=.env.local server/scripts/e2e-check.mjs
node --env-file-if-exists=.env.local server/scripts/ui-preview.mjs
```
