---
version: 1
slug: "src-features-market-index-tsx"
primary_target: "src/features/market/index.tsx"
related_targets: ["src/features/items/detail.tsx","src/features/items/item-form.tsx","src/features/auth/auth-layout.tsx","src/features/wishes/index.tsx","src/components/layout/authenticated-layout.tsx"]
---

## Direction contract

- THESIS　学生从自己能到的校区找闲置，先看实物和价格。管理工作区留给管理员。
- OWN-WORLD　校园摄影集的装帧。封面是丽娃河畔单车与红砖楼的套色插画，内页让实物照片占满网格。松绿 #00664f、浅薄荷 #def4e9、墨色 #152e28、白 #ffffff、价格砖橘 #be421f。中文优先系统黑体，数字用同一套西文字体、等宽数字。
- STORY　选择校区搜索，点图看成色、地点，收藏或发意向。无结果时带关键词去许愿。发布和交易常驻导航。图集支持触摸和键盘翻看，返回保留筛选和位置。
- FIRST VIEWPORT　居中 1200px 左右。顶栏左侧品牌与导航，右侧发布与账号。横幅左边是标题与搜索，右侧是校园。分类与筛选下方并列四张实物图。窄屏双列，导航移到底部。首屏能看清商品与售价。
- FORM　7 / 校园摄影集，seed:8a0f4ce386f15e85。收藏即时变色，切换分类时用短过渡保留视觉位置，减少动态效果时取消过渡。
- FINISH　unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
