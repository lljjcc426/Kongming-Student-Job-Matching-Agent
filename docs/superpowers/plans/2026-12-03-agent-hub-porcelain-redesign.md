# Kongming Light Solid Porcelain (agent-hub) 前端重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按照 `pythc/agent-hub` 的 Light Solid Porcelain 实色工作台架构与设计语言，重构孔明职配的全部前端外壳、对分登录页及五大核心工作区与控制台，聚焦 AI 点对点简历分析与岗位适配建议，去除多余雷达图与仪表盘视觉噪音。

**Architecture:** 废除浮动半透明玻璃卡及重复的 `.studio-header` 横幅，引入全域不透明瓷白 Token（`#f3f5f8` 画布、`#ffffff` 主表面、`#f7f8fb` 导航侧栏、`#e2e6ef` 细线分割）与 `100dvh` 三区网格外壳（默认 `64px` 图标优先左侧导航栏 + 可选二级清单栏 + `60px` 全局面包屑顶栏 + 右侧 `.ah-workbench` / `.session-panel` 停靠/滑出抽屉）。全部重构复用既有的业务 hooks 与后端 `/api/*` 接口，仅替换表现层组件、样式系统与极少数已废除装饰元素对应的前端 Playwright 断言。

**Tech Stack:** React 19, TypeScript 5.9, Vite 7, Lucide Icons, `pdfjs-dist`, JSZip, Playwright (E2E & Visual Verification), Native CSS (`grid-template-rows: 0fr -> 1fr`, `@starting-style`, `ResizeObserver`).

**Spec:** [docs/superpowers/specs/2026-12-03-agent-hub-porcelain-redesign-design.md](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/docs/superpowers/specs/2026-12-03-agent-hub-porcelain-redesign-design.md)

## Global Constraints

- **单一瓷白浅色主题**：严格设置 `--lg-blur: none`、`color-scheme: light`，不引入主题开关或深色模式代码。
- **主导航默认折叠态**：桌面端左侧功能栏默认 `--function-width: 64px`（图标优先），点击展开切换为 `208px`；`<= 800px` 移动端收进屏幕外固定抽屉，由顶栏 `.mobile-menu` 开关与 `.nav-scrim` 遮罩控制。
- **点对点分析优先**：禁用雷达图 SVG、环形得分仪表盘（`.assessment-score-ring`）、闲置进度条大盒与权重乘法条；只呈现清晰文本结论、原文证据与可执行修改建议。
- **不破坏后端协议与核心表单交互**：所有 `/api/*`、hooks、Web Speech API（STT/TTS）、Overleaf LaTeX 编译打包、以及单按钮 `.resume-structured-form > button` 等关键表单契约必须维持完好。
- **Git 提交规约**：所有提交作者与提交者严格使用 `lljjcc426 <3115250840@qq.com>`，且只在本地构筑、自测及截图巡检全部通过后推送 `origin/main`。

## Review Focus

1. **移动端视口切换与抽屉状态冲突**：`<= 800px` 时 `.app-nav` 退居隐藏抽屉且 `.chat-header` 允许折行，若抽屉开启状态未随路由切换或视口回到桌面时复位（或未加 `.nav-scrim` 点击关闭），会在 `390×844` 下造成 `scrollWidth > clientWidth` 或遮挡操作 -> 由 **Task 3** 单测断言移动端布局与抽屉开关并纳入 **Task 8** Playwright 实测。
2. **`SelectionIndicator` 初始渲染闪烁与字体回流偏移**：`ResizeObserver` 与首帧 `useLayoutEffect` 若未在容器滚动或 tabs 标签切换后重新测量相对 `offsetLeft/offsetWidth`，滑动滑块会漂移 -> 由 **Task 1** 实现双监听并在 **Task 4 / Task 7** 验证模式切换后滑块零错位。
3. **简历「原件校对」与左侧「原文对照」双份挂载选择器污染**：若左侧 `原文对照` 与右侧抽屉 `原件校对` 同时挂载 `.resume-original-image` 或 `.resume-pdf-preview`，不仅浪费 PDF Canvas 内存还会破坏单一原件元素校验 -> 由 **Task 4** 在切换状态中强制互斥渲染并由 `verify:resume-editor` & `verify:workspace` 回归验证。
4. **`64px` 折叠导航隐藏文本与 Playwright/无障碍命中**：视觉隐藏文字不能用 `display: none`（会导致屏幕阅读器和 `.filter({ hasText })` 找不到按钮） -> 由 **Task 3** 保持 `.nav-item-label` DOM 在场且使用零宽高裁切 + `aria-label` + CSS 悬浮 Tooltip，并在 `verify:resume-editor` / `verify:workspace` 实测。
5. **模拟面试 `InterviewAssessmentReport` 与 `.interview-dots canvas` 状态同步**：删除 `.assessment-score-ring` 后 `verify-ui.cjs` 需读取内联总分 `.assessment-verdict-score`，而紧凑版 `InterviewDots` 仍须保留 `<canvas>` 存在性及 5 态动效 -> 由 **Task 6** 与 **Task 8** 锁死对应选择器与布局高度验证。

---

### Task 1: Porcelain Design System Tokens, Shell Styles & Interaction Primitives

**Files:**
- Create: `src/styles/porcelain-tokens.css`
- Create: `src/styles/workbench-shell.css`
- Create: `src/styles/workspace-pages.css`
- Create: `src/components/lumina/PorcelainPrimitives.tsx`
- Modify: `src/components/lumina/GlassPrimitives.tsx`
- Modify: `src/components/lumina/ToastProvider.tsx`

**Interfaces:**
- Produces (`src/components/lumina/PorcelainPrimitives.tsx`):
  - `SelectionIndicator({ containerRef, selectionKey, variant }: { containerRef: RefObject<HTMLElement | null>; selectionKey: string; variant?: "pill" | "underline" })`
  - `FoldSection({ open, className, children }: { open: boolean; className?: string; children: ReactNode })`
  - `StarterActionsBar({ greeting, subtitle, actions, onSelect }: { greeting: string; subtitle?: string; actions: readonly string[]; onSelect: (prompt: string) => void })`
  - `WorkbenchDrawer({ open, title, ariaLabel, onClose, headerExtra, children }: ...)`
  - `PorcelainSegmentedControl<T extends string>(...)`
  - `PorcelainModal({ open, title, ariaLabel, onClose, children }: ...)`
  - Re-exported legacy-compatible adapters in `src/components/lumina/GlassPrimitives.tsx`: `GlassCard`, `GlassButton`, `GlassIconButton`, `GlassInput`, `GlassTextarea`, `SegmentedControl`, `StatusBadge`, `FileDropzone`, `GlassModal` (all styled with opaque Porcelain CSS tokens and `SelectionIndicator` / `@starting-style` transitions, keeping `.ui-btn`, `.ui-badge`, `.ui-seg-track` classes intact).

- [ ] **Step 1: Author `src/styles/porcelain-tokens.css` with exact Light Solid Porcelain tokens**
  Define `--lg-canvas: #f3f5f8`, `--lg-glass: #ffffff`, `--lg-glass-rail: #f7f8fb`, `--lg-glass-subtle: #f7f9fc`, `--lg-glass-inset: #eef1f6`, `--lg-glass-inset-hover: #e5eaf2`, `--lg-glass-code: #f4f6fa`, `--lg-rim: #e2e6ef`, `--lg-rim-strong: #cfd6e3`, `--lg-ink: #111827`, `--lg-ink-secondary: #475569`, `--lg-ink-muted: #64748b`, `--lg-accent: #007aff`, `--lg-accent-soft: #e8f2ff`, `--lg-accent-border: #b8d7ff`, `--lg-user-bubble-bg: linear-gradient(180deg, #e8f3ff 0%, #ddeeff 100%)`, `--lg-user-bubble-rim: #c4ddff`, `--lg-cta-bg: linear-gradient(180deg, #272c36 0%, #11141a 100%)`, `--lg-shadow-card`, `--lg-shadow-composer`, `--lg-shadow-pill`, `--lg-blur: none`, `:focus-visible { outline: none; box-shadow: inset 0 -2px 0 0 currentColor; }` for buttons/tabs, `.tabular`, and legacy token alias variables (`--bg-canvas: var(--lg-canvas)`, `--ink-primary: var(--lg-ink)`, etc.) so unmigrated modules compile cleanly mid-transition.

- [ ] **Step 2: Implement `src/components/lumina/PorcelainPrimitives.tsx`**
  Build `SelectionIndicator` (measuring active `[aria-selected="true"]` / `[data-active="true"]` button inside `containerRef` via `useLayoutEffect` + `ResizeObserver` + `window.resize`, updating `transform: translate3d(...)` and `width/height` with `0.34s cubic-bezier(0.2, 1.07, 0.31, 1)`), `FoldSection` rendering `.ah-fold[data-open="true"|"false"] > .ah-fold-inner`, `StarterActionsBar` rendering `.ah-empty-wrap` / `.ah-starter-row.assistant-quick-row`, `WorkbenchDrawer` rendering `.ah-workbench` with header/close control & mobile overlay support, and `PorcelainModal` portal with `Escape` + backdrop dismissal.

- [ ] **Step 3: Author `src/styles/workbench-shell.css` & `src/styles/workspace-pages.css` + upgrade `GlassPrimitives.tsx` and `ToastProvider.tsx`**
  Write complete CSS for `.chat-shell` (`grid-template-columns: var(--function-width, 64px) var(--conversation-width, 0px) minmax(0, 1fr)`), `.app-nav` collapsed (`64px`) & `.functions-expanded` (`208px`), `.chat-header` (`60px` single-line desktop + `<=800px` wrapping + `.mobile-menu` / `.nav-scrim`), `.ah-workbench`, `.session-panel`, `.ah-fold`, `.ah-selection-indicator`, `.km-sheen-beam`, `.rv-thought-pulse`, `.composer` / `.composer-shell`, `.auth-shell`, `.console-workspace`, and page-level layouts for all 5 workspaces inside `workspace-pages.css`. Update `GlassPrimitives.tsx` (`SegmentedControl` embeds `SelectionIndicator`; `GlassModal` / `.ui-btn` adopt Porcelain styles) and `ToastProvider.tsx` (`border-radius: 14px`, opaque `#ffffff`, hairline `#e2e6ef`, `@starting-style` slide-in).

- [ ] **Step 4: Run baseline build check**
  Run: `npm run build`
  Expected: PASS with zero TypeScript errors and clean Vite bundle output.

- [ ] **Step 5: Commit foundation primitives and porcelain stylesheets**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/styles/porcelain-tokens.css src/styles/workbench-shell.css src/styles/workspace-pages.css src/components/lumina/PorcelainPrimitives.tsx src/components/lumina/GlassPrimitives.tsx src/components/lumina/ToastProvider.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(ui): add porcelain tokens, shell stylesheets, and agent-hub primitives"
```

---

### Task 2: 50/50 Split Authentication Page & SVG Coordination Graphic

**Files:**
- Create: `src/components/identity/AuthCoordinationGraphic.tsx`
- Modify: `src/components/identity/AuthLayout.tsx`
- Modify: `src/components/identity/IdentityDialog.tsx`
- Delete: `src/components/home/CardSwapShowcase.tsx`

**Interfaces:**
- Consumes (`src/styles/workbench-shell.css`, `src/components/lumina/GlassPrimitives.tsx`): `.auth-shell`, `.auth-showcase`, `.auth-coordination-stage`, `.auth-input`, `SegmentedControl`.
- Produces (`src/components/identity/AuthCoordinationGraphic.tsx`):
  - `export default function AuthCoordinationGraphic()` rendering `.auth-coordination-stage` containing interactive `<svg>` beam paths (`用户简历 / JD` -> `Kongming Hub` -> `LaTeX 工程编排`, `RAG 岗位匹配`, `语音模拟面试`, `实证成长计划`) + pause/resume motion toggle (`paused` state + `prefers-reduced-motion` support).

- [ ] **Step 1: Build `src/components/identity/AuthCoordinationGraphic.tsx`**
  Implement crisp vector routing SVG (`viewBox="0 0 460 320"`, porcelain nodes `#ffffff` with `1px #e2e6ef` stroke, `#007aff` `stroke-dasharray` beam flow paths with gentle `stroke-dashoffset` keyframe animation, top-right quiet toggle button `aria-label="暂停或恢复路由动画"`).

- [ ] **Step 2: Refactor `src/components/identity/AuthLayout.tsx` and remove `CardSwapShowcase.tsx`**
  Replace `.auth-orb` radial gradient blobs and `<CardSwapShowcase />` with `.auth-page.auth-shell` two-column grid (`#fafafa` left showcase with crisp `.auth-brand` + `AuthCoordinationGraphic` + headline; `#ffffff` right centered form column `width: min(100%, 400px)`), switching cleanly to compact portrait/mobile single-column at `(orientation: portrait), (max-width: 860px)` with zero horizontal scroll overflow. Delete `src/components/home/CardSwapShowcase.tsx`.

- [ ] **Step 3: Upgrade `src/components/identity/IdentityDialog.tsx` styling for `.auth-shell` & modal account view**
  Keep all existing form fields, IDs, handlers, accessible labels (`登录孔明职配`, `创建你的求职账号`, `请保存恢复信息`, `访客体验`, `autocomplete="username"`, `.identity-recovery-card strong`), and confirmation logic untouched; upgrade `.identity-input` height to `min-height: 48px` `.auth-input` styling, underline link buttons (`忘记密码` / `访客体验`), and porcelain `IdentityDialog` surface when opened inside an authenticated session.

- [ ] **Step 4: Switch `src/main.tsx` stylesheet import order temporarily to load new tokens + verify build & server**
  Ensure build succeeds with `AuthLayout` + `IdentityDialog` and no dangling imports to `CardSwapShowcase`.
  Run: `npm run build`
  Expected: PASS with zero broken imports.

- [ ] **Step 5: Commit 50/50 split auth redesign**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/components/identity/AuthCoordinationGraphic.tsx src/components/identity/AuthLayout.tsx src/components/identity/IdentityDialog.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" rm src/components/home/CardSwapShowcase.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(auth): rebuild split auth-shell with SVG coordination routing diagram"
```

---

### Task 3: Edge-to-Edge 64px Porcelain WorkbenchShell, AppNav, AccountWorkspace & AdminConsole

**Files:**
- Create: `src/components/layout/WorkbenchShell.tsx`
- Modify: `src/components/layout/AppNav.tsx`
- Modify: `src/AccountWorkspace.tsx`
- Modify: `src/pages/AdminConsolePage.tsx`
- Modify: `src/main.tsx`

**Interfaces:**
- Consumes (`src/components/lumina/PorcelainPrimitives.tsx`): icon rail primitives, `.chat-shell`, `.chat-header`, `.nav-scrim`.
- Produces (`src/components/layout/WorkbenchShell.tsx`):
  - `export type WorkbenchHeaderProps = { title: string; subtitle?: string; secondaryToggleLabel?: string; secondaryOpen?: boolean; onToggleSecondary?: () => void; actions?: ReactNode }`
  - `export default function WorkbenchShell({ nav, secondarySidebar, secondaryWidthPx, header, children }: { nav: ReactNode; secondarySidebar?: ReactNode; secondaryWidthPx?: number; header: WorkbenchHeaderProps; children: ReactNode })`
- Produces (`src/components/layout/AppNav.tsx`):
  - Props extended cleanly with optional `expanded: boolean`, `onToggleExpand: () => void`, `onNavigateDone?: () => void` (closes mobile nav drawer cleanly after selecting any tab or identity/console action).

- [ ] **Step 1: Implement `src/components/layout/WorkbenchShell.tsx`**
  Build outer `.chat-shell` CSS grid managing desktop `--function-width` (`64px` collapsed by default, `208px` when `expanded` state toggled + `.functions-expanded` class), dynamic `--conversation-width` (`secondaryWidthPx ?? 0px`), mobile drawer state (`mobileNavOpen` toggled via `.mobile-menu`, reset automatically when crossing `>800px` media query or invoking `onNavigateDone`, closed on `Escape` and `.nav-scrim` click), and fixed `60px` desktop / adaptive wrapping mobile `.chat-header` rendering breadcrumb `孔明职配 / <h1>{header.title}</h1>` + contextual `header.actions`.

- [ ] **Step 2: Refactor `src/components/layout/AppNav.tsx` for 64px Icon-First Default**
  Render compact brand tile + rail expand/collapse toggle (`PanelLeftOpen` / `PanelLeftClose`), the 5 core `.nav-list button` items (`简历工作台`, `岗位推荐`, `模拟面试`, `成长规划`, `AI 助手` — keeping `<span className="nav-item-label">{item.label}</span>` in DOM visually clipped to zero size in collapsed mode while surfacing accessible `aria-label` + CSS hover `data-tooltip`), `.nav-console` (admin only), `.nav-identity`, and `.workspace-save-state[data-status]` (showing crisp colored status indicator dot + expandable retry popover/button on error in 64px mode, full status text in 208px mode).

- [ ] **Step 3: Wire `AccountWorkspace.tsx`, `AdminConsolePage.tsx`, and update `src/main.tsx` stylesheet imports**
  - Update `src/main.tsx` to import `porcelain-tokens.css`, `workbench-shell.css`, `workspace-pages.css` alongside temporary compatibility layer until Task 8 deletes the legacy CSS files.
  - Refactor `AccountWorkspace.tsx` to wrap pages inside `WorkbenchShell`, expose a `headerActions` / `onConfigureHeader` callback (or memoized header config state/portal target slot inside `WorkbenchShell`) so the active page renders its segmented mode switcher, primary CTAs, and drawer toggles cleanly inside the single `60px` `.chat-header`, and pass `modelMessage` into `ResumeStudioPage`.
  - Refactor `AdminConsolePage.tsx` to wrap `/console` inside `WorkbenchShell` (reusing the same `64px`/`208px` `#f7f8fb` icon rail + `60px` `.chat-header`, `#ffffff` tables, `#007aff` Recharts `AreaChart`, and `.console-stat-grid`).

- [ ] **Step 4: Update `scripts/verify-console-ui.cjs` mobile drawer step and test Console UI**
  - Update `scripts/verify-console-ui.cjs` L79-88 so after capturing `console-mobile.png` at `390×844`, the test clicks `.mobile-menu` to open the navigation drawer before clicking `"打开产品工作区"` / `"退出控制台"` (and opens `.mobile-menu` again or restores desktop viewport if checking `.nav-console`).
  - Run: `npm run build && npm run verify:server && npm run verify:console`
  Expected: TypeScript + Vite build passes cleanly; `verify:server` passes; `verify:console` passes including `390×844` zero overflow and mobile drawer toggling!

- [ ] **Step 5: Commit Workspace Shell, 64px AppNav & AdminConsole**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/main.tsx src/components/layout/WorkbenchShell.tsx src/components/layout/AppNav.tsx src/AccountWorkspace.tsx src/pages/AdminConsolePage.tsx scripts/verify-console-ui.cjs
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(shell): implement 64px porcelain workbench shell and console view"
```

---

### Task 4: Resume Studio (`ResumeStudioPage`, `ResumeProfileAnalysis`, `PipelineStatus`, `OverleafWorkbench`)

**Files:**
- Modify: `src/pages/ResumeStudioPage.tsx`
- Modify: `src/components/ResumeProfileAnalysis.tsx`
- Modify: `src/components/status/PipelineStatus.tsx`
- Modify: `src/components/resume/OverleafWorkbench.tsx`

**Interfaces:**
- Consumes (`AccountWorkspace.tsx`, `src/components/lumina/PorcelainPrimitives.tsx`): `onSetHeaderActions` / header slot props, `modelMessage?: string`, `WorkbenchDrawer`, `FoldSection`, `SegmentedControl`.
- Preserves required controls/selectors: `.resume-editor-upload-control input`, `.resume-original-upload-bar small`, `.resume-structured-form textarea`, `.resume-structured-form > button` (`"生成岗位推荐"`), `.student-portrait-card p`, `.completeness-reasons article`, `.studio-job-select`, `.overleaf-path-pill`, `input[accept=".tex"]`, `button[name="编译 PDF"]`, `button[name="下载工程"]`.

- [ ] **Step 1: Strip spider radar & idle progress boxes in `ResumeProfileAnalysis.tsx` and `PipelineStatus.tsx`**
  - Remove `CompactRadarSvg`, `.completeness-radar-wrap`, and `.completeness-total` gauge from `ResumeProfileAnalysis.tsx`; render clean `.student-portrait-card` summary + sleek horizontal completion bar and 6 clickable `.completeness-reasons article` point-to-point diagnostic rows (`教育经历` / `实习与项目` / `竞赛校园` / `专业技能` / `证书与语言` / `求职目标`).
  - Refactor `ResumePipelineStatus` & `JdPipelineStatus` in `PipelineStatus.tsx` so when `idle` they render nothing (eliminating empty dashboard boxes), rendering only a subtle 1-line `.inline-progress` porcelain strip with `.km-sheen-beam` while `loading` or clear retry message when `error`.

- [ ] **Step 2: Restructure `ResumeStudioPage.tsx` with Header Slot + Right `.ah-workbench` Inspector**
  - Push `SegmentedControl` (`画像与建议` / `LaTeX 工程`), `.resume-editor-upload-control` (`上传简历`), and Inspector Drawer toggle button into the global `60px` `.chat-header` (no `.studio-header` banner!).
  - Top inline `.resume-original-upload-bar` + active `ResumePipelineStatus` (with inline retry button calling `onGenerateRecommendations` if `modelStatus === "error"` and `modelMessage` is rendered).
  - Left/center white `#ffffff` editor pane: inline `SegmentedControl` (`编辑字段` / `画像与完整度` / `原文对照`), flat hairline `.resume-structured-form` with **single bottom submit `<button>生成岗位推荐</button>`** directly child of `.resume-structured-form` (`.resume-structured-form > button`), clean `ResumeProfileAnalysis`, and `OriginalComparisonView`.
  - Right docked `.ah-workbench` Inspector Drawer (`width: 420px` desktop docked collapsible / `<1180px` slide-over): default tab **`岗位靶向优化`** (`.studio-job-select`, concise point-to-point fit summary, missing keyword quick-add chips, `.ah-delivery-card` summary rewrite comparison, `复制优化稿` / `应用到个人简介` / `下载分析报告`); secondary tab **`原件校对`** handling PDF (`ResumePdfPreview`), Image OCR (`.resume-original-image`), or Text (`OriginalComparisonView`). **Crucial mutual exclusion guard:** never render `.resume-original-image` / `.resume-pdf-preview` twice simultaneously when both left tab `原文对照` and right tab `原件校对` are selected — when left `原文对照` is active, show the preview in left pane with a subtle cross-link note in right `原件校对` tab (or switch left back to `编辑字段` automatically upon user clicking right `原件校对`).

- [ ] **Step 3: Refactor `OverleafWorkbench.tsx` into 3-Pane Porcelain IDE**
  Remove outer `.lg-glass` floating padding; render local Porcelain `.ah-bench-header` toolbar preserving every existing control (`展开/收起文件树`, `入口` `<select aria-label="工程文件">`, compile `StatusBadge`, `导入 .tex`, `导入文件夹`, `编译 PDF`, `下载工程`, `Overleaf ↗`, `导出 PDF`) + collapsible `#f7f8fb` left file tree with `RefreshCw` regenerate button + `#ffffff`/`#f4f6fa` code editor + `#eef1f6` PDF/A4 fallback preview stage.

- [ ] **Step 4: Run Resume Studio Playwright verification**
  Run: `npm run build && npm run verify:resume-editor`
  Expected: `npm run verify:resume-editor` passes 100% unchanged!

- [ ] **Step 5: Commit Resume Studio & Overleaf Porcelain refactor**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/pages/ResumeStudioPage.tsx src/components/ResumeProfileAnalysis.tsx src/components/status/PipelineStatus.tsx src/components/resume/OverleafWorkbench.tsx src/AccountWorkspace.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(resume): adopt docked inspector drawer and point-to-point profile view"
```

---

### Task 5: Job Matching Workspace (`MatchingWorkspacePage`, `JobCard`, `ScoreEvidencePanel`)

**Files:**
- Modify: `src/pages/MatchingWorkspacePage.tsx`
- Modify: `src/components/jobs/JobCard.tsx`
- Modify: `src/components/matching/ScoreEvidencePanel.tsx`

**Interfaces:**
- Consumes (`WorkbenchShell` secondary rail / `MatchingWorkspacePageProps`, `FoldSection`): `jdOpen = true` initial default, `.job-card`, `.job-card.active`, `.custom-job-list`, `.jd-lab`, `.jd-textarea`, `.jd-actions`, `.selected-job`, `[data-testid='score-evidence-panel']`, `.dimension-evidence-card`.

- [ ] **Step 1: Strip weight math & mini gauges in `ScoreEvidencePanel.tsx`**
  Remove `EVIDENCE · {methodVersion}` metadata eyebrow, `权重 X% · 置信度 Y · 贡献 Z` formula labels, and `.factor-score-track` mini progress bars. Keep `[data-testid='score-evidence-panel']` and 5 clean hairline `.dimension-evidence-card` blocks (using `<details>` / `FoldSection` smoothly; summary line clearly states Dimension Name, Match Verdict/Score `"XX 分"`, AI concise diagnostic takeaway & `"证据"` snippet so both users and tests get clear point-to-point evidence immediately).

- [ ] **Step 2: Simplify `JobCard.tsx` into hairline list items**
  Flatten `.job-card` into clean `#ffffff` / transparent selectable sidebar list rows with crisp `1px` `#e2e6ef` bottom dividers, keeping track badge, `"职业知识库 · source"` small meta, job title `<strong>`, city/level/scenario `<p>`, and clean tabular score pill (removing noisy `.job-card-bar` horizontal mini-gauge inside every list card).

- [ ] **Step 3: Rebuild `MatchingWorkspacePage.tsx` as Secondary List Rail + Editorial Fit Canvas**
  Move actions (`收起/添加自定义 JD`, `下载分析报告`, `模型增强分析`) into `.chat-header` right action slot; organize workspace into persistent `296px` `#f7f8fb` left rail (`border-right: 1px solid #e2e6ef`, scrollable `.jd-lab` `jdOpen = true` + `.custom-job-list` + `.job-board`, plus mobile collapse toggle) and clean `#ffffff` single-column editorial reading canvas (`.selected-job` verdict header -> clean 2-col responsibilities/requirements -> **Point-to-Point Gap & AI Tailoring Conclusions (`coveredKeywords`, `missingKeywords`, `strengths`/`risks`, `optimizedDraft.summary`, `modelInsight` Markdown with `.km-sheen-beam` while generating)** -> `ScoreEvidencePanel` cited evidence breakdown).

- [ ] **Step 4: Run Workspace & Match Evidence verification**
  Run: `npm run build && npm run verify:workspace && npm run verify:match-evidence`
  Expected: `npm run build`, `verify:workspace` (unchanged), and `verify:match-evidence` all PASS!

- [ ] **Step 5: Commit Job Matching Porcelain refactor**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/pages/MatchingWorkspacePage.tsx src/components/jobs/JobCard.tsx src/components/matching/ScoreEvidencePanel.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(matching): convert matching workspace to secondary rail and point-to-point fit brief"
```

---

### Task 6: Voice Mock Interview (`InterviewPage`, `InterviewDots`, `InterviewHistory`, `InterviewAssessmentReport`, `InterviewExitDialog`)

**Files:**
- Modify: `src/pages/InterviewPage.tsx`
- Modify: `src/components/interview/InterviewDots.tsx`
- Modify: `src/components/interview/InterviewHistory.tsx`
- Modify: `src/components/interview/InterviewAssessmentReport.tsx`
- Modify: `src/components/interview/InterviewExitDialog.tsx`

**Interfaces:**
- Consumes (`PorcelainPrimitives.tsx`, `useCareerChat` / `interviewProvider`, Web Speech STT & TTS): `SegmentedControl`, `FoldSection`, `WorkbenchDrawer`, `@starting-style` modal.
- Preserves required controls/selectors: `.interview-dots canvas` (`cameraCardCount === 0`, `live2dCount === 0`), `.interview-dialogue`, `aria-label="模拟面试回答"`, `.interview-tool-btn`, button `"面试记录"`, `"开始面试"`, `"结束面试"`, `[data-testid='interview-exit-dialog']`, `"生成阶段性报告"`, `.interview-assessment-report`, `.assessment-verdict-score` (replaces `.assessment-score-ring` cleanly), `[data-testid='assessment-session-summary']`, `[data-testid='assessment-growth-comparison']`, button `"基于短板生成成长计划"`, `"下载报告"`.

- [ ] **Step 1: Compact `InterviewDots.tsx` to low-profile horizontal waveform/dot strip**
  Maintain `<div className="interview-dots"><canvas ref={canvas} width={156} height={64} aria-hidden="true" /><span role="status">{label}</span></div>` rendering a compact horizontal breathing dot field responding to `idle` / `speaking` / `listening` / `thinking` / `error` without dominating screen height.

- [ ] **Step 2: Rebuild `InterviewAssessmentReport.tsx` without Radar SVG, Score Ring, or Metric Count Grid**
  Remove `AssessmentRadarSvg`, `.assessment-radar`, `.assessment-score-ring` conic gradient dial, and the 5-card `.assessment-metric-grid` (`动态追问 X 次`, `评估置信度`, `考察覆盖`, etc.). Replace with clean `agent-hub` editorial delivery panel: top verdict line with inline `.assessment-verdict-score.tabular`, summary conclusion, `下载报告` button; `[data-testid='assessment-session-summary']` compact status strip; direct point-to-point **优势 / 核心短板 / 示范优化回答** two-column editorial card; expandable `.ah-fold` per-competency breakdown (`.assessment-dimension-card` displaying anchor + cited strongest answer evidence + concrete next step); `InterviewGrowthComparisonPanel`; footer button `基于短板生成成长计划`. Include optional drawer dock toggle callback cleanly when shown inside `InterviewPage`.

- [ ] **Step 3: Convert `InterviewHistory.tsx` to Right Slide-Over `.session-panel` Drawer & polish `InterviewExitDialog.tsx`**
  Keep trigger label strictly `"面试记录"` (`.interview-tool-btn.interview-history-button`). Replace blocking modal with slide-over right `.session-panel` drawer displaying reverse-chronological mock interview records, score deltas, weaknesses, and collapsible Q&A turn replays. Refine `InterviewExitDialog.tsx` to Porcelain `@starting-style` modal sheet while keeping `[data-testid='interview-exit-dialog']`, dimension/answer gap notice, `继续面试`, and `生成阶段性报告`.

- [ ] **Step 4: Rebuild `InterviewPage.tsx` centered dialogue + floating `.composer` capsule + slim telemetry strip**
  Inject `SegmentedControl` (`综合面 / 技术面 / HR 面`), `语音播报开/已静音` TTS toggle, `InterviewHistory` trigger, and Obsidian `开始面试 / 重新开始` CTA into `.chat-header`. Render single slim `36px` `#f7f9fc` telemetry hairline strip (`.interview-meta-grid` keeping `<article>` semantic children) + compact `InterviewDots` bar -> centered `max-width: 780px` `.interview-dialogue` -> sticky bottom floating `.composer.interview-composer` capsule (preserve STT mic button, clear, skip, finish, and send buttons; ensure zero layout overlap with sidebar `.workspace-save-state`). Also support pinning `InterviewAssessmentReport` cleanly between inline thread and right `.session-panel` drawer (never duplicating the report node).

- [ ] **Step 5: Run Interview verification tests & commit**
  Run: `npm run build && npm run verify:interview-scoring && npm run verify:interview-session`
  Expected: TypeScript build & unit/session verification scripts PASS.
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/pages/InterviewPage.tsx src/components/interview/InterviewDots.tsx src/components/interview/InterviewHistory.tsx src/components/interview/InterviewAssessmentReport.tsx src/components/interview/InterviewExitDialog.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(interview): rebuild mock interview as centered dialogue with composer and slide-over history"
```

---

### Task 7: Growth Plan Checklist & AI Assistant Thread (`GrowthPlanPage`, `AIAssistantPage`, `AssistantChatPanel`)

**Files:**
- Modify: `src/pages/GrowthPlanPage.tsx`
- Modify: `src/pages/AIAssistantPage.tsx`
- Modify: `src/components/AssistantChatPanel.tsx`

**Interfaces:**
- Consumes (`PorcelainPrimitives.tsx`, `useGrowthPlan`, `useCareerChat`): `StarterActionsBar`, `FoldSection`, `SegmentedControl` / `SelectionIndicator`.
- Preserves required selectors: `.growth-plan-page`, `.growth-empty-page`, `.growth-target-controls input[type="date"]`, `.growth-summary-grid article` (`nth(1)`, `nth(3)`, `.projected strong`), `.growth-stage-tabs button`, `.growth-task-card` (`h3`, `textarea`, `input[placeholder*="证据链接"]`, `.growth-evidence-form > button`, `.growth-evidence-review.needs-revision`, `.growth-completed-evidence`), `.ai-assistant-page`, `.assistant-chat-panel` (`border-radius !== "0px"`), `.assistant-memory-state.ready`, `button[name="清除长期记忆"]`, `.assistant-quick-row button` (`count === 4`), `.assistant-feedback-row button.negative.active`, `.assistant-round-button` (strictly `2` icon-only buttons with empty `innerText`), `textarea[aria-label='AI 助手输入']`, zero `.particle-galaxy-core` / canvas.

- [ ] **Step 1: Rebuild `GrowthPlanPage.tsx` without header card or stacked dashboard bloat**
  Move `DYNAMIC XX DAY PLAN · X WEEKS` context meta + `.growth-target-controls input[type="date"]` + `重新生成计划` + `重新计算实证分` CTA into `.chat-header` action slot (preserving target date input class/label & exact button text cleanly). Replace floating card grid with crisp 4-cell hairline-divided `.growth-summary-grid` bar (`#ffffff` + `1px solid #e2e6ef`, exact 4 `<article>` children + `.projected` class preserved), `SelectionIndicator`-enhanced `.growth-stage-tabs`, and 2-column `.growth-task-card` checklist cards.

- [ ] **Step 2: Rebuild `AIAssistantPage.tsx` & `AssistantChatPanel.tsx` to match `agent-hub` Thread Workbench**
  Inject `.assistant-memory-state` + `清除长期记忆` button into `.chat-header` right slot (also ensuring mobile wrap stays clean within `390px` viewport). Render `.assistant-chat-panel` (`border-radius: 18px` Porcelain surface inset inside `#f3f5f8` canvas margin) containing `StarterActionsBar` when `messages.length === 0` (rendering `.assistant-quick-row` with 4 starter prompt pills), `.transcript-inner` (`max-width: 780px`, left ModelInsightMarkdown prose + inline `.assistant-feedback-row` + smooth `.ah-fold` feedback drawer, right `--lg-user-bubble-bg` bubbles), and bottom floating `.composer` capsule with `textarea[aria-label='AI 助手输入']` + strictly 2 icon-only `.assistant-round-button` buttons (Mic & Send ArrowUp, no read-aloud button inside `.chat-actions`).

- [ ] **Step 3: Run Growth Loop & Agent Memory verification**
  Run: `npm run build && npm run verify:growth-loop && npm run verify:agent-memory`
  Expected: TypeScript build + growth/memory scripts PASS cleanly.

- [ ] **Step 4: Commit Growth Plan & AI Assistant refactor**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add src/pages/GrowthPlanPage.tsx src/pages/AIAssistantPage.tsx src/components/AssistantChatPanel.tsx
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "feat(assistant,growth): migrate assistant thread and growth checklist to porcelain layout"
```

---

### Task 8: Legacy CSS Cleanup, Playwright E2E Migration & Visual Screenshot QA

**Files:**
- Modify: `src/main.tsx`
- Modify: `scripts/verify-ui.cjs`
- Delete: `src/styles/lumina-tokens.css`
- Delete: `src/styles/lumina-primitives.css`
- Delete: `src/styles/kongming-app.css`

**Interfaces:**
- Verifies all automated backend, domain logic, standalone UI, console UI, resume editor, and workspace persistence checks plus visual inspection across `output/verification/*.png`.

- [ ] **Step 1: Remove legacy CSS imports from `src/main.tsx` and delete old stylesheets**
  Remove `lumina-tokens.css`, `lumina-primitives.css`, `kongming-app.css` imports from `src/main.tsx` (leaving `porcelain-tokens.css`, `workbench-shell.css`, `workspace-pages.css`), verify no missing class regressions, and delete the 3 legacy stylesheet files.

- [ ] **Step 2: Synchronize the 3 explicit migration points in `scripts/verify-ui.cjs`**
  1. `L278` / `L618`: Assert `.auth-coordination-stage svg` visible (`count === 1`) instead of deleted `.auth-card-stage .card-swap-showcase`.
  2. `L458-463` / `L716-736`: Read `shortInterviewScore` from `.assessment-verdict-score`, remove assertions on deleted `.assessment-radar`, rigid `.assessment-dimension-card` count, and `.assessment-metric-grid` counter text (`考察覆盖 / 1 次 / 一致性`), while preserving substantive assertions (`shortInterviewScore <= 22`, `.interview-assessment-report === 1`, `assessmentSummary`, `assessmentSessionText`, `assessmentGrowthText`, `persistedInterviewMemoryCount`, and `interviewReportFilename` download). Also capture fresh screenshots across collapsed/expanded rail & Resume PDF/Overleaf views!
  3. After `390×844` `assistantMobileLayout` screenshot check at `L550-563`, also test mobile `.mobile-menu` toggle OR cleanly restore `1440×1000` viewport before continuing desktop clicks on `"成长规划"` / `"AI 助手"`.

- [ ] **Step 3: Execute Full Verification Suite**
  Run sequentially cleanly:
  - `npm run build`
  - `npm run verify:server`
  - `npm run verify:resume-editor`
  - `npm run verify:workspace`
  - `npm run verify:console`
  - `npm run verify:ui:standalone`
  Expected: Zero build errors, zero console/page errors, all 5 verification pipelines PASS cleanly!

- [ ] **Step 4: Independent Read-Only Subagent Visual Screenshot Audit**
  Dispatch a fresh read-only `research` subagent (per `agy-fast` Rule 3 image cache hygiene) to inspect every newly generated PNG screenshot under `output/verification/` (`ui/` + `console-ui/`), checking:
  - Light Solid Porcelain palette uniformity (`#f3f5f8` / `#ffffff` / `#f7f8fb`, zero translucent glass blobs, zero dark elements);
  - `64px` collapsed icon rail crisp alignment + `60px` header zero wrapping on `1440×1000` desktop;
  - `auth-shell` 50/50 split SVG routing alignment;
  - Resume Studio, Job Matching secondary rail, Mock Interview composer & point-to-point reports, Growth Plan, AI Assistant, and Admin Console desktop & `390×844` mobile zero overflow;
  - Return a text-only defect report; fix any visual issues and re-run `npm run verify:ui:standalone` if any defect is found.

- [ ] **Step 5: Final Commit & Push to `origin/main`**
```bash
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" add -A
git -c user.name="lljjcc426" -c user.email="3115250840@qq.com" commit -m "chore(ui): remove legacy styles, update E2E checks, and verify porcelain UI"
git push origin main
```
