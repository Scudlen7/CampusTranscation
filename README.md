# 校园集市 · Campus Market

一款面向校内面交的二手交易应用。先按校区找商品，找不到就写下预算和需求。卖家接受意向后，双方可以在站内约时间、地点，当面验货后再完成交易。

[English](#english) · [产品边界](PRODUCT.md) · [设计规范](DESIGN.md) · [面试讲解与验证记录](docs/interview.md) · [图像来源](docs/visual-assets.md)

![校园集市桌面版，校区搜索、分类和在售商品](docs/screenshots/market.png)

## 本地体验

需要 Node.js 24.4 或更高的 24.x 版本、pnpm 12.23.0 和 [PocketBase v0.40.6](https://github.com/pocketbase/pocketbase/releases/tag/v0.40.6)。下载对应系统和架构的压缩包，解压到本地，把可执行文件放在 `server/pocketbase.exe`（Windows）或 `server/pocketbase`（macOS、Linux，需有执行权限）。尚未安装 pnpm 时可运行 `npm install -g pnpm@12.23.0`。

在仓库根目录执行

```bash
pnpm install --frozen-lockfile
pnpm demo
```

打开 [127.0.0.1:5174](http://127.0.0.1:5174/)。演示环境会在系统临时目录启动独立的 PocketBase，监听本机 8091，导入 8 个分类、19 件商品、5 条许愿、收藏、交易意向和待核查举报。配图和字体随仓库提供。按 `Ctrl+C` 退出，再次启动会得到一套新数据。演示入口仅在本地演示开发模式可用。

| 登录页入口 | 建议体验路径                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------- |
| 买家体验   | 按校区和价格找商品，收藏、留言或发送意向。搜索无结果时，可以把关键词、分类和预算带到许愿墙。      |
| 卖家体验   | 从「我的交易 → 我卖的」接受示例意向，与买家商量面交。也可以从许愿发布商品、设置封面、预览并保存。 |
| 管理体验   | 查看举报原文和对应内容，填写原因后隐藏或结束核查，再查看处置记录。                                |

要同时扮演买卖双方，请用普通窗口和隐私窗口分别登录。同一浏览器配置下的普通标签页共享登录状态。按 `Ctrl / ⌘ + K` 可搜索页面和切换主题。

<p>
  <img src="docs/screenshots/mobile.png" width="31%" alt="手机逛集市" />
  <img src="docs/screenshots/item.png" width="31%" alt="查看实物与面交信息" />
  <img src="docs/screenshots/wishes.png" width="31%" alt="许愿墙和预算" />
</p>

## 交易与隐私

- 一个账号可以买也可以卖。卖家接受一笔意向后，商品进入预订，其他意向继续等待。取消预订会释放商品。任一方确认完成，或卖家将未预订的商品标为已售，会自动结束其他待处理意向。
- 公开资料只提供昵称、头像、校区和简介。仅在意向已接受且交易仍进行时，双方可查看对方已填写的电话和微信，并发送面交消息。结束后联系方式字段收回，历史消息对双方只读。**已经发进消息的文字不会随交易结束而撤回。**
- 举报支持商品、许愿和公开留言。举报者可在「我的举报」中查看结果。平台管理员可以限制账号、隐藏和恢复内容、取消意向，管理界面不提供交易双方的私聊和联系方式。PocketBase 超级用户拥有数据库权限，须单独保管凭据。
- 校区由用户填写，未做学籍认证。平台不提供在线付款、资金担保或物流。隐藏内容后，先前已分享的公开图片地址仍可能访问。发布草稿仅将文字保存在当前标签页，刷新后需重新选图。

## 使用持久化开发库

`pnpm dev` 启动 [前端 5173](http://127.0.0.1:5173/) 和 [PocketBase 8090](http://127.0.0.1:8090/_/)，自动应用 `server/pb_migrations/` 中的迁移。数据与上传文件保存在 `server/pb_data/`。**已有数据请先备份该目录。** 如果只想试看，使用上面的 `pnpm demo` 即可。

1. 第一次启动时，使用 PocketBase 输出的安装链接创建本地超级用户。
2. 若需导入样例或创建平台管理员，在仓库根目录建立已被 Git 忽略的 `.env.local`。管理员使用独立的新邮箱和密码。只运行样例导入时无需后两项。

```dotenv
PB_SUPERUSER_EMAIL=本机超级用户邮箱
PB_SUPERUSER_PASSWORD=本机超级用户密码
PB_ADMIN_EMAIL=平台管理员邮箱
PB_ADMIN_PASSWORD=平台管理员密码
```

3. 保留开发服务，另开终端按需执行。第一条仅向本机库写入演示数据，第二条为平台创建管理员。

```bash
node --env-file-if-exists=.env.local server/scripts/seed.mjs
node --env-file-if-exists=.env.local server/scripts/create-admin.mjs
```

样例脚本会补齐缺少的记录，保留已有账号密码与商品状态。默认买家 `demo@campus.test`、卖家 `xiaoyu@campus.test`，本地样例密码均为 `Test123456!`。首次导入前可用 `PB_DEMO_EMAIL` / `PB_DEMO_PASSWORD` 和 `PB_SELLER_EMAIL` / `PB_SELLER_PASSWORD` 成对替换。请勿在真实业务库导入演示账号。

平台管理员使用普通登录页进入 `/admin`。普通账号和管理员会话均为 2 小时。前端以 `VITE_POCKETBASE_URL` 指定后端地址，默认值为 `http://127.0.0.1:8090`。不要将超级用户凭据写入 `VITE_*` 变量。

## 代码与验证

前端采用 React 19、TypeScript、Vite、TanStack Router / Query、Tailwind CSS 和 shadcn/ui，基于 [shadcn-admin](https://github.com/satnaing/shadcn-admin) 改造。PocketBase 管理 SQLite、鉴权、文件和实时订阅。

| 要找的实现                   | 入口                                                                     |
| ---------------------------- | ------------------------------------------------------------------------ |
| 登录、资料、主题、通知与导航 | `src/features/auth/`、`src/features/settings/`、`src/components/layout/` |
| 搜索、商品、许愿与发布       | `src/features/market/`、`src/features/items/`、`src/features/wishes/`    |
| 收藏、交易、聊天与举报反馈   | `src/features/my/`                                                       |
| 内容审核、账号限制与操作记录 | `src/features/admin/`、`server/pb_hooks/admin.pb.js`                     |
| 权限、状态流转与数据模型     | `server/pb_hooks/`、`server/pb_migrations/`                              |
| 可重复的本地验收             | `server/scripts/admin-check.mjs`、`server/scripts/acceptance.mjs`        |

```bash
pnpm exec playwright install chromium
pnpm lint
pnpm format:check
pnpm test
pnpm test:server
pnpm test:demo
pnpm build
```

`test:server` 和 `test:demo` 都创建临时数据库，使用独立端口。前者验证授权、交易一致性、通知与审核规则。后者启动前后端，以三个浏览器会话验证完整流程。无需预先运行开发服务或提供超级用户凭据。运行 `pnpm demo` 时还可用 `node server/scripts/ui-preview.mjs --demo` 将页面截图保存到 `.preview/`。

## English

**Campus Market** is a campus classifieds app for in-person exchanges. Students can browse listings by campus, condition and budget, post a wish when nothing matches, or offer an item to meet a request. Sellers can accept an offer and arrange a handoff through private messages. Closing the trade removes contact fields and leaves the conversation read-only. Moderators handle reports on listings, wishes and comments, with a reason recorded for each decision.

### Try it locally

Use Node.js 24.4+ on the 24.x line and pnpm 12.23.0. Download [PocketBase v0.40.6](https://github.com/pocketbase/pocketbase/releases/tag/v0.40.6) for your operating system. Place the executable at `server/pocketbase.exe` on Windows or `server/pocketbase` on macOS and Linux. Make it executable on Unix.

```bash
pnpm install --frozen-lockfile
pnpm demo
```

Open [the local demo](http://127.0.0.1:5174/). The interface is in Chinese. Choose **买家体验** for the buyer, **卖家体验** for the seller or **管理体验** for moderation. To test a live conversation, sign in with separate browser profiles. The demo uses a disposable database on port 8091 with local sample photos. Stop with `Ctrl+C`. Each restart creates fresh accounts and sample data.

`pnpm dev` starts the persistent environment on ports 5173 and 8090. Back up `server/pb_data/` before applying migrations to an existing database. To verify the project, install Chromium with `pnpm exec playwright install chromium`, then run `pnpm test`, `pnpm test:server`, `pnpm test:demo` and `pnpm build`. The two integration suites use isolated databases.

Campus affiliation is self-reported. The app does not process payments, provide escrow or arrange shipping. Public image URLs may remain accessible after moderation. The app uses React, TypeScript, TanStack Router and Query, shadcn/ui and PocketBase.
