---
version: alpha
name: SuJian Editorial
description: 极简克制、面向中文长文与技术笔记的 Jekyll 静态博客设计系统，支持原生浅色与暗黑模式切换。

colors:
  primary: "#1D4E5F"
  on-primary: "#FFFFFF"
  secondary: "#5A6065"
  neutral: "#FAFAF8"
  light:
    surface: "#FAFAF8"
    surface-container: "#F2F3F0"
    surface-container-high: "#E8EAE6"
    on-surface: "#181A1B"
    on-surface-muted: "#5A6065"
    accent: "#1D4E5F"
    accent-hover: "#143946"
    border: "#E2E5E1"
  dark:
    surface: "#111315"
    surface-container: "#181B1E"
    surface-container-high: "#22262A"
    on-surface: "#E4E6E3"
    on-surface-muted: "#949B9E"
    accent: "#76B4C8"
    accent-hover: "#97CADB"
    border: "#252A2E"

typography:
  wordmark:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  h1:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.32
    letterSpacing: -0.02em
  h2:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: -0.01em
  h3:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.55
    letterSpacing: 0em
  body:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.88
    letterSpacing: 0.015em
  meta:
    fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
    fontFeature: "'tnum' 1"
  code:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  sm:
    h1:
      fontFamily: "'LXGW WenKai', 'PingFang SC', 'Hiragino Sans GB', 'Kaiti SC', 'Microsoft YaHei', sans-serif"
      fontSize: 26px
      fontWeight: 700
      lineHeight: 1.35
      letterSpacing: -0.015em

spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
  measure: 672px
  header-height: 64px
  sm:
    margin: 20px
  lg:
    margin: 32px

rounded:
  none: 0px
  sm: 4px
  md: 6px
  full: 9999px

motion:
  state-change:
    duration: 160ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
  theme-switch:
    duration: 200ms
    delay: 0ms
    timingFunction: "ease-out"
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"

components:
  page-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
    typography: "{typography.body}"
  page-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
    typography: "{typography.body}"
  site-header-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
    height: "{spacing.header-height}"
  site-header-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
    height: "{spacing.header-height}"
  meta-text-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface-muted}"
    typography: "{typography.meta}"
  meta-text-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface-muted}"
    typography: "{typography.meta}"
  link-light:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.accent}"
  link-light-hover:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.accent-hover}"
  link-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.accent}"
  link-dark-hover:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.accent-hover}"
  code-block-light:
    backgroundColor: "{colors.light.surface-container}"
    textColor: "{colors.light.on-surface}"
    typography: "{typography.code}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  code-block-dark:
    backgroundColor: "{colors.dark.surface-container}"
    textColor: "{colors.dark.on-surface}"
    typography: "{typography.code}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  theme-toggle-light:
    backgroundColor: "{colors.light.surface-container-high}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  theme-toggle-dark:
    backgroundColor: "{colors.dark.surface-container-high}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  primary-action-light:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  primary-action-dark:
    backgroundColor: "{colors.dark.accent}"
    textColor: "{colors.dark.surface}"
    rounded: "{rounded.sm}"
    padding: "{spacing.sm}"
  hairline-light:
    backgroundColor: "{colors.light.border}"
    height: "1px"
  hairline-dark:
    backgroundColor: "{colors.dark.border}"
    height: "1px"
  archive-meta:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    typography: "{typography.meta}"
---

# SuJian Editorial Design System

## Overview

本设计系统面向个人静态博客（基于 GitHub Pages 原生 Jekyll + `minima` 覆盖体系，并兼容 `/admin/` Sveltia CMS 仅含 `title` / `date` / `body` 的极简文章字段）。站内文章同时涵盖两类语境：一类是包含接口链路、表格与代码块的深度技术拆解长文，另一类是安静私密的个人随笔与生活记录。

整体视觉方向定为 **素笺墨韵（Architectural Editorial）**：

- **克制的编辑部气质**：首屏直达内容本身，不做营销型全屏 Hero Banner，不堆叠无交互装饰标签、计数徽章或套娃卡片。
- **中文长文阅读优先**：用舒适的纸面低眩光底色、宽裕的汉字行高、恰当的每行字数（约 36 至 39 个汉字）以及清晰的中英文混排节奏承载长篇阅读。
- **原生双主题体验**：浅色如建筑素纸与冷石青墨，暗黑如哑光玄石与雾蓝微光，默认跟随系统配色，同时提供无闪烁的手动切换入口。

## Colors

色彩体系避开刺眼纯白、偏黄复古米色与暗紫霓虹，选用高对比中性灰与单一传统矿物色 **黛青 / 石青（Mineral Indigo）** 作为全站唯一强调色。所有正文与辅助文本对比度均高于 WCAG AA（4.5:1），正文核心对比度达到 AAA 级别。

### 浅色模式（Light）

- **素纸画布（`light.surface` `#FAFAF8`）**：带有极轻微矿物冷暖平衡的画廊白，相比 `#FFFFFF` 显著降低长文阅读眩光。
- **石材次表层（`light.surface-container` `#F2F3F0`）**：用于代码块、引用块背景与表头，与页面底色形成安静的层级区分。
- **交互悬停面（`light.surface-container-high` `#E8EAE6`）**：用于主题切换按钮、代码块复制按钮等轻量控件的悬停态。
- **浓墨正文（`light.on-surface` `#181A1B`）**：标题与正文的深炭黑色，对比度约 16.8:1。
- **石墨次级文（`light.on-surface-muted` `#5A6065`）**：日期、导航次级项、摘要、图注与页脚说明，对比度约 6.1:1。
- **黛青强调色（`light.accent` `#1D4E5F` / 悬停 `#143946`）**：克制的矿物蓝青，仅用于正文链接、焦点轮廓、引用左侧细线与顶部阅读进度条，对比度约 8.6:1。
- **发丝分割线（`light.border` `#E2E5E1`）**：用于顶栏底线、文章列表分隔与表格边框。

### 暗黑模式（Dark）

- **玄石画布（`dark.surface` `#111315`）**：无紫色倾向的深哑光炭石底色，夜间长时间阅读不刺眼。
- **暗石次表层（`dark.surface-container` `#181B1E`）**：代码块、表格头部与引用区域的微亮底面。
- **交互悬停面（`dark.surface-container-high` `#22262A`）**：暗色模式下的轻量按钮悬停态。
- **宣纸柔白（`dark.on-surface` `#E4E6E3`）**：避免纯白 `#FFFFFF` 在暗底上产生光晕，对比度约 14.7:1。
- **青灰次级文（`dark.on-surface-muted` `#949B9E`）**：暗色下的日期与辅助说明，对比度约 6.5:1。
- **雾蓝强调色（`dark.accent` `#76B4C8` / 悬停 `#97CADB`）**：暗底上清透柔和的矿物蓝，对比度约 8.4:1。
- **暗发丝线（`dark.border` `#252A2E`）**：克制的 1px 结构分隔线。

## Typography

采用**双字体家族 + 严格三级正文比例**策略，避免字号碎片化与多余装饰字体：

1. **主字体（UI 与正文统一）**：**霞鹜文楷（`LXGW WenKai`）**，通过 jsDelivr 按 `unicode-range` 分片按需加载 `Regular (400)` 与 `Bold (700)` WOFF2 子集（`lxgw-wenkai-webfont@1.7.0`），并辅以 `PingFang SC` / `Hiragino Sans GB` / `Kaiti SC` / `Microsoft YaHei` 系统回退。霞鹜文楷兼具仿宋的书写温度与无衬线的屏幕清晰度，自带协调的拉丁字形，特别适合中文长文随笔与技术笔记混排；使用原生 `700` 字重避免浏览器伪粗体发虚。
2. **等宽字体（仅限代码与技术链路图）**：`JetBrains Mono` 搭配系统等宽栈，仅用于 `<code>` 与 `<pre>`，不用于正文日期或统计数字；所有日期与表格数字统一在主字体上启用 `font-variant-numeric: tabular-nums`。

### 字号层级规范

除顶部站点名（`wordmark: 19px`，字重 `700`）与页面主标题（`h1: 32px`，移动端 `26px`，字重 `700`）外，正文区域严格收敛为 **3 档字号**：

- **节标题（`h2`）**：`21px`，字重 `700`，行高 `1.4`，字距 `-0.01em`。文章 Markdown 正文中若误用了 `# H1`，在样式层自动降级与 `h2` 同阶，防止喧宾夺主。
- **正文与子标题（`body` / `h3`）**：统一为 `17px`。正文段落、有序/无序列表、引用块全部保持 `17px` 与 `1.88` 行高（霞鹜文楷长文舒适区，段间距 `1.35em`）；`h3` 通过字重 `700` 与段前留白区分，不再凭空发明中间字号。
- **元信息与代码（`meta` / `code`）**：`14px`（全站不出现小于 `13px` 的文字），用于发布日期、文章列表摘要、导航链接、表头、图注与代码块。

### 中文长文排印细节

- 开启 `line-break: strict` 与 `overflow-wrap: break-word`，减少行首孤立标点与长 URL 撑破布局。
- 渐进增强使用 `text-autospace: normal`，在支持的现代浏览器中为中英文混排提供自然视距。
- 链接下划线采用 `text-underline-offset: 0.22em` 与低透明度 `text-decoration-thickness: 1px`，避免紧贴汉字底部笔画造成拥挤。

## Layout

全站采用**单栏聚焦版心**，放弃侧边栏与多栏卡片网格，让视线始终停留在文字流本身：

- **阅读版心宽度（`spacing.measure`）**：最大宽度 `672px`（在 `17px` 正文下每行约 36 至 39 个汉字，符合中文长文黄金行宽，拉丁字符亦控制在 `65ch` 以内）。
- **页面左右安全边距**：桌面端 `32px`（`spacing.lg.margin`），移动端 `20px`（`spacing.sm.margin`）。
- **节奏体系**：遵循 `4px` / `8px` 基准网格（`4 / 8 / 16 / 24 / 32 / 48 / 64px`）。
- **Jekyll 覆盖映射（保持 GitHub Pages 原生构建）**：
  - `_layouts/default.html`：全站骨架，注入防闪烁主题脚本、`lang="zh-CN"`、`jekyll-seo-tag`、`jekyll-feed` 与自定义主样式表。
  - `_layouts/home.html`：首屏直接进入按年份分组的文章目录，仅在 `site.description` 非空且不为 `"none"` 时渲染一行简介；摘要经 `strip_html` 清洗并限制为 2 行以内，防止技术文章中的 Markdown 符号或代码块破坏首页节奏。
  - `_layouts/post.html`：文章阅读页，含标题、单行日期元信息、正文排印容器、顶部 2px 阅读进度细线、代码块一键复制增强，以及页尾上一篇/下一篇线性导航。
  - `_layouts/page.html`：独立页面模板（`about.md`、`404.html`），复用 `672px` 排印版心。
  - `_includes/header.html` 与 `_includes/footer.html`：极简单行顶栏与静默页脚。
  - `assets/css/main.css` 与 `assets/js/theme.js`：纯原生 CSS Custom Properties 与轻量无依赖脚本（主题切换、阅读进度、表格横向滚动包裹与代码复制）。
  - `_config.yml`：第二步实施时将 `DESIGN.md` 加入 `exclude` 列表，确保 Jekyll 不会将其编译为公开网页。

## Elevation & Depth

本系统采用**扁平纸面 + 1px 发丝线 + 色调层叠（Tonal Layering）**表达层级，不使用厚重投影：

- **常规内容**：直接落在 `surface` 画布上，文章列表条目之间仅以 `1px` `border` 细线和留白分隔，不加外框或阴影。
- **技术内容块（代码块、表格头部、引用提示）**：通过 `surface-container` 轻微色调差与 `1px` 发丝边框区隔，视觉干净不沉重。
- **粘性顶栏（Sticky Header）**：静止时与画布无缝融合；页面向下滚动后，通过极轻半透明背景磨砂（`backdrop-filter: blur(8px)`）与 `1px` 底边细线清晰分隔内容。

## Shapes

延续冷静、克制的编辑部几何感，拒绝大圆角胶囊与花哨异形：

- **基础圆角（`rounded.sm` `4px`）**：用于内联行内代码、主题切换按钮、代码复制按钮与文章插图。
- **容器圆角（`rounded.md` `6px`）**：用于多行代码块与表格滚动容器。
- **结构线与分割（`rounded.none` `0px`）**：顶栏底线、文章列表分隔线与引用块左侧强调竖线保持锐利直角。

## Motion & Micro-interaction

动效服务于状态确认，绝不为装饰而运动：

- **交互状态反馈（`motion.state-change` `160ms`）**：链接颜色、按钮悬停底色、代码复制成功提示采用明快的 `cubic-bezier(0.22, 1, 0.36, 1)`，CSS `transition` 严格显式声明具体属性（如 `color`、`background-color`、`border-color`、`opacity`），禁止使用 `transition: all`。
- **主题切换（`motion.theme-switch` `200ms`）**：手动点击深浅切换时平滑过渡背景与文本色；首屏加载脚本在渲染前同步写入 `data-theme`，确保零闪白。
- **内容滚动原生直达**：不做首屏入场遮罩、滚动劫持或循环悬浮动画；阅读进度条仅使用 `transform: scaleX(...)` 更新。
- **无障碍偏好**：全局遵循 `@media (prefers-reduced-motion: reduce)`，在用户开启减弱动态效果时移除过渡时长。

## Voice & Content Strategy

- **语调气质**：沉静、真诚、直接。不添加系统自夸文案、营销口号或浮夸修饰语。
- **中英文与大小写规范**：UI 标签采用自然中文或标准句首大写（Sentence case），例如「文章」「关于」「浅色」「暗黑」「复制」「已复制」「返回首页」，不使用全大写拉宽字距（ALL CAPS）微标签。
- **日期与数字**：文章列表与正文统一使用等宽数字（`tabular-nums`）展示日期（如 `2026-12-30` 或按 `_config.yml` 的 `2026年12月30日`）；中英文与数字间保留自然视觉间距。
- **空状态与错误页**：`404.html` 保持简明直白的一句说明与单一「回到首页」操作，不堆砌花哨插画或多重按钮。

## Components

- **顶部导航栏（`site-header`）**：桌面端与移动端均保持紧凑单行（`64px`）。左侧站点名（`wordmark`，`18px` SemiBold）在视觉权重上明显强于右侧导航项；右侧依次排布 `header_pages` 链接（`14px`）、RSS 订阅入口与深浅主题切换图标按钮。移动端窄屏（`390px`）自动收敛间距，确保单行不换行、不溢出。
- **首页文章索引（`archive-list`）**：按年份轻量分组（年份作为安静的灰阶排版锚点，不加装饰边框）。每篇文章为一行清晰排版：左侧/上方为等宽日期（`14px` 次级色），主体为文章标题（`17px` Medium，悬停切换强调色），下方在 `show_excerpts: true` 时呈现最多 2 行清洗后的纯文本摘要（`14px` 次级色）。
- **文章正文排印（`prose`）**：
  - **代码块（`code-block`）**：`surface-container` 底色 + `1px` 细边框 + `6px` 圆角 + `overflow-x: auto` 横向滚动，右上角安静放置低存在感「复制」按钮，完美适配超长 ASCII 调用链与 Shell 命令。
  - **宽表格（`table-wrap`）**：自动包裹横向滚动容器，保证移动端（`390px`）查看技术对比表时绝不撑破页面宽度。
  - **引用块（`blockquote`）**：左侧 `2px` 强调色竖线 + 适度内边距 + 柔和次级色或正文色，不套用巨大装饰引号。
  - **插图（`figure / img`）**：自适应版心宽度、`4px` 微圆角，自动将 Markdown 图片 `title` 呈现为克制的居中或左对齐 `14px` 图注。
- **主题切换控件（`theme-toggle`）**：单键极简图标按钮（太阳/月亮 18px 线性 SVG），带清晰 `aria-label` 与 `title`，切换顺序支持自动/浅色/暗黑，并持久化至 `localStorage`。
- **静默页脚（`site-footer`）**：`1px` 发丝顶线分隔，单行呈现版权归属、RSS 链接与「回到顶部」锚点。

## Do's and Don'ts

### Do's

- 保持 GitHub Pages 原生 Jekyll 构建与 `minima` 覆盖路径（`_layouts/`、`_includes/`、`assets/`），不引入构建工具链或第三方前端框架。
- 所有正文段落与列表统一使用 `17px` / `1.85` 行高，确保中文长文与技术拆解文章同样耐读。
- 在桌面端与 `390×844` 移动端实测包含长表格、长代码块与中文长标题的真实文章，确认零横向溢出、零文字遮挡。
- 确保首屏无需滚动即可直接看到导航与最新文章列表。

### Don'ts

- **禁止**在首页添加全屏或半屏营销 Hero Banner、大图背景封面或统计数字条。
- **禁止**使用无交互装饰性胶囊标签、分类徽章、标题上方 ALL CAPS Eyebrow 小标或装饰性 `01 / 02` 编号。
- **禁止**使用多层嵌套卡片边框或厚重投影包裹文章列表。
- **禁止**在页面中出现小于 `13px` 的文字，或使用 `transition: all`。
- **禁止**改动既有 `_posts/` 文章内容与 `/admin/` Sveltia CMS 后台配置。
