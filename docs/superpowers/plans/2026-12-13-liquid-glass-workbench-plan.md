# Liquid Glass × Harness 前端重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline execution) task-by-task. Checkboxes track completion.

**Goal:** 在独立分支 `feat/liquid-glass-skin` 上正式引入 `bilalgursen/liquid-glass` 组件库，融合 `lumina-agent-ui` 与 `agent-hub` 的 Harness 布局、K 小人伴侣与 Agent 运行时时间流水线（含预留 `toolTrace` 挂载位），完成全站前端重构并更新测试。

**Architecture:** 先搭建 Tailwind CSS v4 + `@ui-sdk/react` + `@/` 路径别名与原版 `src/components/liquid-glass/` 底座；再建立纯前端真实计时的时间流水线系统（并支持兼容后端未来下发 `toolTrace`）；最后分批将登录、导航、AI 助手（含对话旁协同）、简历/岗位、面试、成长规划与控制台统一升级并做全量回归及视觉审查。

**Tech Stack:** React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4 (`@tailwindcss/vite`), `@ui-sdk/core`, `@ui-sdk/react`, `class-variance-authority`, `cn`, `bilalgursen/liquid-glass`, Playwright

**Spec:** `docs/superpowers/specs/2026-12-13-liquid-glass-workbench-design.md`

## Global Constraints
- 严格只改动前端源码、构建配置、设计文档与前端验证脚本，**禁止修改 `server/` 后端代码**。
- `src/components/liquid-glass/` 拷贝自 `bilalgursen/liquid-glass` 官方组件源码，仅允许按原库说明通过 `props`、`className`、`--glass-tint` 与包裹层定制，不改动 WebGL2 着色器或弹簧常量。
- 无 WebGL2 的 headless Chrome 下所有交互控件须依靠原库自带 CSS 磨砂自动回退保持可点击、可输入、无布局崩溃。
- 页面恢复工作区不得主动发起 `/api/ark` 请求；访客模式 `isGuestId` 严格保持零持久化和隔离。

## Review Focus
- Tailwind CSS v4 `@import 'tailwindcss'` 与现有全局样式冲突：通过 `@layer base` 包裹标签选择器并验证各页按钮/表单尺寸。
- `GlassInput` 清除液滴 button 与现有测试通过 `page.locator('input')` 或 `.count()` 统计按钮数冲突：为液滴/图标保留精确类名或适配测试选择器。
- `useAgentRuntimeTimeline` 并发步骤与取消/失败场景：必须确保并行审阅官 (`evidence` + `expression`) 各自独立耗时、出错不抹除另一路成果、刷新不残留虚假流水线。
- 高密画布玻璃层嵌套：`GlassCard` 仅作轻量卡片或信息容器，右侧源码编辑器/高亮文档/侧栏保持平实可读表面。
- `Git` 提交身份使用 `lljjcc426 <3115250840@qq.com>`，分支必须保持 `feat/liquid-glass-skin`。

---

### Task 1: 安装依赖、配置 Tailwind v4 + `@/` 别名并原样引入 `bilalgursen/liquid-glass`
- [ ] 检查 `bilalgursen/liquid-glass` 所需 npm 包版本与真实导入（含是否用到 `radix-ui` / `lucide-react`），安装 `tailwindcss` `@tailwindcss/vite` `@ui-sdk/core` `@ui-sdk/react` `class-variance-authority` `cn`。
- [ ] 配置 `vite.config.ts`（添加 `tailwindcss()` 与 `resolve.alias: { "@": ... }`）和 `tsconfig.json`（`"moduleResolution": "bundler"`, `"paths": { "@/*": ["./src/*"] }`）。
- [ ] 拷贝 `src/lib/utils.ts` 及 `src/components/liquid-glass/` 全套核心源码到仓库。
- [ ] 更新 `src/main.tsx` 与 `src/styles/liquid-glass.css` 导入 `@import 'tailwindcss';` 及库所需 `--background`/`--foreground`/`--stage`/`--brand`/`--ring` 令牌，做好 `@layer base` 隔离，跑通 `npm run build`。

### Task 2: 适配 UI 基础原语层（`GlassPrimitives` / `PorcelainPrimitives` / `ToastProvider`）与全站 Liquid Glass 画布皮肤
- [ ] 在不破坏既有导出接口与 `props` 的前提下，将 [src/components/lumina/GlassPrimitives.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/lumina/GlassPrimitives.tsx) 内部实现无缝切换/增强为真实 `bilalgursen/liquid-glass` 控件（`GlassButton`、`GlassTabs`/`GlassLens`、`GlassBadge`、`GlassCard`、支持清除液滴与抖动报错的 `GlassInput`）。
- [ ] 升级 [src/components/lumina/ToastProvider.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/lumina/ToastProvider.tsx) 与浮层动画体验。
- [ ] 精调 [src/styles/liquid-glass.css](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/styles/liquid-glass.css) 与 [src/styles/porcelain-tokens.css](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/styles/porcelain-tokens.css)，确保浅色流动玻璃画布与全站对齐一致、无暗色残影。

### Task 3: 实现 Agent 运行时时间流水线（含预留 `toolTrace` 挂载位）与 K 小人升级
- [ ] 新建 `src/features/runtime/agentTimelineTypes.ts` 与 `src/features/runtime/useAgentRuntimeTimeline.ts`，实现实时计时器、多阶段与并行子步骤记录、展开详情与清理，以及对后端未来可选 `toolTrace` 字段的自动识别合并。
- [ ] 在 [src/arkClient.ts](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/arkClient.ts) 中仅增量补充类型字段 `toolTrace?: ...`（兼容已有字段），在 `useCareerChat.ts`、`useResumeProcessing.ts`、`useResumeReview.ts`、`useJobWorkspace.ts` 接入真实运行时记录。
- [ ] 新建 [src/components/runtime/AgentRuntimeTimeline.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/runtime/AgentRuntimeTimeline.tsx) 紧凑单行脉冲/耗时时间线面板（借鉴 `agent-hub/run-visualizations.tsx` 与 `lumina/ThinkingActivityCard.tsx`）。
- [ ] 升级 [src/components/companion/KCharacter.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/companion/KCharacter.tsx) 与 `companionState.ts`（防抖切换、桌面轻量视线跟随、减弱动效保护、活跃状态光环）。

### Task 4: 重构核心工作区（登录页、导航 Shell、AI 助手首页与对话旁协同区）
- [ ] 重构 [src/components/identity/AuthLayout.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/identity/AuthLayout.tsx) 与 [src/components/identity/IdentityDialog.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/identity/IdentityDialog.tsx)：采用 `bilalgursen/liquid-glass` 的 `GlassInput` + `Field`、`GlassTabs`、`GlassActionButton`，保留 4-K 协同视觉。
- [ ] 重构 [src/components/layout/WorkbenchShell.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/layout/WorkbenchShell.tsx) 与 [src/components/layout/AppNav.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/layout/AppNav.tsx)：应用 Harness 玻璃导航条与 40px 统一顶栏节奏。
- [ ] 重构 [src/components/AssistantChatPanel.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/AssistantChatPanel.tsx)、[src/pages/AIAssistantPage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/AIAssistantPage.tsx) 与 [src/components/assistant/ResumeCollabPane.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/assistant/ResumeCollabPane.tsx)：融入 Lumina 虹彩流光玻璃输入栏、`KCharacter`、实时 `AgentRuntimeTimeline`、`GlassTabs` 视图切换、目标岗位 `GlassInput` 与可调整宽度的协作分隔体验。

### Task 5: 重构简历工作台、岗位推荐、模拟面试、成长规划与控制台
- [ ] 重构 [src/pages/ResumeStudioPage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/ResumeStudioPage.tsx) 与 [src/components/resume/OverleafWorkbench.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/resume/OverleafWorkbench.tsx)：应用 `GlassButtonGroup` 规范工具栏与实时处理时间线。
- [ ] 重构 [src/pages/MatchingWorkspacePage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/MatchingWorkspacePage.tsx) 与 [src/components/matching/ScoreEvidencePanel.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/matching/ScoreEvidencePanel.tsx)：接入 `GlassInput`、JD 流水线、Harness 对齐优化。
- [ ] 重构 [src/pages/InterviewPage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/InterviewPage.tsx)、[src/components/interview/InterviewExitDialog.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/components/interview/InterviewExitDialog.tsx)、[src/pages/GrowthPlanPage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/GrowthPlanPage.tsx) 与 [src/pages/AdminConsolePage.tsx](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/src/pages/AdminConsolePage.tsx)。

### Task 6: 更新测试、全量验证、视觉 QA 与提交 `feat/liquid-glass-skin`
- [ ] 更新 [scripts/verify-ui.cjs](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/scripts/verify-ui.cjs)、[scripts/verify-agent-workbench.cjs](file:///Users/cc/项目/Kongming-Student-Job-Matching-Agent/scripts/verify-agent-workbench.cjs) 及其他受影响测试，覆盖 `GlassInput` 液滴清空/校验、Agent 运行时时间线（含预留 `toolTrace` 挂载展示）与桌面/390px 移动端布局。
- [ ] 执行 `npm run build`、13 项 Node 检验与 6 套服务端/Playwright E2E，并派遣全新视觉审查子代理逐页核查截图。
- [ ] 检查 `git status`（无任何 `server/` 修改或多余产物），以 `lljjcc426 <3115250840@qq.com>` 分阶段提交并推送至 `origin/feat/liquid-glass-skin`。
