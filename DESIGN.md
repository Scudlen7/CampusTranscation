---
name: 校园集市
description: 以校园插画、实物照片和醒目价格组织校内二手交易界面。
colors:
  primary: "#00664f"
  primary-foreground: "#fff"
  secondary: "#e6f4ef"
  secondary-foreground: "#005a45"
  accent: "#ddf3eb"
  accent-foreground: "#00513e"
  price: "#be421f"
  favorite: "#ba2d43"
  destructive: "#be2936"
  background: "#f8faf9"
  foreground: "#152b26"
  card: "#fff"
  muted: "#edf2f0"
  muted-foreground: "#576b65"
  border: "#dce6e2"
  input: "#adbfba"
  ring: "#00775c"
  warm-primary: "#924329"
  warm-price: "#ae381e"
  warm-background: "oklch(0.985 0.011 85)"
  dark-primary: "#7de5bd"
  dark-price: "#ffa183"
  dark-background: "#101b19"
typography:
  headline:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  section:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  title:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.428571
  label:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.428571
  caption:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.333333
  price:
    fontFamily: "Inter, system-ui, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "0.75rem"
  xl: "1rem"
  category: "1.25rem"
spacing:
  unit: "0.25rem"
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
  2xl: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.secondary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-outline-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-ghost-hover:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-foreground}"
  button-link:
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "#fff"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0.5rem 1rem"
    height: "2.5rem"
  input:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0.25rem 0.75rem"
    height: "2.5rem"
    width: "100%"
  market-nav:
    backgroundColor: "{colors.card}"
    textColor: "{colors.muted-foreground}"
    height: "4.5rem"
  market-nav-current:
    textColor: "{colors.primary}"
  category-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.category}"
    padding: "0 0.75rem"
    height: "2.5rem"
  item-card:
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
  item-card-cover:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.xl}"
  item-card-price:
    textColor: "{colors.price}"
    typography: "{typography.price}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "1.5rem 0"
  auth-submit:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "2.875rem"
---

# Design System: 校园集市

## Overview

**Creative North Star: "校园摄影集"**

集市和登录页用河畔的单车、石桥与红砖楼标明地点。进入商品列表，照片占据每列的大部分空间。标题、售价和校区紧跟照片，方便同学在相邻几件商品之间比较。

许愿和交易记录以文字为主，留足换行空间，把预算或下一步操作放在容易找到的位置。管理员在独立侧栏里切换任务，沿用同一套文字、边框和按钮。

**Key Characteristics:**

- 绿色购物袋标志带一颗黄点，旁边保留中文名「校园集市」。
- 松绿标识当前选择和主操作，砖橘突出金额，灰绿承载地点与时间。
- 列表封面填满画幅，详情图保留全貌。

## Colors

### Primary

松绿（`primary`）用于主按钮、当前导航、选中分类和文字链接。实底控件配套使用 `primary-foreground`。键盘焦点使用独立的 `ring`，在已选状态下也要能辨认。

### Secondary

薄荷浅底和深绿字（`secondary`、`secondary-foreground`）用于次操作、已生效的筛选和头像占位。描边按钮与透明按钮悬停时使用 `accent` 和 `accent-foreground`。

### Tertiary

砖橘（`price`）突出金额。莓红（`favorite`）配实心爱心表示已收藏。警示红（`destructive`）用于删除、错误提示和受限状态，搭配明确的动词或原因。

**The Price Rule.** 现价和预算使用金额色。原价高于现价时才显示，并以次要文字色加删除线。

### Neutral

雾白页面（`background`）托住白色导航与面板（`card`）。标题和正文用墨绿（`foreground`），时间、校区和辅助说明用灰绿（`muted-foreground`）。图片占位用 `muted`，分隔线用 `border`，可输入区域用 `input` 描边。

默认跟随系统切换浅色或深色，暖色单独选择。上方色表以浅色为基准，另列暖色的米白、陶土棕、赭红和深色的墨绿、薄荷亮绿、亮杏橘。组件始终读取 [主题变量](src/styles/theme.css) 的同名角色，前缀仅用于对照。深色下只压低集市横幅插画的亮度，商品照片保留原色。

## Typography

默认拉丁字母和数字用本地 Inter，中文按系统字体、苹方、微软雅黑、Noto Sans CJK SC 的顺序回退。外观设置可改用 Manrope 或系统字体。标题、正文和金额继承同一套字体。

| 用途 | 窄屏 | 宽屏 | 排版 |
| --- | --- | --- | --- |
| 发布、许愿墙和管理页标题 | 24px | 30px | 粗体（700），字距 −0.025em |
| 列表分区 | 18px | 20px | 粗体（700），数量用常规字重 |
| 商品名 | 14px | 16px | 半粗体（600） |
| 列表现价 | 20px | 1.35rem | 粗体（700），等宽数字，行高 24px |
| 详情现价 | 30px | 36px | 粗体（700），等宽数字 |
| 正文与操作 | 14px | 14px | 正文 400，按钮 500，常规行高 20px |
| 网格内的校区、时间和原价 | 12px | 12px | 常规（400），行高 16px |

表中宽屏从 40rem 起算。窄于 375px 时，网格内的百万级现价缩至 16px。详情描述使用更宽的行距（15px 字号、28px 行高），保留发布者输入的换行。

**The Title Rule.** 商品网格允许标题单行省略。详情标题和许愿正文允许长中文与连续字符换行。

## Layout

学生端主体居中，外宽上限 80rem。以 4px 为基本间距，图标和短标签常隔 6–8px，内容分组常隔 16–24px。下表以根字号 16px 换算。

| 视口 | 容器单侧内边距 | 商品网格 | 许愿网格 | 学生导航 |
| --- | --- | --- | --- | --- |
| 小于 640px | 16px | 2 列，列距 12px，行距 24px | 1 列 | 顶栏与底部五项 |
| 640–767px | 32px | 2 列，列距 20px，行距 32px | 1 列 | 顶栏与底部五项 |
| 768–1023px | 32px | 3 列，列距 20px，行距 32px | 2 列 | 顶栏横排 |
| 1024px 及以上 | 32px | 4 列，列距 20px，行距 32px | 3 列 | 顶栏横排 |

- **商品详情与发布**共用更窄的主体（最大 72rem）。详情自 48rem 起将图集与信息左右并排（1.12∶1）。发布自 64rem 起右侧常驻 21rem 预览，较窄时用按钮打开预览弹窗。
- **登录与注册**的表单宽度上限为 24rem。自 64rem 起右侧展示同学面交换书的竖幅插画，较窄时将河畔横图放在表单上方。
- **管理界面**用可收起的侧栏和记录列表。概览数据共用一圈边框，内部以 1px 细线分隔，自 64rem 起从两列变为四列。

## Elevation & Depth

通用面板依靠底色和细边框分组。主按钮、描边按钮和次按钮下方有极浅阴影。搜索框和图片上的收藏按钮略高一层，筛选浮层再高一层。对话框使用最深的常规阴影和半透明黑色遮罩（50%）。[组件预览](.impeccable/design.json) 收录各层的实际阴影值。

**The Photo Rule.** 商品列表用留白分组。图片裁切在自己的圆角内，收藏按钮浮在图上，整张商品卡保持平面。

## Shapes

默认圆角基准为 12px。普通按钮和输入框稍紧（10px），登录控件用基准值。封面、图集、表单和记录面板用较大圆角（16px）。搜索框、分类和顶栏发布入口两端全圆。头像、商品图上的收藏按钮和翻图控件保持正圆。

## Components

### 导航与搜索

- 桌面顶栏高 72px，当前入口用粗体、主色和底部短线（3px）。手机顶栏高 60px，保留品牌、消息与账号。底栏每项至少高 64px，发布居中，内容区预留 72px 加底部安全区。
- 搜索框把校区、关键词和提交动作放在一起，内部获得焦点时整框亮起（2px）。输入法组词结束后再计时，停输 350ms 自动搜索，回车可立即提交。窄屏保留搜索图标和可访问名称。
- 分类按钮高 40px，图标 18px。未选项悬停时显示浅底，选中项用主色实底和 `aria-pressed`。选中项的焦点框向内收 2px，沿用按钮文字色，避免淹没在实底中。不足 64rem 时可横滑或展开，左右渐隐提示还有内容。

### 商品与许愿

- 网格封面在 40rem 以下为方形，达到 40rem 后采用 6∶5。悬停时仅在允许动画的环境里放大照片（1.035 倍，300ms）。缺图保留原画幅，显示图标和「暂无图片」。非在售状态写在左上角，收藏独立于详情链接。
- 手机保留商品名、价格、校区与时间，宽屏补充成色和卖家。详情图集在 4∶3 区域内完整显示图片，支持箭头、左右方向键、触摸滑动和大图查看。
- 许愿卡以作者和时间开头，标题与需求可以换行。底部并列预算和操作，卡片内边距从 16px 增到 24px。通用记录面板也使用细边框，默认上下留白 24px。

### 按钮与表单

- 普通按钮高 40px，水平内边距 16px，带图标时收至 12px。紧凑按钮高 36px，大按钮高 44px。主操作实底，次操作浅底，取消或返回可用描边，辅助工具可用透明底。文字链接悬停加下划线，删除操作写清对象。
- 通用输入框高 40px，登录与注册控件高 46px。小于 768px 时表单输入字号至少为 16px。错误字段用警示色描边，附近写明改法。禁用的通用按钮和输入框降至 50% 不透明度。
- 普通链接和原生按钮的键盘焦点用 2px 外框，偏移 3px。通用按钮与输入框使用 3px 半透明焦点环。常规变色过渡为 150ms。开启减少动态效果后取消平滑滚动，将动画与过渡缩至 0.01ms。

### 加载与反馈

初次加载用骨架占位。没有匹配商品时可清空条件或把关键词、分类和最高价带去许愿。请求失败时提供「重新加载」，收藏状态失败可单独重试。短消息在桌面右下角显示，手机移至顶部居中，避开底部导航。

## Do's and Don'ts

- **Do** 在窄屏同时检查长标题、大额价格和完整校区名，保留可读的现价与地点。
- **Do** 用键盘逐项检查分类、收藏、图集与弹窗，保证焦点可见，选中项能滚入视野。
- **Do** 在浅色、暖色和深色下分别检查操作文字、价格、校验提示和图片上的控件。
- **Don't** 用插画替代缺失的商品照片，也不要在详情图里裁掉物品边缘。
- **Don't** 把校区写成认证标志，或在公开列表、留言和审核记录里展示私人联系方式。
- **Don't** 在请求失败时显示「暂无商品」，也不要只靠颜色区分已预订、已售和操作错误。
