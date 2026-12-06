# 孔明职配前端全面重构设计规范（基于 pythc/agent-hub Light Solid Porcelain 架构）

- **日期**：2026-12-03
- **状态**：待审核与确认（Design Spec Draft）
- **参考基线**：[`pythc/agent-hub`](https://github.com/pythc/agent-hub)（`docs/ui/DESIGN.md`、`src/ui/theme.css`、`src/ui/auth-page.css`、`src/ui/interaction.css`、`web/chat/liquid-glass-theme.css`、`web/chat/navigation.css`、`web/chat/style.css`、`web/chat/lumina/lumina-kit.css`、`web/ui/transitions.tsx`、`web/chat/lumina/StarterActionsBar.tsx`、`web/chat/lumina/WorkspaceWorkbenchCard.tsx`）

---

## 1. 背景、定位与已锁定的核心决策

现有前端虽然经过了表面毛玻璃微调，但仍停留在传统 SaaS 多卡片堆叠结构：外层渐变背景叠加半透明卡片、每个子页面顶部都有硕大的 `.studio-header` 横幅卡、多栏内部再次嵌套多层发光圆角盒，整体显得臃肿、主次分散。

本次重构全面采用 `pythc/agent-hub` 的 **Light Solid Porcelain（瓷白实色工作台）** 设计语言与三区可折叠空间架构。以下三项用户决策已锁定，本规范严格遵循：

1. **全面重构范围（选项 A）**：废弃全部外框浮卡式旧页面外壳与 `.studio-header` 横幅，重建贴边 `100dvh` 零边距瓷白工作台外壳、折叠式图标主栏、可选二级列表栏、全局 `60px` 单行面包屑顶栏、右侧停靠/滑出检查抽屉（Inspector Drawer）、对分式 SVG 光束路由登录页，以及微动效原语（`SelectionIndicator`、`ah-fold`、`km-sheen-beam`、`StarterActionsBar`、`.composer` 底部输入胶囊）。
2. **主导航默认形态（64px 图标优先）**：严格采用 `agent-hub` 默认态——左侧主栏默认折叠为 **`64px` 图标优先窄栏**（点击折叠按钮或快捷键可平滑展开至 `208px` 显示完整文案与保存详情；移动端 `<=800px` 为滑出式抽屉配 `.nav-scrim` 遮罩）。
3. **单一瓷白浅色主题**：**不提供任何主题切换按钮或深色模式代码**。全域仅使用 100% 不透明瓷白浅色系统（`--lg-blur: none`、`#f3f5f8` 统一画布、`#ffffff` 实色工作区、`#f7f8fb` 导航侧栏、`#e2e6ef` 细线分隔）。

---

## 2. 非目标与工程边界（Non-Goals / Anti-Goals）

- **不改动后端业务逻辑与接口协议**：`/api/auth/*`、`/api/memory`、`/api/job-rag/*`、`/api/latex/compile`、`/api/admin/*` 及各业务 hook（`useResumeProcessing`、`useJobWorkspace`、`useMatchInsights`、`useCareerChat`、`useGrowthPlan`、`useWorkspacePersistence`）保持 API 契约与核心状态机不变。
- **不删除已确认保留的核心业务闭环**：
  - 简历工作台：普通表单/原文/完整度 + PDF/OCR 原文高亮核对 + Overleaf LaTeX 工程模式（文件树 / 源码编辑器 / `pdflatex` 编译与 ZIP 导出）；
  - 岗位推荐：真 RAG 岗位列表 + 意向岗位 JD 实验室 + 五维证据评分面板 + AI 优化改写建议；
  - 模拟面试：Web Speech 语音输入与 AI 语音输出播报开关 + 居中对话流 + 历史面试记录抽屉 + 多维评估报告与跨次对比；
  - 成长规划：动态日程规划 + 阶段标签 + 实证打卡与审核循环；
  - AI 助手：长期记忆管理 + 快速提问气泡 + 内联反馈修正表单 + 语音转文字输入；
  - 管理员控制台（`/console`）：运行概览、调用记录、用户管理、操作审计四视图。
- **反模式清单（严禁出现）**：
  - 严禁出现彩色渐变光斑背景（`.auth-orb`、径向模糊球）、半透明模糊毛玻璃背景（`backdrop-filter: blur(...)`）、多层盒子套盒子、每个页面各自为政的巨型 `.studio-header`、无功能意义的装饰徽章/3D 旋转卡（`CardSwapShowcase` 将从登录页移除）。
  - **严禁堆砌无用可视化展示**：不保留蜘蛛网雷达图 SVG（`CompactRadarSvg`、`AssessmentRadarSvg`）、环形得分仪表盘（`.assessment-score-ring`）、闲置状态下占据垂直空间的进度条大盒（`ResumePipelineStatus` / `JdPipelineStatus` 改为仅在运行或报错时单行轻提示）、数学权重乘法公式与子项微型进度条（`.factor-score-track`）、以及「动态追问 X 次 / 评估置信度 / 考察覆盖」等低效统计方格。所有核心界面直接聚焦 **AI 对简历的点对点分析** 与 **AI 对岗位的点对点适配建议**。

---

## 3. 设计系统 Token（Porcelain System）

新建并替换 `src/styles/porcelain-tokens.css`（取代旧 `lumina-tokens.css` 的半透明值），所有数值直接对齐 `pythc/agent-hub` `liquid-glass-theme.css` 与 `lumina-kit.css` 的 Porcelain Light 色板：

| 语义层级 | CSS 变量 | 色值 / 规则 | 用途 |
| :--- | :--- | :--- | :--- |
| 底层画布 | `--lg-canvas` | `#f3f5f8` | 全屏最底层瓷灰画布 |
| 主表面 | `--lg-glass` / `--lum-surface` | `#ffffff` | 编辑器、阅读区、主列表卡、弹窗底面 |
| 导航侧栏 | `--lg-glass-rail` | `#f7f8fb` | `64px/208px` 主导览栏、二级清单栏 |
| 次级区域 | `--lg-glass-subtle` | `#f7f9fc` | 遥测条、抽屉底色、空状态底板 |
| 内嵌凹槽 | `--lg-glass-inset` / `-hover` | `#eef1f6` / `#e5eaf2` | 分段控制器轨道、输入槽、快捷胶囊 |
| 代码区域 | `--lg-glass-code` | `#f4f6fa` | LaTeX 行号区、代码/引用块 |
| 细线边框 | `--lg-rim` / `--lg-rim-strong` | `#e2e6ef` / `#cfd6e3` | `1px solid` 区域切割线与卡片描边 |
| 高光顶边 | `--lg-specular` | `rgba(255, 255, 255, 0.96)` | 卡片顶部 1px 内高光 |
| 文本层级 | `--lg-ink` / `-secondary` / `-muted` | `#111827` / `#475569` / `#64748b` | 主标题、正文、辅助说明与时间戳 |
| 主品牌与信息蓝 | `--lg-accent` / `-soft` / `-border` | `#007aff` / `#e8f2ff` / `#b8d7ff` | 焦点选中、当前激活指示器、链接与按钮 |
| 语义状态色 | `--lg-emerald` / `--lg-amber` / `--lg-rose` | `#10b981` / `#d97706` / `#e11d48` | 通过/就绪、进行中/警示、错误/删除 |
| 用户气泡 | `--lg-user-bubble-bg` / `-rim` | `linear-gradient(180deg, #e8f3ff, #ddeeff)` / `#c4ddff` | 面试与 AI 助手右侧用户消息气泡 |
| 主操作按钮 | `--lg-cta-bg` / `--lg-cta-ink` | `linear-gradient(180deg, #272c36, #11141a)` / `#ffffff` | Obsidian 深曜石高对比主动作 CTA |
| 阴影体系 | `--lg-shadow-card` | `0 0 0 1px var(--lg-rim), inset 0 1px 0 var(--lg-specular), 0 2px 5px -1px rgba(15,23,42,.045), 0 10px 24px -8px rgba(15,23,42,.075)` | 主卡片与浮层 |
| 胶囊阴影 | `--lg-shadow-composer` | `0 0 0 1px var(--lg-rim), inset 0 1px 0 var(--lg-specular), 0 8px 24px -6px rgba(15,23,42,.08)` | 底部对话输入胶囊 `.composer-shell` |
| 焦点可访问性 | `:focus-visible` | `outline: none; box-shadow: inset 0 -2px 0 0 currentColor` | 复刻 `agent-hub/src/ui/interaction.css` 下划线焦点指示，按钮与选项卡无刺眼外框 |

排版与数字规约：
- 字体族：`-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif`；等宽代码字库：`"JetBrains Mono", "SFMono-Regular", Menlo, monospace`。
- 全局关键数据指标、分数、字数、时长与表格数字统一使用 `.tabular { font-variant-numeric: tabular-nums; }`。

---

## 4. 动效与交互原语系统

复刻 `agent-hub` `web/ui/transitions.tsx`、`lumina-kit.css` 与 `src/ui/interaction.css`，全部支持 `@media (prefers-reduced-motion: reduce)` 自动降级：

1. **滑动选区指示器（`SelectionIndicator`）**：
   - 使用 `ResizeObserver` 监听当前选中项（`aria-selected="true"` / `.is-active`）相对容器的矩形位置，通过 `transform: translate3d(x, y, 0)` + `width/height` 与弹簧缓动 `cubic-bezier(0.2, 1.07, 0.31, 1)`（`.34s`）驱动滑块移动。
   - 应用于：顶栏模式分段器（`画像与建议` / `LaTeX 工程`）、左侧视图分段器（`编辑字段` / `原文对照` / `画像与完整度`）、Inspector 抽屉标签页、成长规划阶段栏（`growth-stage-tabs`）与登录页模式切换栏。
2. **网格折叠手风琴（`FoldSection` / `.ah-fold`）**：
   - 使用原生 CSS `grid-template-rows: 0fr` 到 `1fr` 的零抖动过渡（`300ms var(--lum-spring)`），配合内层透明度淡入。
   - 应用于：五维评分证据逐项展开、岗位管理中的 `添加自定义 JD` 折叠面板、AI 助手回复下方「这条回答需要改进」内联反馈输入框、简历优化对比折叠详情。
3. **进行态微扫光与三点脉冲（`.km-sheen-host` / `.km-sheen-beam` & `.rv-thought-pulse`）**：
   - **仅在模型实际执行中激活**（简历上传/解析中、RAG 模型增强分析中、AI 面试生成追问、AI 助手流式思考中），静态浏览画面保持绝对平静。
4. **顶部胶囊与抽屉进入动画（`@starting-style`）**：
   - 所有弹窗（`InterviewExitDialog`、`IdentityDialog` 次级状态）与右侧滑出抽屉（`ah-workbench`、`session-panel`）使用原生 CSS `@starting-style` 实现从 `scale(0.97) translateY(6px)` 或侧向微移平滑落位。

---

## 5. 登录 / 注册 / 找回对分体验（`.auth-shell`）

彻底替换原有带彩色模糊圆球的 `.auth-page` 与 `CardSwapShowcase` 装饰卡片，按 `pythc/agent-hub/src/ui/auth-page.css` 1:1 构建 **50/50 极净对分认证页面**（桌面 `>=861px` 为左右双栏；紧凑屏 `<861px` 或竖屏自动转为居中单栏表单配精简品牌头）：

```
┌─────────────────────────────────────────┬─────────────────────────────────────────┐
│ 左栏: #fafafa + border-right: #e2e6ef   │ 右栏: #ffffff 居中 400px 表单区          │
│                                         │                                         │
│  [Logo] 孔明职配                         │   登录孔明职配 / 创建你的求职账号         │
│         Kongming Career Workspace       │   ───────────────────────────           │
│                                         │   [ 登录 ]   [ 注册 ]   [ 找回 ]          │
│     ╭──────────────────────────────╮    │   （SelectionIndicator 下划线式标签）    │
│     │  SVG 多智能体协同路由动画图   │    │                                         │
│     │                              │    │   用户名 [ 48px .auth-input       ]     │
│     │  [学生简历] ──光束──▶ [Kongming] │   密码   [ 48px .auth-input   👁 ]     │
│     │                        │     │    │                                         │
│     │    ├──▶ 结构化与LaTeX编译     │    │   [        登录 / 注册  CTA       ]     │
│     │    ├──▶ 真RAG岗位检索引擎     │    │                                         │
│     │    ├──▶ 实时语音模拟面试官    │    │   ────────── 或 ──────────              │
│     │    └──▶ 实证成长规划引擎     │    │   [    访客体验 (下划线悬停交互)    ]     │
│     ╰──────────────────────────────╯    │                                         │
│                                         │                                         │
│  「让每一次求职投递与面试复盘都有证据」 │                                         │
│  [⏸ 暂停动效]                            │                                         │
└─────────────────────────────────────────┴─────────────────────────────────────────┘
```

- **左栏（`.auth-showcase`, `#fafafa`）**：
  - 内嵌响应式 `.auth-coordination-stage` SVG 协同路由示意图（`480×360` viewBox）：中心为 `Kongming Hub` 实心瓷白核心节点，左侧输入节点为 `学生简历 / 目标 JD`，右侧以 4 条贝塞尔平滑路径分流至 4 个能力节点（`简历 LaTeX 工程`、`真实 RAG 岗位匹配`、`双向语音面试官`、`实证成长闭环`）。路径叠加轻量 `#007aff` `stroke-dashoffset` 流光光束动画，右上角附安静的动效暂停/播放切换按钮，尊重 `prefers-reduced-motion`。
- **右栏（`.auth-form-pane`, `#ffffff`, `.identity-dialog`）**：
  - 所有输入框均采用 `min-height: 48px`、`border-radius: 10px`、`1px solid #e2e6ef`、`focus: 1px solid #007aff`（直接沿用 `auth-page.css` 规格）；按钮下划线/黑底曜石 CTA，保持 `登录孔明职配`、`创建你的求职账号`、`请保存恢复信息`、`访客体验`、6 位恢复码卡片 `.identity-recovery-card strong` 与双密码确认框完好无损。

---

## 6. 工作台全局三区架构（`.chat-shell` + `AppShell`）

登录后进入 100dvh 零边距全屏瓷白工作台，完全遵循 `pythc/agent-hub/web/chat/navigation.css` 与 `style.css`：

```css
.chat-shell {
  height: 100dvh;
  width: 100%;
  overflow: hidden;
  display: grid;
  grid-template-columns: var(--function-width, 64px) var(--conversation-width, 0px) minmax(0, 1fr);
  transition: grid-template-columns 180ms cubic-bezier(0.2, 0.7, 0.3, 1);
  background: var(--lg-canvas);
}
```

### 6.1 左侧主功能栏（`.app-nav`，默认 64px 图标优先）
- **折叠态（默认 `--function-width: 64px`）**：
  - 底色 `#f7f8fb`，右边框 `1px solid #e2e6ef`。
  - 顶部区域：产品标识微图标（`32×32px`）+ 展开切换键（`PanelLeftOpen`，悬停显示「展开导航」）。
  - 主导航区（`.nav-list`）：5 个核心功能图标按钮垂直排列（`40×40px` 居中热区，圆角 `11px`）：
    1. `简历工作台`（`FilePenLine`）
    2. `岗位推荐`（`BriefcaseBusiness`）
    3. `模拟面试`（`Video`）
    4. `成长规划`（`Sprout`）
    5. `AI 助手`（`Bot`）
  - 激活态样式：纯白 `#ffffff` 底座 + `1px solid #e2e6ef` 描边 + 微弱抬升阴影 + `#007aff` / `#111827` 清晰图标；未激活按钮使用 `#64748b`，悬停切 `#eef1f6`。
  - 无障碍与测试兼容设计：**保留 `<span className="nav-item-label">{item.label}</span>` 在 DOM 中**并通过视觉折叠类将其宽高归零/裁切，同时设置 `aria-label` 与右侧 CSS 悬浮 Tooltip（`data-tooltip`），既还原 `64px` 极净图标态，又保证屏幕阅读器与既有 Playwright `getByRole("button", { name: ... })` / `.app-nav > div button` 选择器无需魔改即可命中。
  - 底部区域（`.nav-footer`）：管理员显示 `服务控制台` 图标键（`.nav-console`）；用户头像按钮（`.nav-identity`）；工作区保存状态指示器（`.workspace-save-state[data-status]`，64px 折叠态显示精致呼吸圆点与重试气泡，208px 展开态显示完整文案「工作区已保存 / 正在保存… / 重试保存」）。
- **展开态（`.functions-expanded`，`--function-width: 208px`）**：
  - 平滑过渡到 `208px`，显示完整文字标签、`Kongming` 品牌全称、账户角色标签与保存提示语。
- **移动端（`<= 800px`）**：
  - 主功能栏退居屏幕外固定抽屉（`z-index: 60`），由顶栏左侧 `.mobile-menu` 按钮唤出并显示 `.nav-scrim` 半透明遮罩。

### 6.2 全局 60px 顶栏（`.chat-header`）与移动端自适应折行
- 彻底取代原 5 个页面各自重复的 `.studio-header` 大卡。
- 固定在右侧主区域顶部（桌面 `>=801px` 保持 `height: 60px` 单行，背景 `#ffffff`，`border-bottom: 1px solid #e2e6ef`，`padding: 0 20px`）：
  - **左侧**：移动端菜单按钮（`.mobile-menu`）+ 可选「切换次级清单」按钮（在岗位推荐页 / LaTeX 文件树展开收起）+ 面包屑导航（`.chat-breadcrumb`：`孔明职配` `/` **`<h1>{当前页面名称}</h1>`** + 当前靶向岗位或状态小胶囊）。注：`<h1>` 设为简洁行内标题（`font-size: 15.5px; font-weight: 620; margin: 0`），保证清晰信息层级与零垂直空间浪费。
  - **右侧**：上下文专属操作槽（Contextual Header Actions Slot），将原本占用 `120px` 高度的各页面操作区压缩为一排整齐的 `32px` 瓷白按钮、`SegmentedControl` 与 Inspector Drawer 开关。
- **窄屏 / 移动端规则（`<=800px`）**：`.chat-header` 自动解除 `60px` 刚性高度限制（改为 `min-height: 56px; height: auto; flex-wrap: wrap; gap: 8px; padding: 10px 14px`），右侧多操作控件组整齐折行至第二行操作条或紧凑滚动行，确保 `390×844` 视口下零横向溢出（`scrollWidth <= clientWidth`）。

---

## 7. 五大业务工作区与控制台重构设计

### 7.1 简历工作台（`ResumeStudioPage`）— 两种专业模式 + 右侧停靠检查抽屉（`.ah-workbench`）

- **顶栏右侧控件**：`SegmentedControl`（`画像与建议` / `LaTeX 工程`）+ `上传简历` 按钮（`.resume-editor-upload-control`）+ `检查面板` Inspector Drawer 切换按钮。
- **普通模式（`画像与建议`）**：
  - 顶部紧贴顶栏的 **极简状态提示条**（`.resume-original-upload-bar`，平时仅一行文件名与就绪状态；仅当上传、AI 解析进行中或出错时展开内联状态步骤与 `.km-sheen-beam` 扫光提示，出错时展示 `modelMessage` 与「重试生成推荐」按钮，平时不长期占用闲置进度条盒子高度）。
  - **主阅读与编辑区（中间流动主栏 `#ffffff`）**：
    - 栏内工具条：`SegmentedControl`（`编辑字段` / `画像与完整度` / `原文对照`）。
    - **编辑字段（`.resume-structured-form`）**：去除厚重嵌套边框，以极简瓷白分段表单呈现（基本信息、教育背景、实习与项目、技能清单标签等），文本域聚焦时呈现干净 `#007aff` 线框，支持一键添加核心技能并带「撤销刚才添加的技能」内联条；**表单底部唯一保留单个主操作按钮 `<button>`「生成岗位推荐」**（`.resume-structured-form > button`）。
    - **画像与完整度（`.student-portrait-card` + `.completeness-reasons`）**：直接展示 AI 提炼的**人物画像结论**及**点对点简历完整性清单**（6 条可点击定位的栏目核验建议：教育经历 / 实习项目 / 竞赛校园 / 专业技能 / 证书语言 / 求职目标，明确告诉用户「缺什么、该怎么补」；彻底移除蜘蛛网雷达图与纯装饰总分大卡片）。
    - **原文对照**：纯正白底原文档/OCR文本高亮视图（复用 `OriginalComparisonView`），点击对应章节自动高亮对应原文（兼容 `.resume-original-image` 与 `.resume-pdf-preview`）。
  - **右侧停靠工作台检查抽屉（`.ah-workbench`，桌面宽屏默认停靠 `width: 420px` 且可随时收起；`<1180px` 为滑出式抽屉）**：
    - 顶部集成 `.ah-bench-header` + 两枚选项卡：**默认激活 `岗位靶向优化`**，次级选项卡为 `原件校对`。
    - **`岗位靶向优化` 视图**：聚焦点对点改写动作——Target Job 下拉（`.studio-job-select`）与适配结论一句话概览 -> 待补关键技能标签一键写入技能栏 -> AI 优化改写对比卡（`.ah-delivery-card` 直观对比优化后自我评价与行动项，一键 `复制优化稿`、`应用到个人简介` 与 `下载分析报告`）。
    - **`原件校对` 视图**：与左侧编辑字段并行对照——PDF 文档加载 `ResumePdfPreview`，图片原件渲染 `.resume-original-image` OCR 叠层，DOCX/TXT 渲染高亮原文对比。为避免重复原件容器，仅在主展示位置渲染单份原件预览节点。
- **LaTeX 工程模式（`LaTeX 工程`）**：
  - 直接点亮 `chat-shell` 第二栏（`--conversation-width: 224px`）作为 **工程文件树**（`.overleaf-tree-col`，顶部含「从当前简历结构重新生成源码」刷新按钮、`+ 新建` 与文件列表 `.overleaf-path-pill`）；工程顶部集成瓷白风格 `.ah-bench-header` 局部工具栏，**完整保留全部既有控件与准确文案**：`收起/展开文件树`、`入口` 选择器（`<select aria-label="工程文件">`）、编译状态胶囊、`导入 .tex`（`input[accept=".tex"]`）、`导入文件夹`、`编译 PDF`、**`下载工程`**（维持精确文案以便打包 ZIP 与测试匹配）、`Overleaf ↗` 与 `导出 PDF`。主区等分为纯净等宽 `.tex` 代码编辑器（`#f4f6fa` 行号槽）和右半区高清 PDF/降级结构化预览面板。

### 7.2 岗位推荐与匹配分析（`MatchingWorkspacePage`）— 常驻二级清单栏 + 单列深度阅读画布

- **空间结构**：利用 `chat-shell` 的第二栏能力，左侧形成 **`296px` 二级清单栏（`#f7f8fb`，`border-right: 1px solid #e2e6ef`）**，右侧为 **`#ffffff` 纯净单列报告阅读画布**（内容居左对齐或 `max-width: 840px` 舒适阅读宽度）：
  - **左侧二级清单栏（`.matching-left-col`）**：
    - 顶部为 `意向岗位 JD 解析`（`.jd-lab`）：**初始默认保持展开（`jdOpen = true`）** 并支持 `FoldSection` 收起；内含岗位名输入框、`.jd-textarea` 与 `分析该岗位` CTA（`.jd-actions`），平时不展示冗余进度条盒子（仅在模型解析中显示单行状态指示）。
    - 中下方为 **真实岗位检索列表（`.custom-job-list` + `.job-board`）**：以极细 `1px` 底线分割的紧凑列表条目（`.job-card`），左侧显示岗位标题、公司场景及来源标记（`职业知识库` / 自定义），右侧对齐显示精炼匹配度标签；选中项（`.job-card.active`）使用白色高亮底配 `#007aff` 左指示条。
  - **右侧主阅读画布（`.matching-right-col`）**：
    - 顶栏按钮：`添加/收起自定义 JD`、`下载分析报告`、`模型增强分析`（触发时激活面板 `.km-sheen-beam`）。
    - **岗位裁决头（`.selected-job`）**：公司/场景标签 + `<h2>{岗位标题}</h2>` + 概述 + 右上角精炼总评胶囊 `.studio-verdict-score.tabular` + 官方投递链接胶囊组（`.apply-links`）。
    - **核心职责与任职要求**：去边框双栏对称排版，使用干净 `1px` 分割线区隔。
    - **点对点岗位适配分析（重构 `ScoreEvidencePanel` `[data-testid='score-evidence-panel']` + 优化建议区）**：
      - **去除权重乘法公式（`80 分 × 25% = 20`）、子项微型进度条（`.factor-score-track`）及技术版本号抬头**，转为极简瓷白点对点适配分析清单：
      - 紧跟呈现 **`AI 适配结论与改写建议`**（已命中能力 vs 待补短板 + 点对点优势/差距 + AI 优化总结改写 `modelInsight` Markdown 正文与一键应用/复制），让用户直观看懂「哪里贴合、哪里欠缺、怎么改简历」；
      - 5 项维度适配要点（保留 `.dimension-evidence-card` 清晰条列，显示维度名、得分 `X 分`、AI 一句话诊断、引用的简历原文「证据」与待补要点，按需通过 `.ah-fold` 展开细节），排版清爽可读如技术诊断备忘录。

### 7.3 AI 模拟面试（`InterviewPage`）— 居中对话主线程 + 底部悬浮胶囊 + 右侧抽屉式历史与报告

- **空间结构（直接复刻 `agent-hub` 核心对话工作区）**：
  - **顶栏操作槽**：`综合面 / 技术面 / HR 面` 分段器 + 语音播报开/静音切换（`.interview-tool-btn`）+ **`面试记录` 抽屉开关** + Obsidian `开始面试 / 重新开始` 主按键。
  - **顶部精简遥测条与精炼点阵引擎（`.interview-meta-grid` & `InterviewDots`）**：将原 4 块大型灰框替换为贴顶单行细线统计条（目标岗位 · 胜任力方向 · 当前轮次 · 已用时间）；将 `InterviewDots.tsx` 重构为极紧凑的横置微状态条（缩小 Canvas 至紧凑状态指示，保留 `.interview-dots canvas`、语音/思考 5 态动态及 `cameraCardCount === 0`），把几乎全部高度留给对话流。
  - **中间居中对话流（`.interview-dialogue`，`max-width: 780px; margin: 0 auto`）**：
    - AI 面试官消息左对齐纯白阅读排版；学生回答采用 `--lg-user-bubble-bg`（`#e8f3ff -> #ddeeff`）气泡靠右对齐，语音转写回答带极简 `语音转写` 微章；AI 思考态使用 `.rv-thought-pulse.is-running`。
    - 面试结束后，渲染极简可读的 **`InterviewAssessmentReport`**（`.interview-assessment-report`、`[data-testid='assessment-session-summary']`、`[data-testid='assessment-growth-comparison']`、`基于短板生成成长计划` / `下载报告`）：**全面移除 `AssessmentRadarSvg` 蜘蛛网雷达图、圆环得分图（`.assessment-score-ring` 改为简洁内联分值排版）与 `.assessment-metric-grid` 多格统计卡**，仅保留清晰的点对点文字诊断（综合结论、优点、核心短板、示范优化回答）、`.ah-fold` 展开的逐项能力评价（含最强回答证据与下一步改进点）以及跨次成长对比，并支持切换收纳进右侧抽屉。
  - **底部悬浮输入胶囊（`.interview-composer`，复刻 `.composer` / `.composer-shell`，`max-width: 780px`）**：
    - 圆角 `22px`、1px 边框与柔和悬空投影；多行文本框 `aria-label="模拟面试回答"`；底部工具行左侧放置 `语音回答 / 停止录音`（Web Speech STT）、`清空重答`、`跳过`（均限紧凑 `.interview-tool-btn`），右侧放置 `结束面试`（触发原生 `@starting-style` Porcelain Modal `[data-testid='interview-exit-dialog']`）与圆形发送主按钮。
  - **右侧滑出式面试记录抽屉（`InterviewHistory` `.session-panel`）**：将原有模态弹窗升级为贴右滑出抽屉，默认收起不遮挡面试窗口；点击顶栏「面试记录」平滑滑出，按时间倒序展示历次模拟结论与每轮问答复盘。

### 7.4 成长规划与实证打卡（`GrowthPlanPage`）— 统一指标横条 + 清爽清单流

- **顶栏操作槽**：`目标日期` 选择器（`.growth-target-controls input[type="date"]`）+ `重新生成计划` + `重新计算实证分` CTA。
- **KPI 概览条（`.growth-summary-grid`）**：采用无内外多余留白的 **1px 分割线统一四格横条**（当前/目标分、基线实证分、预计可达分 `.projected`、进度完成率 `N%`），精确保持 `.growth-summary-grid article` 顺序与子元素结构（`strong` / `small`）。
- **阶段切换条（`.growth-stage-tabs`）**：植入 `SelectionIndicator` 瓷白滑动选择器，展示动态计算周数（`DYNAMIC XX DAY PLAN · X WEEKS`）与分阶段解锁状态。
- **周任务双列清单（`.growth-task-card`）**：去重阴影与外框，改为 `#ffffff` 底、`1px solid #e2e6ef` 边界、`16px` 圆角的高可读卡片网格。每张卡片顶部展示任务标题与状态角标，底部通过整齐 `.growth-evidence-form` 提交心得、证明链接并即时渲染 `.growth-evidence-review.needs-revision` 或 `.growth-completed-evidence` 审核反馈。无计划空状态使用居中 `.growth-empty-card` 引导前往模拟面试。

### 7.5 AI 助手（`AIAssistantPage` + `AssistantChatPanel`）— 1:1 复刻 `agent-hub` 对话工作台

- **顶栏右槽**：`长期记忆状态` 指示胶囊（`.assistant-memory-state.ready`）+ `清除长期记忆` 警示文字钮。
- **主体画布（`.assistant-chat-panel`，保留饱满圆角 `border-radius: 18px` 内嵌在 `#f3f5f8` 边距 `12px` 的 `#ffffff` 工作区内，满足视觉呼吸感与桌面/移动端零横向溢出）**：
  - **零消息空态（`StarterActionsBar` `.ah-empty-wrap`）**：居中纯净问候标题 + `.ah-starter-row`（`.assistant-quick-row`）4 枚瓷白快捷问题胶囊（`帮我分析简历`、`推荐适合我的岗位`、`生成面试问题`、`优化求职目标`），绝不渲染粒子星系画布（`particle-galaxy-core`）。
  - **有对话流（`.transcript-inner`，`max-width: 780px`）**：左侧 AI 助手 Markdown 渲染内容 + 下方极轻 `.assistant-feedback-row`（赞 / `.negative` 需要改进按钮）；点击「这条回答需要改进」后通过 `.ah-fold` 平滑展开极简纠偏输入条与 `保存反馈`。用户消息使用 `#e8f3ff` 右对齐气泡。
  - **底部悬浮 `.composer` 输入胶囊（`max-width: 780px`）**：多行输入 `textarea[aria-label='AI 助手输入']` + 右下角严格保留 **2 枚纯图标按钮**（`.assistant-round-button`，分别对应语音 Mic 与发送 ArrowUp，按钮内部无任何文本节点，且无 AI 助手朗读按钮）。

### 7.6 管理员控制台（`AdminConsolePage` `/console`）

- 同样切换至 Light Solid Porcelain `#f3f5f8` / `#ffffff` 64px 左侧导航 + `60px` 顶栏架构。
- 左侧导航包含 `运行概览`、`调用记录`、`用户管理`、`操作审计` 4 项及底部的 `打开产品工作区`、`退出控制台`。
- 保持 `.console-stat-grid`、Recharts `#007aff` 面积趋势图、精细分页器与用户停用/赋权表格的清透 `#ffffff` `1px solid #e2e6ef` 线框排布。

---

## 8. 测试选择器兼容映射与验证方案

为确保重构后核心功能零回退，梳理现有端到端脚本（`scripts/verify-*.cjs`）中的选择器契约：

1. **完全兼容无需改动测试的脚本**：
   - `scripts/verify-resume-editor.cjs`（保留 `.app-nav > div button`、`.resume-structured-form textarea`、`.resume-structured-form > button`（唯一「生成岗位推荐」按钮）、`.resume-editor-upload-control input`、`.resume-original-upload-bar small`、`.overleaf-path-pill`、Overleaf「下载工程」精确文案及各 Tab 名称）
   - `scripts/verify-workspace.cjs`（保留 `.workspace-save-state[data-status]`、`.nav-identity`、`.job-card.active`、`.matching-page` 及 `.jd-lab` 默认展开）
2. **明确需要同步迁移/清理断言的脚本（`scripts/verify-ui.cjs`、`scripts/verify-console-ui.cjs`）**：
   - **`scripts/verify-ui.cjs` 三处显式同步**：
     1. 原 `L278`：`const authCardSwap = await page.locator(".auth-card-stage .card-swap-showcase").count();` -> **改为校验 `.auth-coordination-stage svg`**（对应 SVG 多智能体协同路由动画替代装饰性 3D 卡片组）。
     2. 原 `L458-463` / `L716-723`：**移除对已废弃的 `.assessment-radar` 雷达图、`.assessment-dimension-card` 固定计数、以及 `.assessment-metric-grid`（`考察覆盖 / 评估置信度 / 1 次 / 一致性`）冗余统计盒的断言**，`shortInterviewScore` 改读 `.assessment-verdict-score`（内联总分文本），仅保留实质性业务回归校验（总分合理解释范围、评估报告生成 `.interview-assessment-report`、跨次成长对比、历史记忆落库、`阶段性诊断报告.md` 下载与短板转成长计划）。
     3. 原 `L550` 切到 `390×844` 移动端检验溢出并截图后，**在后续点击桌面端主栏导航按键（`L582` 成长规划、`L585` AI 助手、`L610` 成长规划）前先恢复 `1440×1000` 视口（或先点击 `.mobile-menu` 展开抽屉并同步校验移动抽屉交互）**，以符合 `agent-hub` 在 `<=800px` 下主侧栏自动收进隐藏抽屉的设计架构。
   - **`scripts/verify-console-ui.cjs` 一处显式迁移**：
     - 原 `L79` 切到 `390×844` 验证零溢出并截屏 `console-mobile.png` 后，在 `L81-87` 点击控制台左侧栏操作（「打开产品工作区」「退出控制台」）前**先点击 `.mobile-menu` 唤出移动导航抽屉（或恢复桌面视口再测抽屉切换）**。
   - 其他所有断言（包括 `.interview-dots canvas`、`.interview-dialogue`、`assistantGalaxy === 0`、`composerIconButtons === 2`、`.growth-summary-grid article` 索引、`.dimension-evidence-card` 包含 `证据`/`分`、`.chat-header h1` 包含 `简历工作台`、`.assistant-chat-panel` 非 `0px` 圆角及各流程状态）均在重构架构内原生保留对应结构或属性。
3. **重构后必跑验证清单**：
   - `npm run build`（TypeScript 全量校验 + Vite 打包）
   - `npm run verify:server`、`npm run verify:resume-editor`、`npm run verify:workspace`、`npm run verify:console`、`npm run verify:ui:standalone`
   - 使用只读审查子代理检视真实截图（桌面端 `1440×1000` 与移动端 `390×844`，覆盖登录页、折叠/展开主栏、简历常规+PDF抽屉+LaTeX IDE、岗位匹配、模拟面试+历史抽屉、成长规划、AI 助手与管理员控制台）。

---

## 9. 文件变更清单规划

- **新增**：
  - `src/styles/porcelain-tokens.css`（取代 `lumina-tokens.css` 的全部 Light Solid Porcelain 变量）
  - `src/styles/workbench-shell.css`（`.chat-shell`、`64px`/`208px` 导航栏、`.chat-header`、`.ah-workbench`、`SelectionIndicator`、`.ah-fold`、`.composer`、`.auth-shell`、`.console-workspace` 核心样式）
  - `src/styles/workspace-pages.css`（五大业务工作区排版样式）
  - `src/components/lumina/PorcelainPrimitives.tsx`（含 `SelectionIndicator`、`FoldSection`、`SegmentedControl`、`StarterActionsBar`、`WorkbenchDrawer`、`PorcelainDialog`、`StatusPill` 等）
  - `src/components/identity/AuthCoordinationGraphic.tsx`（左栏 `#fafafa` 多智能体 SVG 光束协同路由图与动效开关）
  - `src/components/layout/WorkbenchShell.tsx`（64px 默认图标栏 + 展开栏 + 移动端抽屉 + 单行 60px `.chat-header` 插槽容器）
- **修改**：
  - `src/main.tsx`（切换全局样式导入）
  - `src/AccountWorkspace.tsx`（接入 `WorkbenchShell`，传递 `modelMessage` 到 `ResumeStudioPage` 及各页面顶栏右侧 Contextual Actions 注入）
  - `src/components/layout/AppNav.tsx`（重做为默认 64px 折叠态可展开导航栏）
  - `src/components/identity/AuthLayout.tsx` & `src/components/identity/IdentityDialog.tsx`（切换 `.auth-shell` 50/50 极净对分形态与 `48px` `.auth-input`）
  - `src/components/lumina/GlassPrimitives.tsx` & `src/components/lumina/ToastProvider.tsx`（底层转向 Porcelain 实色样式与新原语导出，保持现有外部调用兼容）
  - `src/pages/ResumeStudioPage.tsx` & `src/components/ResumeProfileAnalysis.tsx` & `src/components/status/PipelineStatus.tsx` & `src/components/resume/OverleafWorkbench.tsx`（顶栏注入、单按钮形式约束、移除雷达图与闲置进度大盒转为线性诊断清单与单行加载提示、右侧 `.ah-workbench` Inspector 抽屉多格式校对视图、Overleaf 贴边三栏 IDE）
  - `src/pages/MatchingWorkspacePage.tsx` & `src/components/matching/ScoreEvidencePanel.tsx`（左侧二级清单栏 + `.jd-lab` 默认展开手风琴 + 右侧点对点适配分析与建议画布、去除权重公式与微型进度条）
  - `src/pages/InterviewPage.tsx` & `src/components/interview/InterviewDots.tsx` & `src/components/interview/InterviewHistory.tsx` & `src/components/interview/InterviewExitDialog.tsx` & `src/components/interview/InterviewAssessmentReport.tsx`（紧凑 `InterviewDots` 横条、移除评估雷达图/圆环/追问计数网格重做为点对点文字诊断报告、底部 `.composer` 胶囊、滑出式 `.session-panel` 面试记录抽屉）
  - `src/pages/GrowthPlanPage.tsx`（无冗框指标横条、滑动阶段条、清爽 checklist 任务流）
  - `src/pages/AIAssistantPage.tsx` & `src/components/AssistantChatPanel.tsx`（`StarterActionsBar` + 居中线程 + 底部 `.composer` 胶囊）
  - `src/pages/AdminConsolePage.tsx`（对接 `64px/208px` 导航 + `60px` 顶栏与瓷白数据表格）
  - `scripts/verify-ui.cjs` & `scripts/verify-console-ui.cjs`（同步 `CardSwapShowcase` -> `.auth-coordination-stage svg`、清理已废除的雷达图与追问计数断言，以及移动端 `390×844` 抽出 `.mobile-menu` 导航动作）
- **删除**：
  - `src/components/home/CardSwapShowcase.tsx`（被 SVG 路由协同图取代）
  - `src/styles/lumina-tokens.css`、`src/styles/lumina-primitives.css`、`src/styles/kongming-app.css`（待全部页面迁移与全量验证通过后统一清理）

---

## 10. 留待实现计划阶段决定的具体细节（Left to the Builder）

1. `SelectionIndicator` 对嵌套按钮宽度变动与字体延迟加载时的具体 `ResizeObserver` 节流/首次渲染 `useLayoutEffect` 对齐参数。
2. 桌面窄屏断点（`1150px` / `800px`）下，`.ah-workbench` 检查抽屉与岗位推荐二级栏自动转为滑出抽屉的具体百分比宽度与过渡时序。
3. 简历工作台中 Overleaf 文件树宽度的默认尺寸微调（`220px–240px`）及拖拽分隔条交互是否附带最小/最大钳制。
4. `GlassPrimitives.tsx` 导出符号的过渡兼容层保留范围（保证无未迁移组件报错后再统一瘦身）。
