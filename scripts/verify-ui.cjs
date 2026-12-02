const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const UI_ARTIFACT_DIR =
  process.env.JOB_RAG_UI_ARTIFACT_DIR
  || path.resolve("output", "verification", "ui");
const screenshotPaths = {
  identity: path.join(UI_ARTIFACT_DIR, "check-identity.png"),
  resume: path.join(UI_ARTIFACT_DIR, "check-resume-after-upload.png"),
  matchingEvidence: path.join(UI_ARTIFACT_DIR, "check-matching-evidence.png"),
  interview: path.join(UI_ARTIFACT_DIR, "check-interview.png"),
  growth: path.join(UI_ARTIFACT_DIR, "check-growth-plan.png"),
  assistant: path.join(UI_ARTIFACT_DIR, "check-assistant.png"),
  assistantMobile: path.join(UI_ARTIFACT_DIR, "check-assistant-mobile.png"),
  assistantFeedback: path.join(UI_ARTIFACT_DIR, "check-assistant-feedback.png"),
};

const dateAfterDays = (days) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const mockJobs = [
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
  city: "不限",
  level,
  companyScenario: "结合心理学、调研和数据分析能力的学生求职场景",
  summary: `${title}适合具备访谈、问卷、数据整理和用户理解能力的候选人。`,
  responsibilities: ["梳理用户问题", "执行调研或数据分析", "输出可落地的分析结论"],
  requirements: ["心理学或相关专业", "具备访谈、问卷或数据分析经历", "表达清晰、能沉淀证据"],
  bonus: ["SPSS", "校园活动组织", "研究项目经历"],
  keywords: ["SPSS", "访谈", "问卷", "数据分析", "心理学"],
  priority: index < 2 ? "高" : "中",
  applicationLinks: [
    { company: "智联招聘", url: "https://www.zhaopin.com/", note: "公开招聘入口" },
    { company: "BOSS直聘", url: "https://www.zhipin.com/", note: "公开招聘入口" },
  ],
}));

const mockKnowledgeJobs = mockJobs.map((job, index) => ({
  id: `official-${job.id}`,
  source: index === 5 ? "meituan" : "bytedance",
  source_name: index === 5 ? "美团" : "字节跳动",
  source_job_id: `ui-${index + 1}`,
  source_url:
    index === 5
      ? "https://zhaopin.meituan.com/web/position"
      : "https://jobs.bytedance.com/campus/position/7664535650662123829/detail",
  company_name: index === 5 ? "美团" : "字节跳动",
  title: job.title,
  recruitment_type: "实习",
  employment_type: "实习",
  city: index % 2 === 0 ? "北京" : "上海",
  department: "",
  job_family: job.track,
  responsibilities: job.responsibilities,
  requirements: job.requirements,
  preferred_qualifications: job.bonus,
  skills: job.keywords,
  education_requirement: "本科及以上学历在读",
  experience_requirement: "具备相关项目或校园实践经历",
  published_at: "",
  refreshed_at: "",
  expires_at: "",
  last_verified_at: "2026-07-31T00:00:00.000Z",
  status: "active",
  retrieval: {
    score: Number((1 - index * 0.08).toFixed(2)),
    confidence: Number((0.92 - index * 0.05).toFixed(2)),
    denseScore: Number((0.82 - index * 0.04).toFixed(2)),
    lexicalScore: Number((8 - index * 0.5).toFixed(2)),
    denseRank: index + 1,
    lexicalRank: index + 1,
    rerankScore: null,
    rerankRank: null,
    matchedTerms: ["心理学", "访谈", "数据分析"],
    matchedSections: ["overview", "requirements"],
  },
}));

async function launchBrowser() {
  try {
    return await chromium.launch({ channel: "chrome", headless: true });
  } catch {
    return chromium.launch({ channel: "msedge", headless: true });
  }
}

async function main() {
  fs.mkdirSync(UI_ARTIFACT_DIR, { recursive: true });
  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    class ImmediateSpeechSynthesisUtterance {
      constructor(text) {
        this.text = text;
        this.onend = null;
        this.onerror = null;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: ImmediateSpeechSynthesisUtterance,
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices() { return []; },
        cancel() {},
        speak(utterance) {
          window.setTimeout(() => utterance.onend?.(), 0);
        },
      },
    });
  });
  let jobKnowledgeRequestBody = null;
  const careerChatRequestBodies = [];
  page.on("request", (request) => {
    if (!request.url().includes("/api/jobs/search") || request.method() !== "POST") return;
    try {
      jobKnowledgeRequestBody = request.postDataJSON();
    } catch {
      jobKnowledgeRequestBody = null;
    }
  });

  await page.route("**/api/jobs/search", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          ready: true,
          stale: false,
        }),
      });
      return;
    }
    const body = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        query: body.query,
        queries: [body.query, ...(body.queries || [])],
        queryCount: 1 + (body.queries || []).length,
        topK: body.topK,
        filters: body.filters,
        totalCandidates: mockKnowledgeJobs.length,
        elapsedMs: 3.2,
        indexVersion: "ui-mock-sections-v1",
        retrievalDiagnostics: {
          queryCount: 1 + (body.queries || []).length,
          denseLimitPerQuery: 36,
          denseNodesRetrieved: 18,
          denseCandidatesRetrieved: 6,
          nodesPerRecord: 3,
          filterPushdown: true,
          rerankerEnabled: false,
          rerankerApplied: false,
          rerankerModel: null,
          rerankCandidates: 0,
          rerankElapsedMs: 0,
          rerankerError: null,
          cacheHit: false,
          cacheAgeMs: 0,
          cacheEntries: 1,
          cacheMaxEntries: 64,
          cacheTtlSeconds: 900,
          cacheBypassed: false,
        },
        results: mockKnowledgeJobs,
      }),
    });
  });

  await page.route("**/api/ark", async (route) => {
    const body = route.request().postDataJSON();
    if (body.task === "resume-structure") {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          model: "mock",
          content: JSON.stringify({
            name: "陈雨",
            education: ["华东师范大学 心理学 本科"],
            internships: ["在心理咨询中心担任助理，整理来访记录并协助团体辅导活动。"],
            projects: ["完成大学生压力与睡眠质量调查项目，使用 SPSS 分析 286 份问卷。"],
            campus: ["担任心理协会活动负责人，组织心理健康主题沙龙。"],
            honors: ["校级优秀学生干部", "心理统计课程优秀项目"],
            skills: ["SPSS", "问卷设计", "访谈", "数据分析"],
            targetRoles: ["用户研究实习生", "心理测评产品实习生"],
            summary: "心理学背景，具备访谈、问卷研究和数据分析经验。",
          }),
        }),
      });
      return;
    }

    if (body.task === "job-recommendations") {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, model: "mock", content: JSON.stringify(mockJobs) }),
      });
      return;
    }

    if (body.task === "jd-analysis") {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          model: "mock",
          content: JSON.stringify({
            title: "用户研究实习生",
            priority: "高",
            track: "用户研究",
            city: "上海",
            level: "实习",
            summary: "负责用户访谈、问卷研究和洞察输出。",
            conclusion: "与心理学、访谈和 SPSS 经历高度相关。",
            strengths: ["心理学专业", "具备问卷与访谈经验"],
            risks: ["缺少企业实习量化成果"],
            actions: ["补充项目影响和样本规模"],
            keywords: ["用户访谈", "问卷研究", "SPSS"],
            responsibilities: ["执行用户访谈", "整理研究数据", "输出研究报告"],
            requirements: ["心理学或相关专业", "掌握定性与定量研究方法"],
            bonus: ["SPSS", "校园调研经历"],
            applicationLinks: [],
          }),
        }),
      });
      return;
    }

    if (body.task === "career-chat") {
      careerChatRequestBodies.push(body);
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          model: "mock",
          content: "可以。基于当前简历，建议优先关注用户研究、心理测评产品和校园调研相关岗位，并补充量化成果。",
        }),
      });
      return;
    }

    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ ok: true, model: "mock", content: "模型增强分析测试结果" }),
    });
  });

  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  const introStage = await page.locator(".loading-screen").count();
  await page.locator(".auth-page").waitFor({ state: "visible" });
  const identityDialog = await page.locator(".identity-dialog").count();
  const identityLoginTitle = await page.getByRole("heading", { name: "登录孔明职配" }).count();
  const identityDemoAction = await page.getByRole("button", { name: "访客体验", exact: true }).count();
  const authHeroTitle = await page.locator(".auth-brand strong").innerText();
  const authCardSwap = await page.locator(".auth-card-stage .card-swap-showcase").count();
  const authDesktopLayout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  await page.getByRole("tab", { name: "注册", exact: true }).click();
  const registrationTitle = await page.getByRole("heading", { name: "创建你的求职账号" }).count();
  const registrationPasswordFields = await page.locator('.identity-dialog input[type="password"]').count();
  await page.locator('.identity-dialog input[autocomplete="username"]').fill(`界面验证${Date.now()}`);
  await page.locator('.identity-dialog input[type="password"]').nth(0).fill("ui-account-test-2026");
  await page.locator('.identity-dialog input[type="password"]').nth(1).fill("ui-account-test-2026");
  await page.getByRole("button", { name: "注册", exact: true }).click();
  await page.getByRole("heading", { name: "请保存恢复信息" }).waitFor({ state: "visible" });
  const issuedCode = await page.locator(".identity-recovery-card strong").innerText();
  if (!/^\d{6}$/.test(issuedCode)) throw new Error("注册后未显示恢复码。");
  await page.getByRole("button", { name: "我已保存，进入工作台" }).click();
  await page.locator(".nav-identity").click();
  await page.getByRole("button", { name: "退出当前账号" }).click();
  await page.getByRole("heading", { name: "登录孔明职配" }).waitFor({ state: "visible" });

  await page.screenshot({ path: screenshotPaths.identity, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const authMobileLayout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "访客体验", exact: true }).click();
  await page.locator(".app-nav").waitFor({ state: "visible", timeout: 8000 });

  const navItemCount = await page.locator(".app-nav > div button").count();
  const title = await page.locator("h1").first().innerText();
  await page.getByRole("button", {name: "简历工作台", exact: true}).click();
  const initialJobCards = await page.locator(".job-card").count();
  const uploadControl = await page.locator(".resume-editor-upload-control").count();
  const uploadedResume = [
    "姓名：陈雨",
    "华东师范大学 心理学 本科",
    "求职意向：用户研究实习生 / 心理测评产品实习生",
    "项目经历：完成大学生压力与睡眠质量调查项目，使用 SPSS 分析 286 份问卷。",
    "校园经历：担任心理协会活动负责人，组织心理健康主题沙龙。",
    "技能：SPSS、问卷设计、访谈、数据分析。",
  ].join("\n");

  await page.locator(".resume-editor-upload-control input").setInputFiles({
    name: "frontend-resume.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(uploadedResume, "utf8"),
  });
  await page.waitForFunction(() => document.body.innerText.includes("frontend-resume.txt"));
  await page.waitForFunction(() => document.querySelectorAll(".job-card").length >= 6);

  const jobCards = await page.locator(".job-card").count();
  const activeJobCards = await page.locator(".job-card.active").count();
  const uploadMessage = await page.locator(".resume-original-upload-bar small").innerText();
  await page.getByRole("button", {name: "简历工作台", exact: true}).click();
  await page.getByRole("button", {name: "画像与建议", exact: true}).click();
  const studentPortrait = await page.locator(".student-portrait-card p").innerText();
  const educationCard = await page.locator(".completeness-reasons article").filter({ hasText: "教育经历" }).innerText();
  const skillsCard = await page.locator(".completeness-reasons article").filter({ hasText: "专业技能" }).innerText();
  await page.screenshot({ path: screenshotPaths.resume, fullPage: false });

  await page.getByRole("button", {name: "岗位推荐", exact: true}).click();
  const knowledgeJobCards = await page.locator(".job-card small").filter({ hasText: "职业知识库" }).count();
  const knowledgeJobLevels = await page.locator(".job-card p").allInnerTexts();
  const officialJobLink = await page.locator(".selected-job .apply-links a").first().getAttribute("href");
  const abilityGraph = await page.locator("[data-testid='career-ability-graph']").count();
  const abilityNodes = await page.locator(".ability-node").count();
  const scoreEvidencePanel = await page.locator("[data-testid='score-evidence-panel']").count();
  const dimensionEvidenceCards = await page.locator(".dimension-evidence-card").count();
  const scoreFormula = await page.locator(".score-method-card code").innerText();
  const supportedAbilityNode = page.locator(".ability-node.matched, .ability-node.partial").first();
  await supportedAbilityNode.click();
  const abilityEvidenceDetail = await page.locator(".ability-node-detail").innerText();
  await page.screenshot({ path: screenshotPaths.matchingEvidence, fullPage: false });
  await page.locator(".jd-lab input").fill("用户研究实习生");
  await page.locator(".jd-textarea").fill("负责用户访谈、问卷研究、数据分析和用户洞察报告输出。");
  await page.getByRole("button", { name: "分析该岗位" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".custom-job-list article").length === 1);
  const customJobTitle = await page.locator(".custom-job-list article strong").innerText();
  const selectedJobTitle = await page.locator(".selected-job h2").innerText();
  const jdMessage = await page.locator(".jd-actions span").innerText();
  await page.getByRole("button", {name: "简历工作台", exact: true}).click();
  await page.getByRole("button", {name: "画像与建议", exact: true}).click();
  await page.getByRole("button", { name: "复制优化稿" }).click();
  await page.getByRole("button", { name: "已复制" }).waitFor({ state: "visible" });
  const copyStatus = await page.getByRole("button", { name: "已复制" }).innerText();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载分析报告" }).click();
  const reportFilename = (await downloadPromise).suggestedFilename();

  await page.getByRole("button", {name: "模拟面试", exact: true}).click();
  await page.getByLabel("模拟面试回答").waitFor({ state: "visible", timeout: 8000 });
  await page.waitForSelector(".interview-dots canvas", { timeout: 8000 });
  const interviewInput = await page.getByLabel("模拟面试回答").count();
  const seededInterviewMemory = await page.evaluate(async () => {
    await fetch("/api/memory", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ action: "clear" }),
    });
    const response = await fetch("/api/memory", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        action: "save-interview",
        interview: {
          interviewId: "ui-prior-product-interview",
          jobId: "prior-user-research-role",
          jobTitle: "用户研究实习生",
          interviewType: "综合面",
          report: {
            modelTrack: "product",
            reportKind: "stage",
            overallScore: 54,
            confidenceScore: 62,
            coverageScore: 52,
            integrityEvaluation: { score: 92 },
            evidenceStats: { answerCount: 5, substantiveAnswers: 4, starEvidence: 2, quantifiedEvidence: 1 },
            summary: "上次面试的用户洞察已有基础，需求优先级与量化验证仍需复测。",
            dimensionReports: [
              { id: "user-insight", name: "用户与问题洞察", weight: 20, score: 61, confidence: 68, status: "insufficient", attempts: 2, evidenceCount: 2 },
              { id: "requirement-priority", name: "需求分析与优先级", weight: 18, score: 43, confidence: 55, status: "insufficient", attempts: 1, evidenceCount: 1 },
              { id: "product-solution", name: "产品方案与体验设计", weight: 16, score: 0, confidence: 0, status: "untested", attempts: 0, evidenceCount: 0 },
              { id: "product-data", name: "数据分析与实验", weight: 16, score: 0, confidence: 0, status: "untested", attempts: 0, evidenceCount: 0 },
              { id: "product-delivery", name: "项目推进与协作", weight: 15, score: 0, confidence: 0, status: "untested", attempts: 0, evidenceCount: 0 },
              { id: "business-retrospective", name: "商业理解与复盘", weight: 15, score: 0, confidence: 0, status: "untested", attempts: 0, evidenceCount: 0 },
            ],
          },
        },
      }),
    });
    return response.json();
  });
  await page.getByRole("button", { name: "开始面试" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".interview-dialogue article.interviewer:not(.pending)").length >= 2, null, { timeout: 8000 });
  await page.screenshot({ path: path.join(UI_ARTIFACT_DIR, "verify-interview-live.png"), fullPage: false });
  const interviewUiCheck = await page.evaluate(() => {
    const core = document.querySelector(".interview-dots canvas");
    const cameraCard = document.querySelector(".student-camera-card");
    const dialogue = document.querySelector(".interview-dialogue");
    const sendBtn = document.querySelector(".interview-send-btn");
    const saveState = document.querySelector(".workspace-save-state");
    const toolButtons = Array.from(document.querySelectorAll(".interview-tool-btn"));
    const dialogueRect = dialogue?.getBoundingClientRect();
    const sendRect = sendBtn?.getBoundingClientRect();
    const saveRect = saveState?.getBoundingClientRect();
    const overlapsSaveState = Boolean(
      sendRect
      && saveRect
      && !(sendRect.right <= saveRect.left || sendRect.left >= saveRect.right || sendRect.bottom <= saveRect.top || sendRect.top >= saveRect.bottom),
    );
    return {
      coreCanvasCount: core ? 1 : 0,
      cameraCardCount: cameraCard ? 1 : 0,
      cameraInsideCore: Boolean(cameraCard?.closest(".interview-core-card")),
      live2dCount: document.querySelectorAll(".live2d-interviewer-avatar").length,
      removedHudCount: document.querySelectorAll("[data-testid='interview-session-progress'], [data-testid='interview-integrity-notice'], .interview-competency-panel").length,
      dialogueHeight: dialogueRect?.height ?? 0,
      toolButtonsMaxWidth: Math.max(0, ...toolButtons.map((node) => node.getBoundingClientRect().width)),
      overlapsSaveState,
    };
  });
  const interviewPromptBody = careerChatRequestBodies.find((body) => (
    typeof body.userMessage === "string"
    && body.userMessage.includes("本轮RAG岗位依据")
    && body.userMessage.includes("相关历史面试记忆")
  ));
  await page.getByLabel("模拟面试回答").fill("用AI");
  await page.getByRole("button", { name: "发送" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".interview-dialogue article.interviewer:not(.pending)").length >= 3, null, { timeout: 8000 });
  await page.getByRole("button", { name: "结束面试" }).waitFor({ state: "visible", timeout: 8000 });
  await page.getByRole("button", { name: "结束面试" }).click();
  await page.locator("[data-testid='interview-exit-dialog']").waitFor({ state: "visible", timeout: 8000 });
  const earlyExitDialogText = await page.locator("[data-testid='interview-exit-dialog']").innerText();
  await page.getByRole("button", { name: "生成阶段性报告" }).click();
  await page.getByRole("button", { name: "基于短板生成成长计划" }).waitFor({ state: "visible", timeout: 8000 });
  const shortInterviewScore = Number(await page.locator(".assessment-score-ring strong").innerText());
  const assessmentReport = await page.locator(".interview-assessment-report").count();
  const assessmentRadar = await page.locator(".assessment-radar").count();
  const assessmentDimensionCards = await page.locator(".assessment-dimension-card").count();
  const assessmentSummary = await page.locator(".assessment-report-head p").innerText();
  const assessmentMetricText = await page.locator(".assessment-metric-grid").innerText();
  const assessmentSessionText = await page.locator("[data-testid='assessment-session-summary']").innerText();
  const assessmentIntegrityText = await page.locator("[data-testid='assessment-integrity-panel']").innerText();
  const assessmentGrowthText = await page.locator("[data-testid='assessment-growth-comparison']").innerText();
  const interviewScoreFormula = await page.locator(".assessment-score-formula").innerText();
  const interviewReportDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载报告" }).click();
  const interviewReportFilename = (await interviewReportDownload).suggestedFilename();
  await page.locator(".assessment-grounding-panel em.saved").waitFor({ state: "visible", timeout: 8000 });
  const assessmentGroundingText = await page.locator(".assessment-grounding-panel").innerText();
  const persistedInterviewMemoryCount = await page.evaluate(async () => {
    const response = await fetch("/api/memory", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ action: "load" }),
    });
    const data = await response.json();
    return data.memory?.interviews?.length ?? 0;
  });
  await page.screenshot({ path: screenshotPaths.interview, fullPage: false });

  await page.getByRole("button", { name: "基于短板生成成长计划" }).click();
  await page.locator(".growth-plan-page").waitFor({ state: "visible", timeout: 8000 });
  const targetDateInput = page.locator('.growth-target-controls input[type="date"]');
  await targetDateInput.fill(dateAfterDays(14));
  await page.getByText("DYNAMIC 14 DAY PLAN · 2 WEEKS", { exact: false }).waitFor({ state: "visible", timeout: 8000 });
  const shortScheduleStages = await page.locator(".growth-stage-tabs button").allInnerTexts();
  await targetDateInput.fill(dateAfterDays(140));
  await page.getByText("DYNAMIC 140 DAY PLAN · 20 WEEKS", { exact: false }).waitFor({ state: "visible", timeout: 8000 });
  const longScheduleTotalTasks = await page.locator(".growth-summary-grid article").nth(3).locator("small").innerText();
  await targetDateInput.fill(dateAfterDays(42));
  await page.getByText("DYNAMIC 42 DAY PLAN · 6 WEEKS", { exact: false }).waitFor({ state: "visible", timeout: 8000 });
  const dynamicScheduleStages = await page.locator(".growth-stage-tabs button").allInnerTexts();
  const growthTaskCount = await page.locator(".growth-task-card").count();
  const growthStageCount = await page.locator(".growth-stage-tabs button").count();
  const baseGrowthScore = Number((await page.locator(".growth-summary-grid article").nth(1).locator("strong").innerText()).replace(/\D/g, ""));
  const firstTaskCard = page.locator(".growth-task-card").first();
  await firstTaskCard.locator("textarea").fill("我已经完成了这个学习任务，学习了相关内容，并且感觉自己有了很多收获。");
  await firstTaskCard.getByRole("button", { name: "提交证据审核" }).click();
  await firstTaskCard.locator(".growth-evidence-review.needs-revision").waitFor({ state: "visible", timeout: 8000 });
  const weakEvidenceReview = await firstTaskCard.locator(".growth-evidence-review").innerText();
  const scoreAfterWeakEvidence = Number((await page.locator(".growth-summary-grid article.projected strong").innerText()).replace(/\D/g, ""));
  for (let week = 1; week <= 3; week += 1) {
    const taskCard = page.locator(".growth-task-card").nth(week - 1);
    const taskTitle = await taskCard.locator("h3").innerText();
    await taskCard.locator("textarea").fill(`围绕“${taskTitle}”，我亲自分析需求、设计并实现可运行成果，提交GitHub仓库和README。完成3组测试与前后对比，关键指标提升18%，并记录问题修复和复盘结论。`);
    await taskCard.locator('input[placeholder*="证据链接"]').fill(`https://github.com/luxury221/kongming-evidence-${week}`);
    await taskCard.locator(".growth-evidence-form > button").click();
    await taskCard.locator(".growth-completed-evidence").waitFor({ state: "visible", timeout: 8000 });
  }
  const projectedGrowthScore = Number((await page.locator(".growth-summary-grid article.projected strong").innerText()).replace(/\D/g, ""));
  const verifiedScoreAfterEvidence = Number((await page.locator(".growth-summary-grid article").nth(1).locator("strong").innerText()).replace(/\D/g, ""));
  const growthProgress = await page.locator(".growth-summary-grid article").nth(3).locator("strong").innerText();
  const evidenceReviewText = await page.locator(".growth-completed-evidence").first().innerText();
  const scoreBoundaryText = await page.locator(".growth-score-boundary").innerText();
  const growthResourceText = await page.locator(".growth-resource-panel").innerText();
  const assessmentCountBefore = await page.locator(".growth-assessment-panel > article").count();
  await page.getByRole("button", { name: "重新计算实证分" }).click();
  await page.waitForFunction(
    (count) => document.querySelectorAll(".growth-assessment-panel > article").length === count + 1,
    assessmentCountBefore,
    { timeout: 8000 },
  );
  const assessmentCountAfter = await page.locator(".growth-assessment-panel > article").count();
  await page.locator(".growth-stage-tabs button").nth(1).click();
  const nextStageUnlocked = await page.locator(".growth-task-card textarea").first().isEnabled();
  const adaptationText = await page.locator(".growth-adaptation-panel").innerText();
  await page.screenshot({ path: screenshotPaths.growth, fullPage: false });

  await page.getByRole("button", {name: "AI 助手", exact: true}).click();
  await page.waitForSelector(".assistant-chat-panel", { timeout: 8000 });
  const assistantPage = await page.locator(".ai-assistant-page").count();
  const chatPanel = await page.locator(".assistant-chat-panel").count();
  const chatComposer = await page.locator(".assistant-chat-panel textarea[aria-label='AI 助手输入']").count();
  await page.locator(".assistant-memory-state.ready").waitFor({ state: "visible", timeout: 8000 });
  const memoryIndicator = await page.locator(".assistant-memory-state.ready").count();
  const memoryClearButton = await page.getByRole("button", { name: "清除长期记忆" }).count();
  const memoryLabel = await page.locator(".assistant-memory-state").innerText();
  const quickQuestionButtons = await page.locator(".assistant-quick-row button").count();
  const readActionVisible = await page.locator(".assistant-chat-panel .chat-actions button").count() > 0;
  const composerIconButtons = await page.locator(".assistant-round-button").count();
  const composerButtonText = await page.locator(".assistant-round-button").allInnerTexts();
  const assistantGalaxy = await page.locator(".particle-galaxy-core").count();
  const galaxyCanvas = await page.locator(".particle-galaxy-core canvas").count();
  const galaxyLabel = await page.locator(".particle-galaxy-label").count();
  const chatPanelRadius = await page.locator(".assistant-chat-panel").evaluate((node) => getComputedStyle(node).borderRadius);
  await page.getByText("推荐适合我的岗位").click();
  const quickQuestionFilled = await page.locator(".assistant-chat-panel textarea[aria-label='AI 助手输入']").inputValue();
  await page.screenshot({ path: screenshotPaths.assistant, fullPage: false });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const assistantMobileLayout = await page.evaluate(() => {
    const chatPanelNode = document.querySelector(".assistant-chat-panel");
    const chatPanelRect = chatPanelNode?.getBoundingClientRect();
    return {
      viewportWidth: document.documentElement.clientWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      chatPanelLeft: chatPanelRect?.left ?? null,
      chatPanelRight: chatPanelRect?.right ?? null,
    };
  });
  await page.screenshot({ path: screenshotPaths.assistantMobile, fullPage: false });

  const persistentQuestion = "请记住我优先考虑北京的大模型实习岗位";
  await page.locator(".assistant-chat-panel textarea[aria-label='AI 助手输入']").fill(persistentQuestion);
  await page.getByRole("button", { name: "发送" }).click();
  await page.waitForFunction(
    () => (document.querySelector(".assistant-memory-state")?.textContent || "").includes("2 条"),
    null,
    { timeout: 8000 },
  );
  const memoryLabelAfterChat = await page.locator(".assistant-memory-state").innerText();
  const feedbackCorrection = "我只考虑北京岗位，不接受销售方向。";
  await page.getByRole("button", { name: "这条回答需要改进" }).click();
  await page.getByLabel("告诉我哪里需要调整（可选）").fill(feedbackCorrection);
  await page.screenshot({ path: screenshotPaths.assistantFeedback, fullPage: false });
  await page.getByRole("button", { name: "保存反馈" }).click();
  await page.locator(".assistant-feedback-row button.negative.active").waitFor({ state: "visible", timeout: 8000 });
  const negativeFeedbackActiveAfterSave = await page.locator(".assistant-feedback-row button.negative.active").count();

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", {name: "成长规划", exact: true}).click();
  await page.locator(".growth-plan-page").waitFor({ state: "visible", timeout: 8000 });
  const restoredGrowthProgress = await page.locator(".growth-summary-grid article").nth(3).locator("strong").innerText();
  await page.getByRole("button", {name: "AI 助手", exact: true}).click();
  await page.locator(".assistant-memory-state.ready").waitFor({ state: "visible", timeout: 8000 });
  const restoredQuestionCount = await page.getByText(persistentQuestion, { exact: true }).count();
  const memoryLabelAfterReload = await page.locator(".assistant-memory-state").innerText();
  const negativeFeedbackActiveAfterReload = await page.locator(".assistant-feedback-row button.negative.active").count();
  const followupQuestion = "请根据我之前的偏好继续推荐";
  await page.locator(".assistant-chat-panel textarea[aria-label='AI 助手输入']").fill(followupQuestion);
  await page.getByRole("button", { name: "发送" }).click();
  await page.waitForFunction(
    () => (document.querySelector(".assistant-memory-state")?.textContent || "").includes("4 条"),
    null,
    { timeout: 8000 },
  );
  const feedbackInjectedIntoFollowup = careerChatRequestBodies.at(-1)?.persistentMemory?.feedback?.some(
    (item) => item.rating === "negative" && item.correction === feedbackCorrection,
  ) === true;

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "清除长期记忆" }).click();
  await page.waitForFunction(
    () => (document.querySelector(".assistant-memory-state")?.textContent || "").includes("已启用"),
    null,
    { timeout: 8000 },
  );
  const restoredQuestionCountAfterClear = await page.getByText(persistentQuestion, { exact: true }).count();
  await page.getByRole("button", {name: "成长规划", exact: true}).click();
  await page.locator(".growth-empty-page").waitFor({ state: "visible", timeout: 8000 });
  await browser.close();

  if (introStage !== 0) throw new Error("开场动画应已移除。");
  if (navItemCount !== 5 || !title.includes("简历工作台")) {
    throw new Error(`Expected 5 nav items and default resume-editor title, found nav=${navItemCount}, title=${title}`);
  }
  if (!authHeroTitle.includes("孔明职配") || authCardSwap !== 1) {
    throw new Error(`Expected merged auth showcase, found hero=${authHeroTitle}, cardSwap=${authCardSwap}`);
  }
  if (authDesktopLayout.scrollWidth > authDesktopLayout.viewportWidth + 1 || authMobileLayout.scrollWidth > authMobileLayout.viewportWidth + 1) {
    throw new Error(`Expected zero horizontal overflow on login page, found desktop=${JSON.stringify(authDesktopLayout)}, mobile=${JSON.stringify(authMobileLayout)}`);
  }
  if (identityDialog !== 1 || identityLoginTitle !== 1 || identityDemoAction !== 1) {
    throw new Error(`Expected real login page, found dialog=${identityDialog}, title=${identityLoginTitle}, demo=${identityDemoAction}`);
  }
  if (registrationTitle !== 1 || registrationPasswordFields !== 2) {
    throw new Error(`Expected registration form with password confirmation, found title=${registrationTitle}, passwords=${registrationPasswordFields}`);
  }
  if (initialJobCards !== 0) {
    throw new Error(`Initial page should not show preset job cards, found ${initialJobCards}`);
  }
  if (uploadControl !== 1) {
    throw new Error(`Expected resume upload control, found ${uploadControl}`);
  }
  if (!uploadMessage.includes("frontend-resume.txt") && !uploadMessage.includes("简历文档已就绪")) {
    throw new Error(`Upload did not update message: ${uploadMessage}`);
  }
  if (!studentPortrait.includes("陈雨")) {
    throw new Error(`Student portrait did not update from model: ${studentPortrait}`);
  }
  if (!educationCard.includes("已识别")) {
    throw new Error(`Education card did not update from model: ${educationCard}`);
  }
  if (jobCards < 6) {
    throw new Error(`Expected at least 6 recommended job cards, found ${jobCards}`);
  }
  if (activeJobCards !== 1) {
    throw new Error(`Expected one active recommended job card, found ${activeJobCards}`);
  }
  if (knowledgeJobCards < 1) {
    throw new Error("Expected recommended jobs to come from the career knowledge base");
  }
  if (knowledgeJobLevels.some((text) => /社会招聘|全职/.test(text))) {
    throw new Error(
      `Student recommendations should not contain social jobs: ${knowledgeJobLevels.join(" | ")}`,
    );
  }
  if (
    !jobKnowledgeRequestBody
    || jobKnowledgeRequestBody.filters?.studentOnly !== true
    || !Array.isArray(jobKnowledgeRequestBody.queries)
    || jobKnowledgeRequestBody.queries.length !== 2
  ) {
    throw new Error(
      `Expected three-query student retrieval request, found ${JSON.stringify(jobKnowledgeRequestBody)}`,
    );
  }
  if (!officialJobLink || ![
    "jobs.bytedance.com",
    "careers.tencent.com",
    "zhaopin.meituan.com",
  ].includes(new URL(officialJobLink).hostname)) {
    throw new Error(`Expected an official recruiting link, found ${officialJobLink}`);
  }
  if (abilityGraph !== 1 || abilityNodes < 1 || scoreEvidencePanel !== 1 || dimensionEvidenceCards !== 5) {
    throw new Error(`Expected ability graph and five score evidence cards, found graph=${abilityGraph}, nodes=${abilityNodes}, panel=${scoreEvidencePanel}, cards=${dimensionEvidenceCards}`);
  }
  if (!scoreFormula.includes("能力匹配") || !scoreFormula.includes("= ") || !abilityEvidenceDetail.includes("简历证据") || !abilityEvidenceDetail.includes("最强证据")) {
    throw new Error(`Expected traceable score formula and ability evidence, found formula=${scoreFormula}, detail=${abilityEvidenceDetail}`);
  }
  if (customJobTitle !== "用户研究实习生" || selectedJobTitle !== customJobTitle || jdMessage !== "意向岗位分析已完成") {
    throw new Error(`Expected analyzed custom job to become selected, found custom=${customJobTitle}, selected=${selectedJobTitle}, message=${jdMessage}`);
  }
  if (copyStatus !== "已复制" || reportFilename !== "kongming-match-report.md") {
    throw new Error(`Expected copy and report actions to work, found copy=${copyStatus}, report=${reportFilename}`);
  }
  if (!skillsCard.includes("已识别 4 项技能")) {
    throw new Error(`Skills card did not update from model: ${skillsCard}`);
  }
  if (interviewInput !== 1) {
    throw new Error(`Expected interview practice input after analysis, found ${interviewInput}`);
  }
  if (
    seededInterviewMemory.ok !== true
    || !interviewPromptBody?.userMessage.includes("需求分析与优先级")
  ) {
    throw new Error(`Expected RAG and memory in interview prompt, found seeded=${JSON.stringify(seededInterviewMemory)}, prompt=${interviewPromptBody?.userMessage}`);
  }
  if (
    interviewUiCheck.coreCanvasCount !== 1
    || interviewUiCheck.cameraCardCount !== 0
    || interviewUiCheck.cameraInsideCore
    || interviewUiCheck.live2dCount !== 0
    || interviewUiCheck.removedHudCount !== 0
    || interviewUiCheck.dialogueHeight < 150
    || interviewUiCheck.toolButtonsMaxWidth > 220
    || interviewUiCheck.overlapsSaveState
  ) {
    throw new Error(`Unexpected refactored interview UI layout: ${JSON.stringify(interviewUiCheck)}`);
  }
  if (shortInterviewScore > 22) {
    throw new Error(`Expected the generic answer \"用AI\" to score at most 22, found ${shortInterviewScore}`);
  }
  if (
    assessmentReport !== 1
    || assessmentRadar !== 1
    || assessmentDimensionCards !== 6
    || !assessmentSummary.includes("覆盖 1/6 个能力维度")
    || !assessmentMetricText.includes("考察覆盖")
    || !assessmentMetricText.includes("评估置信度")
    || !assessmentMetricText.includes("1 次")
    || !assessmentMetricText.includes("回答一致性")
    || !assessmentIntegrityText.includes("回答一致性核验")
    || !assessmentIntegrityText.includes("待积累")
    || !assessmentGrowthText.includes("跨次面试成长对比")
    || !assessmentGrowthText.includes("用户与问题洞察")
    || !assessmentGrowthText.includes("证据下降")
    || !assessmentGrowthText.includes("口径不同")
    || !assessmentSessionText.includes("本报告不作为完整能力认证")
    || !assessmentSessionText.includes("有效回答 0/5")
    || !earlyExitDialogText.includes("当前证据还不足以生成正式报告")
    || !earlyExitDialogText.includes("有效维度")
    || !earlyExitDialogText.includes("0/4")
    || !interviewScoreFormula.includes("× 65%")
    || !interviewScoreFormula.includes("证据上限 22")
    || !interviewReportFilename.endsWith("阶段性诊断报告.md")
    || !assessmentGroundingText.includes("岗位知识库 · 5 条")
    || !assessmentGroundingText.includes("历史复测记忆 · 1 次")
    || !assessmentGroundingText.includes("本次报告已写入长期记忆")
    || persistedInterviewMemoryCount < 2
  ) {
    throw new Error(
      `Expected downloadable evidence-based report, found report=${assessmentReport}, radar=${assessmentRadar}, dimensions=${assessmentDimensionCards}, summary=${assessmentSummary}, metrics=${assessmentMetricText}, growth=${assessmentGrowthText}, file=${interviewReportFilename}`,
    );
  }
  if (growthTaskCount !== 4 || growthStageCount !== 3) {
    throw new Error(`Expected 4 visible weekly tasks and 3 growth stages, found tasks=${growthTaskCount}, stages=${growthStageCount}`);
  }
  if (shortScheduleStages.length !== 2 || !shortScheduleStages.some((label) => label.includes("第8-14天"))) {
    throw new Error(`Expected 14-day schedule to use two dynamic stages, found ${shortScheduleStages.join(" | ")}`);
  }
  if (!longScheduleTotalTasks.includes("20") || !dynamicScheduleStages.some((label) => label.includes("第29-42天"))) {
    throw new Error(`Expected dynamic long/mid schedules, found long=${longScheduleTotalTasks}, mid=${dynamicScheduleStages.join(" | ")}`);
  }
  if (!weakEvidenceReview.includes("证据需补充") || scoreAfterWeakEvidence !== baseGrowthScore) {
    throw new Error(`Expected vague evidence rejection without score gain, found review=${weakEvidenceReview}, score=${scoreAfterWeakEvidence}`);
  }
  if (projectedGrowthScore <= baseGrowthScore || verifiedScoreAfterEvidence !== baseGrowthScore || !growthProgress.includes("25") || !nextStageUnlocked) {
    throw new Error(`Expected audited evidence to improve only projection and unlock stage 2, found base=${baseGrowthScore}, verified=${verifiedScoreAfterEvidence}, projected=${projectedGrowthScore}, progress=${growthProgress}, unlocked=${nextStageUnlocked}`);
  }
  if (!evidenceReviewText.includes("证据审核通过") || !scoreBoundaryText.includes("预测分与实证分已分离") || assessmentCountAfter !== assessmentCountBefore + 1) {
    throw new Error(`Expected evidence review details and reassessment trail, found evidence=${evidenceReviewText}, boundary=${scoreBoundaryText}, assessments=${assessmentCountBefore}->${assessmentCountAfter}`);
  }
  if (!adaptationText.includes("已解锁第15-28天阶段") || !restoredGrowthProgress.includes("25")) {
    throw new Error(`Expected adaptive plan and persistence, found adaptation=${adaptationText}, restored=${restoredGrowthProgress}`);
  }
  if (!growthResourceText.includes("哔哩哔哩") || !growthResourceText.includes("Datawhale")) {
    throw new Error(`Expected domestic learning resources, found ${growthResourceText}`);
  }
  if (assistantPage !== 1 || chatPanel !== 1 || chatComposer !== 1) {
    throw new Error(`Expected assistant page and chat panel, found page=${assistantPage}, panel=${chatPanel}, composer=${chatComposer}`);
  }
  if (memoryIndicator !== 1 || memoryClearButton !== 1 || !memoryLabel.includes("长期记忆")) {
    throw new Error(`Expected persistent memory controls, found indicator=${memoryIndicator}, clear=${memoryClearButton}, label=${memoryLabel}`);
  }
  if (!memoryLabelAfterChat.includes("2 条") || restoredQuestionCount !== 1 || !memoryLabelAfterReload.includes("2 条")) {
    throw new Error(`Expected memory to survive reload, found afterChat=${memoryLabelAfterChat}, restored=${restoredQuestionCount}, afterReload=${memoryLabelAfterReload}`);
  }
  if (negativeFeedbackActiveAfterSave !== 1 || negativeFeedbackActiveAfterReload !== 1 || !feedbackInjectedIntoFollowup) {
    throw new Error(`Expected feedback to persist and reach the next prompt, found saved=${negativeFeedbackActiveAfterSave}, restored=${negativeFeedbackActiveAfterReload}, injected=${feedbackInjectedIntoFollowup}`);
  }
  if (restoredQuestionCountAfterClear !== 0) {
    throw new Error(`Expected memory clear to remove restored messages, found ${restoredQuestionCountAfterClear}`);
  }
  if (quickQuestionButtons !== 4 || quickQuestionFilled !== "推荐适合我的岗位") {
    throw new Error(`Expected assistant quick questions to work, found buttons=${quickQuestionButtons}, input=${quickQuestionFilled}`);
  }
  if (readActionVisible) {
    throw new Error("Read-aloud action should not be visible in assistant panel");
  }
  if (composerIconButtons !== 2 || composerButtonText.join("").trim() !== "") {
    throw new Error(`Expected two icon-only composer buttons, found count=${composerIconButtons}, text=${composerButtonText.join("|")}`);
  }
  if (assistantGalaxy !== 0 || galaxyCanvas !== 0 || galaxyLabel !== 0) {
    throw new Error(`Expected chat-only assistant page, found galaxy=${assistantGalaxy}, canvas=${galaxyCanvas}, label=${galaxyLabel}`);
  }
  if (!chatPanelRadius || chatPanelRadius === "0px") {
    throw new Error(`Expected rounded assistant chat panel, found radius=${chatPanelRadius}`);
  }
  if (
    assistantMobileLayout.documentScrollWidth > assistantMobileLayout.viewportWidth + 1
    || assistantMobileLayout.chatPanelLeft === null
    || assistantMobileLayout.chatPanelRight === null
    || assistantMobileLayout.chatPanelLeft < -1
    || assistantMobileLayout.chatPanelRight > assistantMobileLayout.viewportWidth + 1
  ) {
    throw new Error(`Assistant mobile layout overflowed: ${JSON.stringify(assistantMobileLayout)}`);
  }

  console.log(JSON.stringify({
    title,
    introStage,
    initialJobCards,
    uploadControl,
    uploadMessage,
    studentPortrait,
    educationCard,
    jobCards,
    activeJobCards,
    knowledgeJobCards,
    knowledgeJobLevels,
    knowledgeQueryCount: 1 + jobKnowledgeRequestBody.queries.length,
    officialJobLink,
    abilityGraph,
    abilityNodes,
    scoreEvidencePanel,
    dimensionEvidenceCards,
    scoreFormula,
    abilityEvidenceDetail,
    customJobTitle,
    selectedJobTitle,
    jdMessage,
    copyStatus,
    reportFilename,
    skillsCard,
    interviewInput,
    shortInterviewScore,
    assessmentReport,
    assessmentRadar,
    assessmentDimensionCards,
    assessmentSummary,
    assessmentMetricText,
    assessmentSessionText,
    assessmentIntegrityText,
    interviewScoreFormula,
    interviewReportFilename,
    interviewUiCheck,
    earlyExitDialogText,
    assessmentGroundingText,
    persistedInterviewMemoryCount,
    growthTaskCount,
    growthStageCount,
    shortScheduleStages,
    longScheduleTotalTasks,
    dynamicScheduleStages,
    baseGrowthScore,
    scoreAfterWeakEvidence,
    weakEvidenceReview,
    verifiedScoreAfterEvidence,
    projectedGrowthScore,
    growthProgress,
    assessmentCountAfter,
    domesticGrowthResources: ["哔哩哔哩", "Datawhale"],
    nextStageUnlocked,
    restoredGrowthProgress,
    assistantPage,
    chatPanel,
    chatComposer,
    memoryIndicator,
    memoryClearButton,
    memoryLabel,
    memoryLabelAfterChat,
    restoredQuestionCount,
    memoryLabelAfterReload,
    negativeFeedbackActiveAfterSave,
    negativeFeedbackActiveAfterReload,
    feedbackInjectedIntoFollowup,
    restoredQuestionCountAfterClear,
    quickQuestionButtons,
    quickQuestionFilled,
    readActionVisible,
    composerIconButtons,
    composerButtonText,
    assistantGalaxy,
    galaxyCanvas,
    galaxyLabel,
    chatPanelRadius,
    assistantMobileLayout,
    screenshots: Object.values(screenshotPaths),
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
