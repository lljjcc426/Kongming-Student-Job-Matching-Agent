# 孔明职配基于 Lumina Liquid Glass 全量重写实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 以 `pythc/lumina-agent-ui` 浅色 Liquid Glass 视觉体系 + `lucide-react` 全面重写并瘦身孔明职配前端（保留 6 大业务闭环并裁撤冗余图表墙），新增服务端 `xelatex` 沙箱编译接口 `/api/latex/compile` 配前端降级，通过全量编译与端到端 Playwright 验证后推入 GitHub `main` 分支。

**Architecture:** 保留全部 `src/features/*` 与后端既有业务接口，新增 `server/latexCore.js` 处理受限沙箱 TeX 编译；前端拆分三层浅色 CSS（Tokens / Primitives / App）配轻量 `src/components/lumina/` 基础原语，并重写 Auth、AppNav、双模简历工作台（普通识别 + Overleaf LaTeX）、精简岗位推荐、语音/历史模拟面试、精简成长规划、Lumina AI 助手及 `/console` 管理台。

**Tech Stack:** React 19 + TypeScript 5.9 + Vite 7 + `lucide-react` + Express 5 + `pdfjs-dist` + `mammoth` + `jszip` + TinyTeX (`xelatex`) + Playwright。

**Spec:** `docs/superpowers/specs/2026-12-02-lumina-frontend-rewrite-design.md`

---

### Task 1: 清理依赖并建立 Lumina 浅色设计系统与原语库

**Files:**
- Modify: `package.json`（移除 `gsap`，安装 `lucide-react`）
- Create: `src/styles/lumina-tokens.css`
- Create: `src/styles/lumina-primitives.css`
- Create: `src/styles/kongming-app.css`
- Create: `src/components/lumina/useMotion.ts`（`useSpotlight` + `useMotionCard`）
- Create: `src/components/lumina/ToastProvider.tsx`
- Create: `src/components/lumina/GlassPrimitives.tsx`（`GlassButton`, `GlassIconButton`, `GlassInput`, `SegmentedControl`, `StatusBadge`, `FileDropzone`, `GlassModal`）

**Step 1:** 运行 `npm uninstall gsap && npm install lucide-react` 并核对 `package.json` 干净无冗余依赖。
**Step 2:** 创建浅色-only `lumina-tokens.css` 与 `lumina-primitives.css`（提取 `lumina-ref` 核心视觉变量、`.lg-glass`/`.lg-spotlight`/`.lg-irid-shell`/`.ui-btn`/`.ui-input-shell`/`.ui-seg-track`/`.ui-dropzone`/`.ui-tree-box`/`.ui-stepper`/`.ui-modal`/`.ui-toast-pill`/`.ui-table`），同时在 `kongming-app.css` 规划工作区栅格、`ResumePdfPreview` 高亮样式、`ModelInsightMarkdown` 排版及 `@media print`。
**Step 3:** 实现 `useMotion.ts`、`ToastProvider.tsx` 与 `GlassPrimitives.tsx`。
**Verify:** TypeScript 编译校验通过。

---

### Task 2: 新增服务端沙箱 XeLaTeX 编译接口 `/api/latex/compile`

**Files:**
- Create: `server/latexCore.js`
- Modify: `server/app.js`
- Modify: `server/operationsCore.js`
- Create/Update: `scripts/verify-server.cjs` 或 `scripts/verify-latex-compile.cjs`

**Step 1:** 在 `server/latexCore.js` 实现路径校验（拒绝 `\`、绝对路径、`..`、隐藏段、`-` 开头、非法后缀）、UTF-8/Base64 字节上限（80 文件 / 6 MB）、`xelatex` 发现、隔离临时目录 `-no-shell-escape -interaction=nonstopmode -halt-on-error -output-directory=.` 编译、20 秒强杀超时清理、成功 `200` / 报错 `422` / 无编译器 `501`。
**Step 2:** 在 `server/app.js` 的 `authorizeRequest` 之后注册 `api.post("/latex/compile", express.json({ limit: "12mb" }), ...)`，补全 `405` 集合与 `server/operationsCore.js` `"/latex/compile"` 监控白名单。
**Step 3:** 运行后端测试脚本验证：未登录 `401`、合法中文 `\ctexart` 多文件工程返回 `%PDF-`、未闭合 `{` 返回 `422` 报错行、非法 `../` 路径返回 `400`。

---

### Task 3: 重写认证展示页、导航壳层与 `useResumeProcessing` 契约修复

**Files:**
- Modify: `src/features/resume/useResumeProcessing.ts`
- Modify: `src/components/home/CardSwapShowcase.tsx`
- Modify: `src/components/identity/AuthLayout.tsx`
- Modify: `src/components/identity/IdentityDialog.tsx`
- Modify: `src/components/layout/AppNav.tsx`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`

**Step 1:** 修复 `useResumeProcessing.ts` 中 `textFromResumeFields` 补全 `name/targetRoles/summary` 以及 `updateResumeFields` 保留已有 `modelJobs` 防止编辑时右栏消失。
**Step 2:** 重写 `CardSwapShowcase.tsx`（去 `gsap` 与重逻辑，改用 Lumina `lg-glass` + `lg-irid-shell` + `useMotionCard` + `lucide-react` 图标实现 5 卡动态能力演示与自动/点击轮播），同步更新 `AuthLayout.tsx` 与 `IdentityDialog.tsx` 保持原有登录/注册/恢复码/访客体验全选择器可用。
**Step 3:** 重写 `AppNav.tsx` 为浅色玻璃侧边栏（保留 5 大路由 + `/console` 管理员按钮 + 账号/保存状态），更新 `App.tsx` 与 `main.tsx` 挂载 `ToastProvider` 并移除旧 CSS 导入。

---

### Task 4: 实现双模式「智能简历工作台」(`ResumeStudioPage` + `OverleafWorkbench`)

**Files:**
- Create: `src/features/resume/latexClient.ts`（调用 `/api/latex/compile` + 前端轻量多文件 `\input` A4 降级渲染器）
- Create: `src/components/resume/OverleafWorkbench.tsx`
- Create: `src/pages/ResumeStudioPage.tsx`
- Modify: `src/pages/ResumePdfPreview.tsx`（仅图标与玻璃工具栏更新，保留 pdf.js 框选逻辑）
- Modify: `src/components/ResumeProfileAnalysis.tsx`（精简为 SVG 6 维雷达 + 人物画像 + 点击维度联动）
- Modify: `src/components/status/PipelineStatus.tsx`

**Step 1:** 实现 `latexClient.ts`：从 `StructuredResume` 生成标准多文件中文简历工程（`main.tex` + `sections/*.tex`）；提供 `compileLatexProject` 调服务端 `/api/latex/compile`，若服务端返回 `501`（或离线预览环境）无缝降级为浏览器多文件展开预览与 A4 `@media print`。
**Step 2:** 实现 `OverleafWorkbench.tsx`：支持 `webkitdirectory` 文件夹上传与单文件上传、`.ui-tree-box` 文件树切换、新建 `.tex`、行号同步源码框、真实编译 PDF 内嵌预览 + 下载 `.pdf` + 打包 `.zip` + 发送 Overleaf ↗，草稿自动按 `userId` 存 `localStorage`。
**Step 3:** 实现 `ResumeStudioPage.tsx`：顶部 `SegmentedControl` 切换「普通解析模式」/「Overleaf LaTeX」；普通模式下保留 `FileDropzone`、4 步进度、左栏 3 标签（`画像与完整度` / `编辑字段` [含 6 组简洁框 + 技能补全列表] / `原文对照` [保留 `ResumePdfPreview` PDF/OCR 高亮]）和右栏快速结论/RAG 缺词写入/AI 句式建议 + `"生成岗位推荐"`。

---

### Task 5: 重写精简版四大业务页与 `AccountWorkspace` 串联

**Files:**
- Modify: `src/AccountWorkspace.tsx`
- Modify: `src/pages/MatchingWorkspacePage.tsx` + `src/components/jobs/JobCard.tsx` + `src/components/matching/ScoreEvidencePanel.tsx`
- Modify: `src/pages/InterviewPage.tsx` + `src/components/interview/InterviewExitDialog.tsx` + `src/components/interview/InterviewHistory.tsx` + `src/components/interview/InterviewAssessmentReport.tsx` + `src/components/interview/InterviewGrowthComparisonPanel.tsx`
- Modify: `src/pages/GrowthPlanPage.tsx`
- Modify: `src/components/AssistantChatPanel.tsx` + `src/pages/AIAssistantPage.tsx`
- Modify: `src/pages/AdminConsolePage.tsx`

**Step 1:** 重写 `MatchingWorkspacePage.tsx`（去掉 `CareerAbilityGraph` 与重复 `BarChart`，两栏结构：左栏折叠 Custom JD 入口 + RAG 岗位卡片；右栏选中岗位头、要求证据列表、`ScoreEvidencePanel`、AI 解读 Markdown 与报告导出）。
**Step 2:** 重写 `InterviewPage.tsx` 及子组件（保留 TTS 语音播报与 STT 语音转文字交互优化、面试历史复盘弹窗、`InterviewDots` 粒子球、核心精简评估报告与成长对比摘要，去掉长公式与冗长风险列表）。
**Step 3:** 重写 `GrowthPlanPage.tsx`（保留目标日期、核心汇总指标、阶段切换与任务证据打卡记录，移除底部冗杂学习资源大墙和复杂适配解说块）。
**Step 4:** 重写 `AssistantChatPanel.tsx` 与 `AdminConsolePage.tsx`（Lumina 气泡对话流、Thinking 状态与快捷提问、记忆管理、管理台玻璃卡片表格）。
**Step 5:** 在 `AccountWorkspace.tsx` 完成各页面干净 props 接线。

---

### Task 6: 删除旧文件、同步更新测试、全量构建验收并推送 GitHub

**Files:**
- Delete: `docs/superpowers/specs/2026-12-02-unified-resume-studio-design.md`, `src/styles.css`, `src/styles/auth.css`, `src/styles/console.css`, `src/styles/workspace.css`, `src/components/shared/KongmingIcons.tsx`, `src/components/shared/ContentPrimitives.tsx`, `src/components/home/FloatingLines.tsx`, `src/components/home/TechBackground.tsx`, `src/components/home/KongmingTitle.tsx`, `src/components/matching/CareerAbilityGraph.tsx`, `src/pages/TexWorkspace.tsx`, `src/pages/ResumeEditorPage.tsx`
- Modify: `scripts/verify-ui.cjs`, `scripts/verify-resume-editor.cjs`, `scripts/verify-workspace.cjs`, `scripts/verify-console-ui.cjs`（按新精简 UI 同步选择器与新增双模/LaTeX 用例）

**Step 1:** 执行文件清理并运行 `npm run build` 检查 Zero TS/Vite 错误。
**Step 2:** 运行 `verify:parsers`、`verify:server`（含 `/api/latex/compile`）、`verify:resume-processing`、`verify:resume-editor`、`verify:console`、`verify:ui:standalone`。
**Step 3:** 委托只读视觉子代理核验桌面/移动端全部页面截图，确认无误后移除临时 clone，按 `lljjcc426 <3115250840@qq.com>` 提交并 `git push origin main`。
