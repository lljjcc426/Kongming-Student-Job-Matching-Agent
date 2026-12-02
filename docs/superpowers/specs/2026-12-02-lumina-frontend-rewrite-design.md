# 孔明职配前端全量重写与减负架构设计（基于 Lumina Liquid Glass）

- **日期**：2026-12-02
- **状态**：已定稿（完成 `/grill-me` 五轮边界确认及工程审校）
- **参照组件库**：`pythc/lumina-agent-ui`
- **目标仓库**：`lljjcc426/Kongming-Student-Job-Matching-Agent`

---

## 1. 已确认范围与边界

### 1.1 核心策略
1. **单主题极简高亮质感**：全面采用 `pythc/lumina-agent-ui` 的**纯浅色** Apple Liquid Glass 设计系统（不添加深色模式与主题切换开关），全站图标统一切换为 `lucide-react`，仅保留「孔明」品牌标志（`ProductAvatar` / `/brand/kongming-mark.svg`）。
2. **减负 ≠ 简陋**：清除 13,555 行冗余旧 CSS、`gsap` 重依赖与页面内重复堆砌的评分表/力导向图；用轻量 CSS spring、指针微倾（`--tilt-x`/`--tilt-y`）和光学玻璃高光重做高频体验（尤其是登录页动态能力展示）。
3. **保留全部业务闭环并完成瘦身**：
   - 登录认证与动态展示（重做视觉与交互，移除 `gsap` / `FloatingLines` / `TechBackground`）
   - 智能简历工作台（**普通解析模式** + **Overleaf LaTeX 模式**，保留并重做原文对照 PDF/OCR 画布）
   - 岗位推荐与 RAG 匹配（移除力导向网图 `CareerAbilityGraph` 与重复柱状图 `BarChart`，仅留核心结论、要求缺口、精简五维证据与 AI 改写）
   - 模拟面试（保留 `InterviewDots`、AI 语音输出 TTS 与用户语音转文字 STT、面试历史记录及长期记忆持久化；精简报告底部冗余公式与多块重复解释）
   - 成长规划（保留目标日期、核心汇总、阶段切换、任务清单及每条任务的证据打卡记录；裁掉底部臃肿推荐资源大面板与复杂适应说明墙）
   - AI 求职助手（参照 Lumina 对话气泡、思考动效与输入条重写，保留长期记忆与赞/踩反馈）
   - 管理员服务控制台 `/console`
4. **服务端真实 LaTeX 编译**：新增认证受保护的 `POST /api/latex/compile`（调用 `xelatex -no-shell-escape`），环境无 `xelatex` 时（HTTP `501`）自动降级前端轻量预览与 `.zip` / `@media print` 导出。

### 1.2 不改动的部分
- 保留 `server/` 下既有鉴权、账户记忆、岗位检索、OCR、TTS 与模型调用核心逻辑；
- 保留 `src/features/*`、`src/matchEngine.ts`、`src/jobParser.ts`、`src/modelParsers.ts`、`src/resumeCompleteness.ts`、`src/resumeOptimizer.ts` 计算内核（仅修补 `useResumeProcessing.ts` 中改字段清空已有 `modelJobs` 与 `textFromResumeFields` 遗漏 `name/targetRoles/summary` 的问题）。

---

## 2. 设计系统与组件层（`src/styles/` + `src/components/lumina/`）

### 2.1 依赖变更
- **安装**：`lucide-react`
- **卸载**：`gsap`（`CardSwapShowcase` 改用纯 CSS 与指针变量驱动，消除体积开销）

### 2.2 模块化浅色样式层（~1,800–2,200 行取代旧版 13,555 行）
1. `src/styles/lumina-tokens.css`：浅色 `:root` 变量（`--bg-canvas: #f2f4f8`、`--glass-bg`、`--glass-bg-elevated`、`--shadow-floating`、`--shadow-pill`、`--cta-bg`、`--irid-1..5`、`--ease-spring`）、`.lg-glass`、`.lg-spotlight`、`.lg-irid-shell`。
2. `src/styles/lumina-primitives.css`：`.ui-btn`（`primary`/`secondary`/`quiet`/`danger`）、`.ui-input-shell`、`.ui-seg-track` + `.ui-seg-thumb`、`.ui-badge`、`.ui-tag`、`.ui-dropzone`、`.ui-stepper`、`.ui-tree-box`、`.ui-backdrop`/`.ui-modal`、`.ui-toast-pill`、`.ui-table`。
3. `src/styles/kongming-app.css`：Auth 登录页、AppNav 玻璃侧边栏与 `<960px` 响应胶囊、工作台 6 页面栅格、A4/LaTeX 编辑工作区、`/console` 表格卡片以及 `@media print`。

### 2.3 基础组件 (`src/components/lumina/`)
- `useSpotlight.ts` & `useMotionCard.ts`
- `GlassPrimitives.tsx`：`GlassButton`、`GlassIconButton`、`GlassInput`、`GlassTextarea`、`SegmentedControl`、`StatusBadge`、`FileDropzone`、`GlassModal`
- `ToastProvider.tsx`（全站胶囊反馈提示）

---

## 3. 服务端 `/api/latex/compile`（`server/latexCore.js`）

- 挂载位置：`server/app.js` 中紧随 `authorizeRequest` 之后，并为 `/latex/compile` 配置 `express.json({ limit: "12mb" })`（允许 6 MB 内二进制资源 base64 膨胀）；同步将 `"/latex/compile"` 加入 `405` 方法兜底集合（`server/app.js`）和监控白名单（`server/operationsCore.js`）。
- 路径与资源校验：
  - 将 `\` 统一为 `/`，拒绝空路径、绝对路径、盘符、空字节、重复路径、`..` 越界、任意 `.` 开头隐藏段及 `-` 开头文件名；
  - 限制扩展名 `.tex .cls .sty .bib .bst .txt .md .png .jpg .jpeg .webp .pdf`、`files <= 80`、解码后（`utf8` 按 `Buffer.byteLength` 计算，`base64` 验格式并按解码字节计）总大小 `<= 6 MB`、`entry` 必须为存在的 `.tex` 文件。
- 编译器查找与隔离执行：
  - `process.env.XELATEX_BIN` -> `which xelatex` -> `/Users/cc/Library/TinyTeX/bin/universal-darwin/xelatex` 等常见安装路径；找不到时返回 `status: 501, { ok: false, available: false, error: "当前环境未配置 xelatex" }`（非抛异常，避免被全局处理器转成 500）。
  - 写入 `os.tmpdir()/kongming-tex-*`（先递归 `mkdir`），`spawn(bin, ["-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", "-output-directory=.", entry], { cwd: tmpDir, env: { ...process.env, TEXINPUTS: `${tmpDir}//:` }, windowsHide: true })`，`20_000ms` 超时先 `SIGTERM` 再 `SIGKILL` 清理并移除临时目录。
  - 返回：`200 { ok: true, available: true, pdfBase64, log }` 或 `422 { ok: false, available: true, error, log }`（提炼 `!` 与行号报错）。

---

## 4. 各模块减负与重写明细

1. **登录与展示 (`AuthLayout.tsx` + `CardSwapShowcase.tsx` + `IdentityDialog.tsx`)**
   - 保留左展示 / 右表单双区布局（窄屏自动退为单栏），完全用 Lumina `lg-glass` + `lg-irid-shell` + 3D 指针微倾重做 `CardSwapShowcase` 动态匹配演示卡组（去 `gsap` 与冗余线条动画）；保留登录、注册、恢复码保存、访客体验及账户弹窗完整逻辑与语义化选择器。
2. **导航壳层 (`AppNav.tsx`)**
   - 浅色磨砂玻璃侧栏：Kongming Logo、5 项核心导航（`简历工作台`、`岗位推荐`、`模拟面试`、`成长规划`、`AI 助手`）、管理员 `/console` 按钮、账号按钮、工作区保存态提示条（不放主题切换按钮）。
3. **简历工作台 (`ResumeStudioPage.tsx` + `OverleafWorkbench.tsx` + `ResumePdfPreview.tsx`)**
   - 修复 `AccountWorkspace.tsx` 数据流下发，并修补 `useResumeProcessing.updateResumeFields`（保留现有岗位与分析上下文，标记待重新生成，而非清空为 `idle`）。
   - `SegmentedControl` 切换「**普通解析模式**」与「**Overleaf LaTeX**」：
     - **普通模式**：4 步 `ResumePipelineStatus` + `FileDropzone`；左栏三子标签（`画像与完整度` [人物画像 + 6 维 SVG 雷达 + 跳转]、`编辑字段` [6 组干净输入框 + 可增删技能标签]、`原文对照` [保留并重做 `ResumePdfPreview` 画布 & OCR 坐标框高亮]）；右栏快速岗位匹配卡 + RAG/OCR 缺词一键写入技能（带撤销）+ 1 条可微调 AI 建议卡 + `"生成岗位推荐"`。
     - **Overleaf LaTeX 模式**：文件夹（`webkitdirectory`）与单文件上传 + `.ui-tree-box` 文件树 + 同步行号源码编辑器 + 接入 `/api/latex/compile` 真编译 PDF（`<object>` / `pdfjs-dist` 视图与直接下载 `.pdf`，无 TeX 时前端轻预览 + `@media print` 兜底）+ 下载 `.zip` / 发送 Overleaf ↗；工程文本按 `userId` 缓存于 `localStorage`。
4. **岗位推荐 (`MatchingWorkspacePage.tsx`)**
   - 彻底移除 `CareerAbilityGraph.tsx` 与重复的五维 `BarChart`。
   - 保留自定义 JD 折叠分析栏、RAG 岗位列表、选中岗位头部与官方投递链接、精简五维证据卡片 (`ScoreEvidencePanel`) 与核心要求匹配列表、模型深度解读 Markdown、优化总结复制/应用及报告下载。
5. **模拟面试 (`InterviewPage.tsx` + `InterviewAssessmentReport.tsx`)**
   - 保留 `InterviewDots` 粒子球、面试类型切换（综合/技术/HR）、对话消息流、TTS 语音输出 + STT 语音输入（重构状态与自动回退提示，消除卡顿或报错混淆）、`InterviewHistory` 历史复盘弹窗及 `InterviewExitDialog`。
   - `InterviewAssessmentReport` 精简：保留综合得分环、6 维雷达与维度卡片、优势/短板/改进建议、历史对比简览卡片、`基于短板生成成长计划` 与 `.md` 报告导出；裁撤冗长的计算公式文本墙、长串一致性条目展开和重复来源明细列表。
6. **成长规划 (`GrowthPlanPage.tsx`)**
   - 保留目标日期控件、当前实证分/预测分/进度汇总、阶段 `SegmentedControl` 切换、任务卡片与每条任务的证据提交/撤回记录及 `"重新计算实证分"`；移除底部大块学习资源面板、复杂动态适配解说墙与冗余边界声明卡。
7. **AI 助手 (`AssistantChatPanel.tsx` / `AIAssistantPage.tsx`)**
   - 按 `lumina-agent-ui` 重写消息气泡、思考呼吸状态条、快捷提问胶囊、玻璃输入框（集成语音转文字与发送）、长期记忆状态及清空确认、赞/踩纠错内联面板。
8. **管理员控制台 (`AdminConsolePage.tsx`)**
   - 保留 `/console` 权限校验与运行概览、调用记录、用户管理、操作审计 4 视图，用 Lumina 卡片与 `ui-table` 重写界面。

---

## 5. 待删除旧文件与同步校验项
- 删除旧文件：旧预览规格草稿 `2026-12-02-unified-resume-studio-design.md`、`src/styles.css`、`src/styles/auth.css`、`src/styles/console.css`、`src/styles/workspace.css`、`src/components/shared/KongmingIcons.tsx`、`src/components/shared/ContentPrimitives.tsx`、`src/components/home/FloatingLines.tsx`、`src/components/home/TechBackground.tsx`、`src/components/home/KongmingTitle.tsx`、`src/components/matching/CareerAbilityGraph.tsx`、`src/pages/TexWorkspace.tsx`、`src/pages/ResumeEditorPage.tsx`。
- 同步更新测试脚本：对齐 `scripts/verify-ui.cjs`、`scripts/verify-resume-editor.cjs`、`scripts/verify-workspace.cjs`、`scripts/verify-console-ui.cjs`（移除对 `CareerAbilityGraph`、成长页大资源面板、报告公式墙与旧版按钮文案的旧断言，补充双模式简历与 `/api/latex/compile` 检验），执行全量编译、接口与 Playwright 视觉验收后提交推送 `origin/main`。
