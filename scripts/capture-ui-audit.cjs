const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright");
const JSZip = require("jszip");

const ROOT = path.resolve(__dirname, "..");
const AUDIT_DIR = path.join(ROOT, "output", "verification", "ui-audit");

const VIEWS = [
  { id: "s01-auth-desktop", group: "S01", title: "登录与注册双栏页（桌面）", device: "1440×900", targetFocus: "AuthLayout + 4-K 联排 + 表单磨砂卡" },
  { id: "s01-auth-mobile", group: "S01", title: "登录与注册页（移动）", device: "390×844", targetFocus: "AuthLayout 移动端折叠与表单留白" },
  { id: "s02-assistant-home-desktop", group: "S02", title: "AI 助手空态首页（桌面）", device: "1440×900", targetFocus: "Hero K + 快捷按钮组 + 彩虹流光输入框" },
  { id: "s02-assistant-workshop-desktop", group: "S02", title: "K 小人形象与动效工坊（桌面）", device: "1440×900", targetFocus: "KCompanionPopover 玻璃纹理与色卡芯片" },
  { id: "s03-assistant-chat-desktop", group: "S03", title: "AI 对话流与运行流水线（桌面）", device: "1440×900", targetFocus: "对话气泡 + AgentRuntimeTimeline 步进卡 + Markdown" },
  { id: "s04-collab-review-desktop", group: "S04", title: "简历双审阅原文协作分栏（桌面）", device: "1440×900", targetFocus: "ResumeCollabPane 高光原文 + 审阅芯片 + 批注卡" },
  { id: "s04-collab-latex-desktop", group: "S04", title: "同区 LaTeX 工程编辑器（桌面）", device: "1440×900", targetFocus: "OverleafWorkbench 文件树 / 源码 / PDF 预览" },
  { id: "s04-collab-mobile", group: "S04", title: "简历协作分栏页签（移动）", device: "390×844", targetFocus: "移动端分段标签页与原文批注卡" },
  { id: "s05-resume-edit-desktop", group: "S05", title: "简历工作台 · 结构化整理（桌面）", device: "1440×900", targetFocus: "ResumeStudioPage 上传条 + 原件对照 + 表单面板" },
  { id: "s05-resume-profile-desktop", group: "S05", title: "简历工作台 · 画像与完整度（桌面）", device: "1440×900", targetFocus: "ResumeProfileAnalysis 评估卡与完整度条" },
  { id: "s06-jobs-matching-desktop", group: "S06", title: "岗位推荐与匹配证据解析（桌面）", device: "1440×900", targetFocus: "JobCard 列表 + JD 定向台 + ScoreEvidencePanel" },
  { id: "s06-jobs-matching-mobile", group: "S06", title: "岗位推荐与匹配解析（移动）", device: "390×844", targetFocus: "移动端岗位卡栈与证据折叠细节" },
  { id: "s07-interview-live-desktop", group: "S07", title: "模拟面试间进行中（桌面）", device: "1440×900", targetFocus: "K 面试官 + 声波点阵 + 题目对话 + 底部作答条" },
  { id: "s07-interview-exit-dialog-desktop", group: "S07", title: "结束面试确认弹窗（桌面）", device: "1440×900", targetFocus: "InterviewExitDialog 指标摘要与行动按钮" },
  { id: "s07-interview-report-desktop", group: "S07", title: "面试评估报告与成长对比（桌面）", device: "1440×900", targetFocus: "InterviewAssessmentReport + 维度对比卡" },
  { id: "s08-growth-plan-desktop", group: "S08", title: "成长规划与实证任务看板（桌面）", device: "1440×900", targetFocus: "GrowthPlanPage 指标概览 + 阶段卡 + 证据表单" },
  { id: "s08-growth-plan-mobile", group: "S08", title: "成长规划看板（移动）", device: "390×844", targetFocus: "移动端阶段条与任务卡片排版" },
  { id: "s09-identity-modal-desktop", group: "S09", title: "工作区内账号管理弹窗（桌面）", device: "1440×900", targetFocus: "IdentityDialog 已登录恢复码与切换卡" },
  { id: "s09-console-overview-desktop", group: "S09", title: "服务控制台 · 运行概览（桌面）", device: "1440×900", targetFocus: "AdminConsolePage 指标面板与状态分布" },
  { id: "s09-console-users-desktop", group: "S09", title: "服务控制台 · 用户管理（桌面）", device: "1440×900", targetFocus: "AdminConsolePage 数据表格与操作标签" },
  { id: "s09-console-audit-desktop", group: "S09", title: "服务控制台 · 操作审计（桌面）", device: "1440×900", targetFocus: "AdminConsolePage 审计流水表与分页条" },
  { id: "s09-console-mobile", group: "S09", title: "服务控制台（移动）", device: "390×844", targetFocus: "移动端导航抽屉按钮与卡片适配" },
];

const AUDIT_NOTES = {
  S01: {
    before: "卡片内 .portrait-brand 与 .auth-tabs-wrap 存在双重细灰硬横线；3D 笔记本描边使用深灰硬实线与像素阶梯投影；访客体验按钮高度与主按钮差异大；移动端卡片内边距偏紧。",
    after: "移除内部多余分割线；笔记本柔化为 1px 玻璃细边与弥散底影；统一按钮高度与 Primary 按钮上下缘；移动端卡片增加透气留白与左对齐轴线。",
  },
  S02: {
    before: "K 工坊内部 8 枚肤色卡与芯片为平框灰线、缺乏内高光选中态；琉璃光棱缩略格边缘与浅白底偏融；顶栏胶囊、静音按钮与左下角孤立绿点材质不统一。",
    after: "工坊舞台去硬框改内嵌微光边，选中使用 --glass-edge 浮起高光；顶栏右侧按钮与记忆徽标统一轻量玻璃基座；发送按钮禁用态改高对比柔雾蓝。",
  },
  S03: {
    before: "AgentRuntimeTimeline 使用未定义 --lg-mint 导致完成对勾呈灰黑色；Markdown 标题 h1–h3 与 ul 圆点被重置丢失层级；「孔明助手」在顶部与消息体重复；流水线卡置底且实白套框。",
    after: "补全 --lg-mint / --lg-emerald 语义绿与工具来源色阶；恢复 Markdown 标题与列表圆点；流水线前置为半透磨砂条并合并重复助手标签。",
  },
  S04: {
    before: "工具栏混杂原生 label 灰框按钮、GlassButton 与固定宽度输入框（移动端岗位名截断）；LaTeX 默认横向不换行导致源码右侧硬裁切，A4 预览呈直角旧框且技能/荣誉偶有重复。",
    after: "全行统一 GlassButton / 弹性目标岗位框；移动端精简头部并默认折叠已完成流水线，释放正文首屏；LaTeX 源码支持可读换行与柔和圆角玻璃纸张衬底。",
  },
  S05: {
    before: "页面覆盖实底白画布遮蔽渐变景深；完整度 57% 时 0 分与 47 分维度仍误标绿色对勾；就绪态流水线与状态条压低首屏，底部字段与获奖卡片被裁切。",
    after: "恢复半透分层画布与玻璃输入域；按分数区间区分完整度图标与进度条语义色阶；就绪态流水线默认收起以完整释放核心表单首屏；加深浅绿标签文本对比度。",
  },
  S06: {
    before: "移动端顶栏「模型增强分析」右侧裁切、推荐列表卡片半截腰斩；右栏实底压平与左侧清单硬割裂；JD 文本框平框与 WebGL 输入胶囊断层；综合匹配方块圆角偏小。",
    after: "修复移动端顶栏自动换行与单列折叠滚动；右栏透明透景搭配半透磨砂证据卡与 --field 文本域；左侧岗位卡改为独立圆角浮岛胶囊；统一评分色阶与全页按钮。",
  },
  S07: {
    before: ".composer-irid-wrap.is-active 虹彩背景直接模糊透进输入框内；分段模式禁用时整组降透明度发灰；评估报告白底套白框且 26 分低分徽章误用积极蓝色；弹窗指标卡直角偏硬。",
    after: "用 mask-composite 将虹彩严格隔离为外框 2px 描边；保持锁定态选中胶囊清晰对比；报告分级设色并控制综述行宽；精修退出确认弹窗内部卡片与按钮体量。",
  },
  S08: {
    before: "移动端顶栏「重新计算实证分」被右侧裁切，KPI 四格竖排占半屏；任务卡内混排原生文本域、重阴影 WebGL 输入框与按钮；KPI 横条为硬线白框表格感且「优先/重要」同色。",
    after: "修复移动端顶栏折行并恢复 KPI 2×2 网格；统一卡片内输入域、顶部日期选择器与浮岛 KPI 卡的玻璃材质与进度条锚点；区分「优先/重要」标签色阶。",
  },
  S09: {
    before: "工作区内账号管理弹窗退化为实心白盒，背景遮罩无模糊；控制台概览小格无边界、表格混用重阴影胶囊与扁平标签；成功率 84% 缺风险色；底部主机配置在 1440×900 略遭底缘腰斩。",
    after: "恢复账号弹窗磨砂模态与模糊遮罩；控制台卡片、小格与原生下拉统一玻璃层与高光边；收敛表内操作胶囊投影避免压线，补充风险色标并微调首屏紧凑度。",
  },
};

function parseArgs(argv) {
  let stage = "before";
  let only = null;
  let htmlOnly = false;
  for (const arg of argv.slice(2)) {
    if (arg === "--html-only") htmlOnly = true;
    if (arg.startsWith("--stage=")) stage = arg.slice("--stage=".length);
    if (arg.startsWith("--only=")) only = new Set(arg.slice("--only=".length).split(",").map((s) => s.trim().toUpperCase()).filter(Boolean));
  }
  if (!["before", "after"].includes(stage)) {
    throw new Error(`Invalid --stage=${stage}; expected before or after.`);
  }
  return { stage, only, htmlOnly };
}

function dateAfterDays(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function buildDocxBuffer(lines) {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const paragraphs = lines.map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join("");
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

const MOCK_JOBS = [
  ["ux-research-intern", "用户研究实习生", "用户研究", "实习"],
  ["psychometric-product-intern", "心理测评产品实习生", "产品", "实习"],
  ["campus-research-assistant", "校园调研助理", "研究", "实习"],
  ["content-research-intern", "内容洞察实习生", "内容策略", "实习"],
  ["hr-data-intern", "人才数据分析实习生", "HR 数据", "实习"],
  ["user-operations-intern", "用户运营实习生", "用户运营", "实习"],
].map(([id, title, track, level], index) => ({
  id,
  title,
  track,
  city: index % 2 === 0 ? "北京" : "上海",
  level,
  companyScenario: "结合心理学调研、问卷建模与产品洞察的学生实习岗位",
  summary: `${title}适合具备定性访谈、SPSS 数据分析与研究沉淀能力的候选人。`,
  responsibilities: ["梳理研究问题并设计访谈大纲", "执行问卷回收与交叉分析", "输出产品体验改进结论"],
  requirements: ["心理学或相关专业在读", "具备用户访谈或问卷调研经历", "逻辑清晰、善于提炼可验证结论"],
  bonus: ["SPSS", "R / Python", "校园研究项目"],
  keywords: ["SPSS", "用户访谈", "问卷设计", "数据分析", "心理学"],
  priority: index < 2 ? "高" : "中",
  applicationLinks: [
    { company: "字节跳动校招", url: "https://jobs.bytedance.com/", note: "官方校招" },
    { company: "美团招聘", url: "https://zhaopin.meituan.com/", note: "官方校招" },
  ],
}));

const MOCK_KNOWLEDGE_JOBS = MOCK_JOBS.map((job, index) => ({
  id: `official-${job.id}`,
  source: index === 5 ? "meituan" : "bytedance",
  source_name: index === 5 ? "美团" : "字节跳动",
  source_job_id: `audit-${index + 1}`,
  source_url: index === 5 ? "https://zhaopin.meituan.com/web/position" : "https://jobs.bytedance.com/campus/position/7664535650662123829/detail",
  company_name: index === 5 ? "美团" : "字节跳动",
  title: job.title,
  recruitment_type: "实习",
  employment_type: "实习",
  city: job.city,
  department: "",
  job_family: job.track,
  responsibilities: job.responsibilities,
  requirements: job.requirements,
  preferred_qualifications: job.bonus,
  skills: job.keywords,
  education_requirement: "本科及以上学历在读",
  experience_requirement: "具备项目或实习研究经验",
  published_at: "",
  refreshed_at: "",
  expires_at: "",
  last_verified_at: "2026-12-01T00:00:00.000Z",
  status: "active",
  retrieval: {
    score: Number((0.96 - index * 0.07).toFixed(2)),
    confidence: Number((0.91 - index * 0.05).toFixed(2)),
    denseScore: Number((0.84 - index * 0.04).toFixed(2)),
    lexicalScore: Number((8.2 - index * 0.5).toFixed(2)),
    denseRank: index + 1,
    lexicalRank: index + 1,
    rerankScore: null,
    rerankRank: null,
    matchedTerms: ["心理学", "访谈", "数据分析"],
    matchedSections: ["overview", "requirements"],
  },
}));

async function collectTelemetry(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const viewportWidth = doc.clientWidth;
    const viewportHeight = doc.clientHeight;
    const horizontalOverflow = doc.scrollWidth > viewportWidth + 1;
    let glassBlurCount = 0;
    let borderBoxCount = 0;
    const radii = new Set();
    for (const el of document.querySelectorAll("section, article, form, dialog, aside, table, .ui-btn, .ui-modal, .composer-shell, .job-card")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.backdropFilter && style.backdropFilter !== "none") glassBlurCount += 1;
      if (parseFloat(style.borderTopWidth) > 0) borderBoxCount += 1;
      if (style.borderRadius && style.borderRadius !== "0px") radii.add(style.borderRadius);
    }
    return {
      viewport: `${viewportWidth}×${viewportHeight}`,
      horizontalOverflow,
      glassBlurCount,
      borderBoxCount,
      distinctRadiiCount: radii.size,
    };
  });
}

function buildCompareHtml(manifest) {
  const groups = ["ALL", "S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08", "S09"];
  const cardsHtml = VIEWS.map((v) => {
    const beforeMeta = manifest.before?.[v.id];
    const afterMeta = manifest.after?.[v.id];
    const beforeBadges = beforeMeta
      ? `<span>${beforeMeta.viewport}</span><span>毛玻璃节点 ${beforeMeta.glassBlurCount}</span><span>圆角种类 ${beforeMeta.distinctRadiiCount}</span>${beforeMeta.horizontalOverflow ? '<span class="warn">横向溢出</span>' : '<span class="ok">无溢出</span>'}`
      : "<span>未采样</span>";
    const afterBadges = afterMeta
      ? `<span>${afterMeta.viewport}</span><span>毛玻璃节点 ${afterMeta.glassBlurCount}</span><span>圆角种类 ${afterMeta.distinctRadiiCount}</span>${afterMeta.horizontalOverflow ? '<span class="warn">横向溢出</span>' : '<span class="ok">无溢出</span>'}`
      : '<span class="pending">待完成本模块优化</span>';

    const note = AUDIT_NOTES[v.group];
    return `
      <article class="compare-card" data-group="${v.group}">
        <header class="card-head">
          <div>
            <span class="group-tag">${v.group}</span>
            <strong>${v.title}</strong>
            <small>${v.targetFocus} · ${v.device}</small>
          </div>
          <div class="id-badge">${v.id}</div>
        </header>
        ${note ? `<div class="audit-notes"><div><b>Before 实测问题：</b>${note.before}</div><div><b>After 质感目标：</b>${note.after}</div></div>` : ""}
        <div class="compare-grid">
          <div class="slot slot-before">
            <div class="slot-head">
              <span>Before（当前基线）</span>
              <div class="telemetry">${beforeBadges}</div>
            </div>
            <button type="button" class="img-wrap" data-src="before/${v.id}.png" data-title="Before · ${v.title}">
              <img src="before/${v.id}.png" loading="lazy" alt="Before ${v.title}" onerror="this.parentElement.classList.add('is-missing')" />
              <span class="missing-tip">尚未截取 Before 基线</span>
            </button>
          </div>
          <div class="slot slot-after">
            <div class="slot-head">
              <span>After（质感优化后）</span>
              <div class="telemetry">${afterBadges}</div>
            </div>
            <button type="button" class="img-wrap" data-src="after/${v.id}.png" data-title="After · ${v.title}">
              <img src="after/${v.id}.png" loading="lazy" alt="After ${v.title}" onerror="this.parentElement.classList.add('is-missing')" />
              <span class="missing-tip">当前展示 Before 基线对比中，待逐项优化此页面后生成 After 截图</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }).join("\n");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>孔明职配前端 UI 质感逐项优化预览对比</title>
  <style>
    :root {
      color-scheme: light;
      --bg: linear-gradient(135deg, #e1efff 0%, #f7faff 48%, #e9f6f2 100%);
      --card: rgba(255, 255, 255, 0.78);
      --rim: rgba(24, 58, 98, 0.12);
      --ink: #132033;
      --muted: #566a80;
      --accent: #0a6fe8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 28px 60px;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
      background: var(--bg) fixed;
      color: var(--ink);
    }
    .topbar {
      position: sticky;
      top: 12px;
      z-index: 20;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 18px;
      margin-bottom: 20px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.86);
      backdrop-filter: blur(18px) saturate(1.5);
      border: 1px solid rgba(255, 255, 255, 0.9);
      box-shadow: inset 0 1px 1px #fff, 0 12px 32px -12px rgba(20, 48, 82, 0.16);
    }
    .topbar h1 { margin: 0; font-size: 18px; font-weight: 680; }
    .topbar p { margin: 2px 0 0; font-size: 12.5px; color: var(--muted); }
    .controls { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .pill {
      height: 30px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid var(--rim);
      background: rgba(255, 255, 255, 0.8);
      color: var(--ink);
      font-size: 12px;
      font-weight: 560;
      cursor: pointer;
    }
    .pill.active {
      background: #0a6fe8;
      border-color: #0a6fe8;
      color: #fff;
    }
    .grid { display: flex; flex-direction: column; gap: 20px; }
    .compare-card {
      padding: 16px 18px 18px;
      border-radius: 22px;
      background: var(--card);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.9);
      box-shadow: inset 0 1px 1px #fff, 0 12px 30px -14px rgba(15, 23, 42, 0.14);
    }
    .compare-card.hidden { display: none; }
    .card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; }
    .audit-notes {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 12px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.62);
      border: 1px solid var(--rim);
      font-size: 12px;
      line-height: 1.55;
      color: var(--muted);
    }
    .audit-notes b { color: var(--ink); }
    @media (max-width: 960px) { .audit-notes { grid-template-columns: 1fr; } }
    .group-tag {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e2f0ff;
      color: #0a6fe8;
      font-size: 11.5px;
      font-weight: 700;
      margin-right: 8px;
    }
    .card-head small { display: block; margin-top: 3px; font-size: 12px; color: var(--muted); }
    .id-badge { font-family: ui-monospace, monospace; font-size: 11.5px; color: var(--muted); }
    .compare-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    body.only-before .slot-after { display: none; }
    body.only-before .compare-grid { grid-template-columns: 1fr; }
    body.only-after .slot-before { display: none; }
    body.only-after .compare-grid { grid-template-columns: 1fr; }
    @media (max-width: 960px) { .compare-grid { grid-template-columns: 1fr; } }
    .slot {
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.72);
      border: 1px solid var(--rim);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .slot-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 12px; font-weight: 600; }
    .telemetry { display: flex; flex-wrap: wrap; gap: 5px; font-weight: 500; }
    .telemetry span {
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.05);
      color: var(--muted);
      font-size: 11px;
    }
    .telemetry span.ok { background: rgba(16, 185, 129, 0.12); color: #047857; }
    .telemetry span.warn { background: rgba(225, 29, 72, 0.12); color: #be123c; }
    .telemetry span.pending { background: rgba(245, 158, 11, 0.14); color: #b45309; }
    .img-wrap {
      position: relative;
      border: 1px solid rgba(24, 58, 98, 0.1);
      border-radius: 12px;
      background: #f2f6fb;
      padding: 0;
      overflow: hidden;
      cursor: zoom-in;
      min-height: 220px;
      display: grid;
      place-items: center;
    }
    .img-wrap img { width: 100%; height: auto; display: block; object-fit: contain; max-height: 540px; }
    .img-wrap.is-missing img { display: none; }
    .missing-tip { display: none; font-size: 12.5px; color: var(--muted); padding: 24px; text-align: center; }
    .img-wrap.is-missing .missing-tip { display: block; }
    .lightbox {
      position: fixed;
      inset: 0;
      z-index: 99;
      background: rgba(15, 23, 42, 0.72);
      backdrop-filter: blur(6px);
      display: none;
      place-items: center;
      padding: 28px;
    }
    .lightbox.open { display: grid; }
    .lightbox-box { max-width: 94vw; max-height: 92vh; background: #fff; border-radius: 16px; padding: 10px; box-shadow: 0 24px 60px rgba(0,0,0,.35); }
    .lightbox-box img { max-width: 90vw; max-height: 82vh; display: block; border-radius: 10px; }
    .lightbox-bar { display: flex; justify-content: space-between; align-items: center; padding: 6px 4px 8px; font-size: 13px; font-weight: 600; }
  </style>
</head>
<body>
  <header class="topbar">
    <div>
      <h1>全站前端 UI 质感预览对比看板（S01–S09 共 ${VIEWS.length} 视图）</h1>
      <p>基线生成时间：${manifest.generatedAt} · 分组逐页审计与 Before / After 实时对照</p>
    </div>
    <div class="controls" id="modeControls">
      <button type="button" class="pill active" data-mode="both">Before / After 并排</button>
      <button type="button" class="pill" data-mode="only-before">仅看 Before 基线</button>
      <button type="button" class="pill" data-mode="only-after">仅看 After 结果</button>
    </div>
    <div class="controls" id="groupControls">
      ${groups.map((g, i) => `<button type="button" class="pill ${i === 0 ? "active" : ""}" data-group="${g}">${g === "ALL" ? "全部 22 视图" : g}</button>`).join("")}
    </div>
  </header>
  <main class="grid">${cardsHtml}</main>
  <div class="lightbox" id="lightbox">
    <div class="lightbox-box">
      <div class="lightbox-bar"><span id="lbTitle"></span><button type="button" class="pill" id="lbClose">关闭</button></div>
      <img id="lbImg" alt="" />
    </div>
  </div>
  <script>
    const groupButtons = document.querySelectorAll('#groupControls button');
    const modeButtons = document.querySelectorAll('#modeControls button');
    const cards = document.querySelectorAll('.compare-card');
    groupButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        groupButtons.forEach((b) => b.classList.toggle('active', b === btn));
        const g = btn.dataset.group;
        cards.forEach((c) => c.classList.toggle('hidden', g !== 'ALL' && c.dataset.group !== g));
      });
    });
    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
        document.body.classList.remove('only-before', 'only-after');
        if (btn.dataset.mode !== 'both') document.body.classList.add(btn.dataset.mode);
      });
    });
    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lbImg');
    const lbTitle = document.getElementById('lbTitle');
    document.querySelectorAll('.img-wrap').forEach((wrap) => {
      wrap.addEventListener('click', () => {
        if (wrap.classList.contains('is-missing')) return;
        lbImg.src = wrap.dataset.src;
        lbTitle.textContent = wrap.dataset.title;
        lb.classList.add('open');
      });
    });
    document.getElementById('lbClose').addEventListener('click', () => lb.classList.remove('open'));
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.classList.remove('open'); });
  </script>
</body>
</html>`;
}

async function main() {
  const { stage, only, htmlOnly } = parseArgs(process.argv);
  await fsp.mkdir(AUDIT_DIR, { recursive: true });
  const manifestPath = path.join(AUDIT_DIR, "audit-manifest.json");
  let manifest = { generatedAt: new Date().toISOString(), before: {}, after: {} };
  if (fs.existsSync(manifestPath)) {
    try {
      manifest = { ...manifest, ...JSON.parse(await fsp.readFile(manifestPath, "utf8")) };
    } catch {}
  }
  if (htmlOnly) {
    await fsp.writeFile(path.join(AUDIT_DIR, "preview-compare.html"), buildCompareHtml(manifest));
    console.log(JSON.stringify({ ok: true, htmlOnly: true, compareHtml: path.join(AUDIT_DIR, "preview-compare.html") }, null, 2));
    return;
  }
  const stageDir = path.join(AUDIT_DIR, stage);
  await fsp.mkdir(stageDir, { recursive: true });

  const dbDir = await fsp.mkdtemp(path.join(os.tmpdir(), "kongming-ui-audit-"));
  const env = {
    ...process.env,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "0",
    AGENT_MEMORY_DB_PATH: path.join(dbDir, "memory.sqlite3"),
    JOB_RAG_DATA_PATH: "",
  };
  const server = spawn(process.execPath, ["server/index.js"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("审计服务启动超时")), 15_000);
      server.stdout.on("data", (chunk) => {
        const m = String(chunk).match(/listening on (http:\/\/[^\s]+)/);
        if (m) {
          clearTimeout(timeout);
          resolve(m[1]);
        }
      });
      server.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`审计服务退出：${code}`));
      });
    });

    const register = async (nickname) => {
      const res = await fetch(`${base}/api/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register", nickname, password: "audit-test-password-2026" }),
      });
      assert.equal(res.status, 200);
    };
    await register("审计管理员");
    await register("审计示例用户");
    execFileSync(process.execPath, ["scripts/manage-account.mjs", "--nickname", "审计管理员", "--role", "admin"], {
      cwd: ROOT,
      env,
      stdio: "pipe",
    });

    browser = await chromium.launch({ channel: "chrome", headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await context.addInitScript(() => {
      class MockUtterance {
        constructor(text) { this.text = text; this.onend = null; this.onerror = null; }
      }
      Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: MockUtterance });
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: { getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend?.(), 0); } },
      });
    });

    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const shouldRun = (group) => !only || only.has(group);
    const snap = async (id, options = {}) => {
      await page.waitForTimeout(options.waitMs ?? 240);
      const file = path.join(stageDir, `${id}.png`);
      if (options.expandScroll) {
        await page.evaluate(() => {
          const saved = [];
          const seen = new Set();
          const touch = (el) => {
            if (!el || !(el instanceof HTMLElement) || seen.has(el)) return;
            seen.add(el);
            saved.push([el, el.getAttribute("style")]);
            el.style.setProperty("height", "auto", "important");
            el.style.setProperty("max-height", "none", "important");
            el.style.setProperty("min-height", "0", "important");
            el.style.setProperty("overflow", "visible", "important");
            el.style.setProperty("overflow-y", "visible", "important");
          };
          touch(document.documentElement);
          touch(document.body);
          document.querySelectorAll("*").forEach((el) => {
            if (!(el instanceof HTMLElement)) return;
            const cs = getComputedStyle(el);
            if (
              el.scrollHeight > el.clientHeight + 4 ||
              cs.overflowY === "auto" ||
              cs.overflowY === "scroll" ||
              (cs.overflow === "hidden" && el.scrollHeight > el.clientHeight) ||
              el.classList.contains("chat-shell") ||
              el.classList.contains("chat-main") ||
              el.classList.contains("workspace-stage")
            ) {
              let cur = el;
              while (cur && cur !== document.documentElement) {
                touch(cur);
                cur = cur.parentElement;
              }
            }
          });
          window.__auditSavedStyles = saved;
        });
        await page.waitForTimeout(80);
      }
      try {
        await page.screenshot({ path: file, fullPage: Boolean(options.fullPage) });
      } finally {
        if (options.expandScroll) {
          await page.evaluate(() => {
            const saved = window.__auditSavedStyles || [];
            for (const [el, prev] of saved) {
              if (prev === null) el.removeAttribute("style");
              else el.setAttribute("style", prev);
            }
            delete window.__auditSavedStyles;
          });
          await page.waitForTimeout(40);
        }
      }
      manifest[stage][id] = await collectTelemetry(page);
      console.log(`[${stage}] captured ${id}`);
    };

    const resumeText = [
      "姓名：陈雨",
      "华东师范大学 心理学 本科（GPA 3.8/4.0）",
      "求职意向：用户研究实习生 / 心理测评产品实习生",
      "项目经历：主导大学生压力与睡眠质量调查项目，使用 SPSS 分析 286 份有效问卷，沉淀 3 项产品优化方案。",
      "校园经历：担任心理协会活动负责人，策划并落地 6 场心理健康主题沙龙。",
      "专业技能：SPSS、问卷设计、用户访谈、数据分析、Axure。",
    ].join("\n");

    let interviewTurn = 0;
    await page.route("**/api/jobs/search", async (route) => {
      if (route.request().method() === "GET") {
        return route.fulfill({ json: { ok: true, ready: true, stale: false } });
      }
      const body = route.request().postDataJSON();
      return route.fulfill({
        json: {
          ok: true,
          query: body.query,
          queries: [body.query, ...(body.queries || [])],
          queryCount: 1 + (body.queries || []).length,
          topK: body.topK,
          totalCandidates: MOCK_KNOWLEDGE_JOBS.length,
          elapsedMs: 4.1,
          indexVersion: "ui-audit-v1",
          results: MOCK_KNOWLEDGE_JOBS,
        },
      });
    });

    await page.route("**/api/ark", async (route) => {
      const body = route.request().postDataJSON();
      if (body.task === "resume-structure") {
        return route.fulfill({
          json: {
            ok: true,
            model: "audit-mock",
            content: JSON.stringify({
              name: "陈雨",
              education: ["华东师范大学 心理学 本科（GPA 3.8/4.0）"],
              internships: ["在心理咨询中心担任研究助理，整理 120 份来访记录并辅助团体访谈复盘。"],
              projects: ["主导大学生压力与睡眠质量调查项目，使用 SPSS 分析 286 份有效问卷，沉淀 3 项产品优化方案。"],
              campus: ["担任心理协会活动负责人，策划并落地 6 场心理健康主题沙龙。"],
              honors: ["校级优秀学生干部", "心理统计课程优秀研究项目"],
              skills: ["SPSS", "问卷设计", "用户访谈", "数据分析", "Axure"],
              targetRoles: ["用户研究实习生", "心理测评产品实习生"],
              summary: "心理学背景，具备定性访谈、问卷建模与 SPSS 数据分析经验，能围绕用户行为提炼可落地产品洞察。",
            }),
          },
        });
      }
      if (body.task === "job-recommendations") {
        return route.fulfill({ json: { ok: true, model: "audit-mock", content: JSON.stringify(MOCK_JOBS) } });
      }
      if (body.task === "jd-analysis") {
        return route.fulfill({
          json: {
            ok: true,
            model: "audit-mock",
            content: JSON.stringify({
              title: "用户研究实习生",
              priority: "高",
              track: "用户研究",
              city: "上海",
              level: "实习",
              summary: "负责定性用户访谈、定量问卷设计与体验改进建议输出。",
              conclusion: "与心理学、访谈及 SPSS 数据分析经历高度匹配。",
              strengths: ["心理学专业背景扎实", "具备 286 份问卷数据分析经验"],
              risks: ["缺少商业产品上线后跟踪指标"],
              actions: ["补充研究建议采纳后的转化或留存提升数据"],
              keywords: ["用户访谈", "问卷研究", "SPSS", "体验优化"],
              responsibilities: ["独立执行 1v1 用户访谈", "完成问卷设计与信效度检验", "输出专题研究报告"],
              requirements: ["心理学/设计/人机交互等相关专业", "熟悉定性与定量研究方法"],
              bonus: ["SPSS", "大型平台实习经历"],
              applicationLinks: [],
            }),
          },
        });
      }
      if (body.task === "resume-review") {
        const text = String(body.resumeText || "");
        const makeSpan = (needle) => {
          const idx = text.indexOf(needle);
          if (idx >= 0) return { start: idx, end: idx + needle.length, quote: text.slice(idx, idx + needle.length) };
          return { start: 0, end: Math.min(12, text.length), quote: text.slice(0, Math.min(12, text.length)) };
        };
        if (body.reviewer === "evidence") {
          return route.fulfill({
            json: {
              ok: true,
              reviewer: "evidence",
              annotations: [{
                ...makeSpan("使用 SPSS 分析 286 份有效问卷"),
                comment: "具备明确工具与样本量，建议补充问卷回收率及产品优化前后效果对照。",
                suggestion: "使用 SPSS 分析 286 份有效问卷（回收率 92%），推动产品引导流程优化使完成率提升 18%",
                reviewer: "evidence",
              }],
              content: "实证审阅完成：已定位量化亮点并补充对比指标建议。",
            },
          });
        }
        return route.fulfill({
          json: {
            ok: true,
            reviewer: "expression",
            annotations: [{
              ...makeSpan("策划并落地 6 场心理健康主题沙龙"),
              comment: "动词表现良好，可补充单场平均参与人数与满意度评分以提升说服力。",
              suggestion: "统筹策划并落地 6 场心理健康主题沙龙，累计覆盖 320 人次，活动满意度 4.8/5.0",
              reviewer: "expression",
            }],
            content: "表达审阅完成：建议强化活动覆盖面与反馈分数。",
          },
        });
      }
      if (body.task === "career-chat") {
        if (body.userMessage?.includes("面试官")) {
          interviewTurn += 1;
          return route.fulfill({
            json: {
              ok: true,
              model: "audit-mock",
              content: interviewTurn === 1
                ? "请结合你在大学生压力与睡眠调查中的经历，说明你如何设定样本筛选条件并验证研究结论的可靠性？"
                : "如果业务方质疑问卷样本偏差，你会用什么补充研究方法交叉验证？",
            },
          });
        }
        return route.fulfill({
          json: {
            ok: true,
            model: "audit-mock",
            content: "### 简历优先优化方向\n\n1. **补齐结果指标**：在 286 份问卷研究后补充产品落地成效或采纳率。\n2. **对齐目标岗位**：突出“访谈大纲设计 -> 洞察沉淀 -> 方案验证”完整闭环。",
            toolTrace: [
              { id: "trace-resume", name: "analyze_resume_evidence", label: "提取简历实证片段", status: "done", durationMs: 185, outputSummary: "识别 2 条可量化调研证据" },
              { id: "trace-jobs", name: "match_job_knowledge", label: "检索用户研究能力基线", status: "done", durationMs: 240, outputSummary: "命中 6 个对口校招实习岗位" },
            ],
          },
        });
      }
      return route.fulfill({ json: { ok: true, model: "audit-mock", content: "已完成模型评估说明。" } });
    });

    // S01: 登录页
    await page.goto(base, { waitUntil: "networkidle" });
    await page.locator(".auth-page").waitFor();
    await page.waitForTimeout(400);
    if (shouldRun("S01")) {
      await snap("s01-auth-desktop");
      await page.setViewportSize({ width: 390, height: 844 });
      await snap("s01-auth-mobile");
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    // 登录普通用户
    await page.locator('.identity-dialog input[autocomplete="username"]').fill("审计示例用户");
    await page.locator('.identity-dialog input[type="password"]').fill("audit-test-password-2026");
    await page.getByRole("button", { name: "登录", exact: true }).click();
    await page.locator(".app-nav").waitFor();

    // S02: AI 助手首页 & K 形象工坊
    await page.locator(".ai-assistant-page .k-character").waitFor();
    if (shouldRun("S02")) {
      await snap("s02-assistant-home-desktop", { waitMs: 320 });
      await page.getByRole("button", { name: "定制 K 小人样式与动效" }).click();
      const popover = page.getByTestId("k-companion-popover");
      await popover.waitFor({ state: "visible" });
      await popover.getByRole("button", { name: /琉璃光棱/ }).click();
      await snap("s02-assistant-workshop-desktop", { waitMs: 260 });
      await page.keyboard.press("Escape");
      await popover.waitFor({ state: "hidden" });
    }

    // S03: 对话流 + 运行流水线 + 展开步骤明细
    if (shouldRun("S03") || shouldRun("S04")) {
      await page.locator("textarea[aria-label='AI 助手输入']").fill("结合我的当前简历，我应该优先补齐哪两类经历证据？");
      await page.getByRole("button", { name: "发送", exact: true }).click();
      await page.getByText("简历优先优化方向").waitFor();
      const timeline = page.locator('.assistant-chat-panel [data-testid="agent-runtime-timeline"][data-run-scope="assistant"]');
      await timeline.waitFor({ state: "visible" });
      await timeline.locator(".runtime-step-row").first().click();
      if (shouldRun("S03")) {
        await snap("s03-assistant-chat-desktop", { waitMs: 280 });
      }
    }

    // S04: 简历双审阅协作 & 同区 LaTeX 编辑器 + 移动端
    const docxPath = path.join(dbDir, "audit-resume.docx");
    await fsp.writeFile(docxPath, await buildDocxBuffer(resumeText.split("\n")));
    if (shouldRun("S04") || shouldRun("S05") || shouldRun("S06") || shouldRun("S07") || shouldRun("S08")) {
      await page.locator("input[aria-label='选择简历文件']").setInputFiles(docxPath);
      await page.locator(".assistant-collab-pane mark.collab-highlight").first().waitFor({ timeout: 10_000 });
      await page.locator('.reviewer-progress-chip[data-reviewer="evidence"].is-done').waitFor();
      await page.locator('.reviewer-progress-chip[data-reviewer="expression"].is-done').waitFor();
      if (shouldRun("S04")) {
        await snap("s04-collab-review-desktop", { waitMs: 280 });
        await page.locator(".assistant-collab-pane").getByRole("tab", { name: "LaTeX 编译", exact: true }).click();
        await page.locator(".assistant-collab-pane .overleaf-workbench").waitFor();
        await snap("s04-collab-latex-desktop", { waitMs: 600 });
        await page.locator(".assistant-collab-pane").getByRole("tab", { name: "原文批注", exact: true }).click();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator(".assistant-mobile-tabs").getByRole("tab", { name: /原文批注/ }).click();
        await page.locator(".assistant-collab-pane mark.collab-highlight").first().waitFor();
        await snap("s04-collab-mobile", { waitMs: 260 });
        await page.setViewportSize({ width: 1440, height: 900 });
      }
    }

    const nav = (label) => page.getByRole("button", { name: label, exact: true });

    // S05: 简历工作台
    if (shouldRun("S05")) {
      await nav("简历工作台").click();
      await page.locator(".resume-editor-upload-control").waitFor();
      await snap("s05-resume-edit-desktop", { waitMs: 280 });
      await page.getByRole("tab", { name: "画像与完整度", exact: true }).click();
      await page.locator(".student-portrait-card").waitFor();
      await snap("s05-resume-profile-desktop", { waitMs: 280 });
    }

    // S06: 岗位推荐与匹配证据
    if (shouldRun("S06")) {
      await nav("岗位推荐").click();
      await page.waitForFunction(() => document.querySelectorAll(".job-card").length >= 6);
      await page.locator("[data-testid='score-evidence-panel']").waitFor();
      await snap("s06-jobs-matching-desktop", { waitMs: 280 });
      await page.setViewportSize({ width: 390, height: 844 });
      await snap("s06-jobs-matching-mobile", { waitMs: 260 });
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    // S07: 模拟面试 + 退出弹窗 + 报告对比
    if (shouldRun("S07") || shouldRun("S08")) {
      await nav("模拟面试").click();
      await page.getByLabel("模拟面试回答").waitFor();
      await page.evaluate(async () => {
        await fetch("/api/memory", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            action: "save-interview",
            interview: {
              interviewId: "audit-prior-interview",
              jobId: "ux-research-intern",
              jobTitle: "用户研究实习生",
              interviewType: "综合面",
              report: {
                modelTrack: "product",
                reportKind: "stage",
                overallScore: 68,
                confidenceScore: 71,
                coverageScore: 60,
                integrityEvaluation: { score: 94 },
                evidenceStats: { answerCount: 5, substantiveAnswers: 4, starEvidence: 3, quantifiedEvidence: 2 },
                summary: "具备研究基础，样本误差分析与业务指标落地仍需补充。",
                dimensionReports: [
                  { id: "user-insight", name: "用户与问题洞察", weight: 25, score: 74, confidence: 76, status: "strong", attempts: 2, evidenceCount: 2 },
                  { id: "requirement-priority", name: "需求分析与优先级", weight: 25, score: 58, confidence: 62, status: "insufficient", attempts: 1, evidenceCount: 1 },
                ],
              },
            },
          }),
        });
      });
      await page.getByRole("button", { name: "开始面试", exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll(".interview-dialogue article.interviewer:not(.pending)").length >= 2);
      if (shouldRun("S07")) {
        await snap("s07-interview-live-desktop", { waitMs: 260 });
      }
      await page.getByLabel("模拟面试回答").fill("我在校园调研中按年级和作息分层抽样，回收 286 份有效问卷并做信效度检验。");
      await page.getByRole("button", { name: "发送", exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll(".interview-dialogue article.interviewer:not(.pending)").length >= 3);
      await page.getByRole("button", { name: "结束面试", exact: true }).click();
      await page.locator("[data-testid='interview-exit-dialog']").waitFor({ state: "visible" });
      if (shouldRun("S07")) {
        await snap("s07-interview-exit-dialog-desktop", { waitMs: 220 });
      }
      await page.getByRole("button", { name: "生成阶段性报告", exact: true }).click();
      await page.getByRole("button", { name: "基于短板生成成长计划", exact: true }).waitFor();
      if (shouldRun("S07")) {
        await snap("s07-interview-report-desktop", { waitMs: 260, fullPage: true, expandScroll: true });
      }

      // S08: 成长规划
      if (shouldRun("S08")) {
        await page.getByRole("button", { name: "基于短板生成成长计划", exact: true }).click();
        await page.locator(".growth-plan-page").waitFor();
        await page.locator('.growth-target-controls input[type="date"]').fill(dateAfterDays(42));
        await snap("s08-growth-plan-desktop", { waitMs: 260 });
        await page.setViewportSize({ width: 390, height: 844 });
        await snap("s08-growth-plan-mobile", { waitMs: 260 });
        await page.setViewportSize({ width: 1440, height: 900 });
      }
    }

    // S09: 工作区内账号管理弹窗 + 管理员控制台 4 子页
    if (shouldRun("S09")) {
      await page.locator(".nav-identity").click();
      await page.locator(".identity-dialog").waitFor({ state: "visible" });
      await snap("s09-identity-modal-desktop", { waitMs: 220 });
      await page.getByRole("button", { name: "退出当前账号", exact: true }).click();
      await page.getByRole("heading", { name: "登录孔明职配" }).waitFor();

      await page.locator('input[autocomplete="username"]').fill("审计管理员");
      await page.locator('input[type="password"]').fill("audit-test-password-2026");
      await page.getByRole("button", { name: "登录", exact: true }).click();
      await page.waitForURL("**/console");
      await page.locator(".console-stat-grid").waitFor();
      await snap("s09-console-overview-desktop", { waitMs: 260 });

      await page.getByRole("button", { name: "用户管理", exact: true }).click();
      await page.getByRole("cell", { name: "审计示例用户" }).waitFor();
      await snap("s09-console-users-desktop", { waitMs: 220 });

      await page.getByRole("button", { name: "操作审计", exact: true }).click();
      await page.getByRole("cell", { name: "授予管理员" }).waitFor();
      await snap("s09-console-audit-desktop", { waitMs: 220 });

      await page.getByRole("button", { name: "运行概览", exact: true }).click();
      await page.locator(".console-stat-grid").waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      await snap("s09-console-mobile", { waitMs: 240 });
    }

    assert.deepEqual(errors, []);
    manifest.generatedAt = new Date().toISOString();
    await fsp.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    await fsp.writeFile(path.join(AUDIT_DIR, "preview-compare.html"), buildCompareHtml(manifest));
    console.log(JSON.stringify({ ok: true, stage, count: Object.keys(manifest[stage]).length, compareHtml: path.join(AUDIT_DIR, "preview-compare.html") }, null, 2));
    await context.close();
  } finally {
    await browser?.close();
    if (server.exitCode === null) {
      server.kill();
      await once(server, "exit").catch(() => {});
    }
    await fsp.rm(dbDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error(err?.stack || err);
  process.exit(1);
});
