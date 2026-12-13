# 孔明职配 Liquid Glass × Harness 前端重构设计（`feat/liquid-glass-skin`）

## 1. 目标与边界

- **目标**：以 `bilalgursen/liquid-glass`（`liquidglass.onemorethink.dev`）为控件与光学玻璃底座，融合 `pythc/lumina-agent-ui` 的虹彩/Spotlight 质感、Roppo 伴侣人格，以及 `pythc/agent-hub` 的 Harness 分区排版与 Agent 运行时时间流水线，重构孔明职配全部前端界面。
- **范围边界**：严格仅重构前端与前端端到端测试，**不修改 `server/` 后端代码**；时间流水线以真实客户端可观测执行链路驱动，同时预留后端 `toolTrace` 字段挂载接口，不伪造服务端内部步骤。

## 2. 技术栈与库接入架构

1. **真实接入 `bilalgursen/liquid-glass`**
   - 安装依赖：`tailwindcss`、`@tailwindcss/vite`、`@ui-sdk/core`、`@ui-sdk/react`、`class-variance-authority`、`cn`。
   - 配置 Vite（`vite.config.ts` 增加 `tailwindcss()` 与 `@` 别名指向 `./src`）及 TypeScript（`tsconfig.json` 配置 `moduleResolution: "bundler"` 与 `@/*` 路径映射）。
   - 完整拷贝 `bilalgursen/liquid-glass` 核心文件（`src/lib/utils.ts` 及 `src/components/liquid-glass/` 引擎 `engine.ts`、`dom-snapshot.ts`、`glass-layer.tsx`、`glass-lens.tsx`、`glass-popup.tsx` 与控件 `GlassButton`、`GlassActionButton`、`GlassButtonGroup`、`GlassTabs`、`GlassBadge`、`GlassCard`、`GlassInput`、`GlassInputError`、`GlassDialog`、`GlassPopover`、`GlassToaster` 等），严格遵守该库规范：不魔改其内部着色器或弹簧常数，保留其 WebGL2 无障碍及 CSS 磨砂自动回退机制。
   - **样式层隔离**：在 Tailwind v4 引入后，将基础标签规则限定于 `@layer base`，确保 `liquid-glass` 内置 Tailwind 工具类生效且不破坏既有工作区排版。
2. **玻璃与平面职责划分**
   - **背景画布（Stage）**：扩展 `src/styles/liquid-glass.css` 中的浅色柔彩流动渐变背景（登录页、顶栏、导航栏、输入栏背板与浮层后面提供色彩与形状折射底衬），兼顾对比度与 `prefers-reduced-transparency` / `prefers-contrast` 回退。
   - **玻璃控件 vs 可读正文面**：按钮组、透镜选项卡、`GlassInput` 表单输入（含一键清空液滴与错误抖动）、对话发送胶囊、弹窗与状态徽标采用真实液态玻璃组件；长文对话、简历高亮原文、批注卡片、LaTeX 源码区、时间线明细区保持高可读性低透或实底微透面板。

## 3. 核心能力设计

### 3.1 Roppo 风格 K 小人升级（`KCharacter` + `companionState`）
- 保留四个 K 围看电脑的响应式登录场景（`AuthCoordinationGraphic.tsx`），适配玻璃舞台投影与边框。
- 为助手主页与面试页的 `KCharacter` 引入防抖驻留切换（高频切换时平滑过渡不闪烁）、轻微指针视线跟随（桌面非触控且未开启减弱动效时激活）以及状态脉冲光环；延续极简首页原则，静止空态不显示“随时待命”冗余标签。

### 3.2 Agent 运行时时间流水线（`AgentRuntimeTimeline`）
- 新增独立状态模型 `src/features/runtime/agentTimelineTypes.ts`、`useAgentRuntimeTimeline.ts` 与紧凑折叠时间线组件 `src/components/runtime/AgentRuntimeTimeline.tsx`。
- **统一数据结构**：每条运行记录包含 `runId`、`title`、`owner`、`startedAt`、`endedAt`、`status` 与多个可并行 `RuntimeStep`（`id`、`action`、`target`、`state`、`startedAt`、`endedAt`、`detail`、`source: "client" | "server"`）。
- **实时与真实性约束**：
  - 执行中每 100ms 刷新真实耗时（`0.0s` `tabular-nums`），支持展开查看单个步骤或工具输入/返回摘要。
  - **预留后端扩展位**：前端对 `/api/ark` 响应可选读取 `toolTrace?: BackendToolTraceItem[]`，若后端未来下发 `web_search`/`web_read`/`job_company` 等明细，直接并入对应对话轮次或流水线树；未返回时不杜撰服务端内部调用。
- **覆盖场景**：AI 助手对话与文件提取/双人审阅并行轨、简历工作台提取-结构化-RAG 检索-推荐生成流水线、JD 解析流水线、模拟面试出题与评估流水线。

### 3.3 全站 Harness 排版统一
- **Shell 与导航（`WorkbenchShell` / `AppNav`）**：统一玻璃悬浮导航栏与 40px/48px 控制栏高度标准，顶栏动作改用 `GlassTabs`、`GlassButtonGroup` 与单次主动作 `GlassActionButton`。
- **登录与账号（`AuthLayout` / `IdentityDialog`）**：使用 `bilalgursen/liquid-glass` 的 `GlassInput` + `Field` 重构昵称/密码/恢复码输入（支持液滴清空与错误提示），`GlassTabs` 切换登录与注册，`GlassActionButton` 承载主提交动作。
- **AI 助手工作台（`AIAssistantPage` / `AssistantChatPanel` / `ResumeCollabPane`）**：保持 Roppo 极简空态（裸 K + 问候 + 单一操作栏 + 虹彩流光玻璃输入栏），对话中嵌入紧凑 `AgentRuntimeTimeline`，右侧协作抽屉使用 `GlassTabs` 切换原文批注 / LaTeX 编译与 `GlassInput` 编辑目标岗位。
- **简历 / 岗位 / 面试 / 成长 / 控制台**：全站统一接入液态玻璃 `GlassInput`、`GlassTabs`、`GlassButton`、`GlassButtonGroup`、`GlassDialog`、`GlassToaster`，消除样式混杂与行高参差。

## 4. 验证与交付标准

- 全量构建 `npm run build` 无 TypeScript/Vite 错误。
- 13 项 Node 检验与 6 套服务端 / Playwright E2E（含新建/扩展的 `verify-agent-workbench.cjs` 与 `verify-ui.cjs`）全部通过，并在无 WebGL2 的 headless Chromium 下验证所有 `GlassInput`、`GlassTabs`、时间流水线展开与响应式 390px 布局无误。
- 全量改动仅限前端与前端测试，提交并推送至 `origin/feat/liquid-glass-skin`。
