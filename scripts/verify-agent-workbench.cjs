const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright");
const JSZip = require("jszip");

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
  const paragraphs = lines
    .map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`)
    .join("");
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

function makeSpan(text, needle) {
  const start = text.indexOf(needle);
  if (start < 0) return null;
  const end = start + needle.length;
  return { start, end, quote: text.slice(start, end) };
}

async function main() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "kongming-workbench-"));
  const artifactDir = path.resolve("output", "verification", "workbench");
  await fs.mkdir(artifactDir, { recursive: true });
  const env = {
    ...process.env,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "0",
    AGENT_MEMORY_DB_PATH: path.join(directory, "memory.sqlite3"),
    JOB_RAG_DATA_PATH: "",
  };
  const child = spawn(process.execPath, ["server/index.js"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("工作台测试服务启动超时")), 15_000);
      child.stdout.on("data", (chunk) => {
        const match = String(chunk).match(/listening on (http:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`测试服务退出：${code}`));
      });
    });

    browser = await chromium.launch({ channel: "chrome", headless: true });

    // --- 场景 1：已登录用户的工作台全流程（首页直达、问答、并行双审阅、局部失败与重试、采纳建议失效、同区 LaTeX、刷新零自动模型调用） ---
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const regResp = await context.request.post(`${base}/api/memory`, {
      data: { action: "register", nickname: "工作台测试账号", password: "workbench-test-password" },
    });
    assert.equal(regResp.status(), 200);

    const page = await context.newPage();
    page.setDefaultTimeout(12_000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    const reviewRequests = [];
    let expressionFailuresRemaining = 1;
    let releaseExpressionGate = null;
    const bothParallelArrived = new Promise((resolve) => {
      const check = () => {
        const recent = reviewRequests.filter((r) => r.phase === "upload");
        const roles = new Set(recent.map((r) => r.reviewer));
        if (roles.has("evidence") && roles.has("expression")) resolve();
      };
      page.on("request", (req) => {
        if (!req.url().endsWith("/api/ark") || req.method() !== "POST") return;
        setTimeout(check, 20);
      });
    });

    await page.route("**/api/jobs/search", (route) =>
      route.fulfill({ status: 200, json: { ok: true, ready: true, stale: false, results: [] } }),
    );

    await page.route("**/api/ark", async (route) => {
      const body = route.request().postDataJSON();
      if (body.task === "career-chat") {
        await route.fulfill({
          json: {
            ok: true,
            model: "mock",
            content: "建议重点补齐项目指标口径，并在右侧协作区对照“实证/表达”批注直接改写。",
            toolTrace: [
              {
                id: "mock-kb-tool",
                name: "search_resume_evidence",
                label: "后端实证检索",
                status: "done",
                durationMs: 240,
                outputSummary: "命中 2 条可量化项目片段",
              },
            ],
          },
        });
        return;
      }
      if (body.task === "resume-structure") {
        await route.fulfill({
          json: {
            ok: true,
            model: "mock",
            content: JSON.stringify({
              name: "林致远",
              education: ["计算机科学本科"],
              internships: [],
              projects: ["🚀主导智能检索问答平台，将首字响应耗时降低 35%"],
              campus: [],
              honors: [],
              skills: ["TypeScript", "Python"],
              targetRoles: ["AI 应用开发实习生"],
              summary: "具备前后端与检索工程实践经验。",
            }),
          },
        });
        return;
      }
      if (body.task === "job-recommendations") {
        await route.fulfill({
          json: {
            ok: true,
            model: "mock",
            content: JSON.stringify([
              {
                id: "ai-intern",
                title: "AI 应用开发实习生",
                track: "工程研发",
                city: "北京",
                level: "实习",
                companyScenario: "大模型应用全栈开发",
                summary: "负责智能体工作台与检索链路开发",
                responsibilities: ["构建对话界面", "优化检索准确率"],
                requirements: ["熟悉 TypeScript/Python"],
                bonus: [],
                keywords: ["TypeScript", "Python"],
                priority: "高",
              },
            ]),
          },
        });
        return;
      }
      if (body.task === "resume-review") {
        const text = String(body.resumeText || "");
        const phase = text.includes("DOCX上传简历") ? "upload" : "paste";
        reviewRequests.push({
          phase,
          reviewer: body.reviewer,
          jobTitle: body.jobTitle,
          userMessage: body.userMessage,
          textLength: text.length,
        });

        if (phase === "upload" && body.reviewer === "expression" && expressionFailuresRemaining > 0) {
          expressionFailuresRemaining -= 1;
          await new Promise((resolve) => {
            releaseExpressionGate = resolve;
            setTimeout(resolve, 600);
          });
          await route.fulfill({
            status: 503,
            json: { ok: false, error: "表达审阅服务暂时繁忙，请重试" },
          });
          return;
        }

        if (body.reviewer === "evidence") {
          const span =
            makeSpan(text, "🚀主导智能检索问答平台，将首字响应耗时降低 35%") ||
            makeSpan(text, "完成 3 轮压测并落地缓存方案") ||
            { start: 0, end: Math.min(8, text.length), quote: text.slice(0, Math.min(8, text.length)) };
          await route.fulfill({
            json: {
              ok: true,
              reviewer: "evidence",
              annotations: [
                {
                  ...span,
                  comment: "包含首字节耗时下降 35%，建议补齐并发规模或测试样本量。",
                  suggestion: "🚀主导智能检索问答平台（支持 50 并发），首字响应耗时降低 35%",
                  reviewer: "evidence",
                },
              ],
              content: "实证审阅完成：核心指标存在，可补充规模约束。",
            },
          });
          return;
        }

        const span =
          makeSpan(text, "参与校园课程网站前端页面维护") ||
          makeSpan(text, "熟悉 TypeScript 与 React") ||
          { start: 0, end: Math.min(8, text.length), quote: text.slice(0, Math.min(8, text.length)) };
        await route.fulfill({
          json: {
            ok: true,
            reviewer: "expression",
            annotations: [
              {
                ...span,
                comment: "“参与维护”表达偏被动，建议改为主动负责的功能模块与收益。",
                suggestion: "独立重构校园课程网站选课模块与响应式导航，首屏加载提速 40%",
                reviewer: "expression",
              },
            ],
            content: "表达审阅完成：建议强化主动动词与量化收益。",
          },
        });
        return;
      }

      throw new Error(`未处理的测试模型任务: ${body.task}`);
    });

    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForURL("**/app");

    // 1. 默认首页即 K 小人极简个人助手对话（仅一套操作入口，无待机标签与重复工具条）
    await page.locator(".ai-assistant-page .k-character").waitFor();
    const defaultHeading = await page.locator("h1").first().innerText();
    assert.equal(defaultHeading.includes("AI 助手"), true);
    assert.equal(await page.locator(".ai-assistant-page").getByText("随时待命").count(), 0);
    assert.equal(await page.locator(".assistant-hero-collab-actions").count(), 0);
    assert.equal(await page.locator(".assistant-composer-tool").count(), 0);
    assert.equal(await page.locator(".assistant-quick-row button").count(), 4);
    assert.equal(await page.locator(".assistant-attach-btn").count(), 1);
    assert.equal(await page.locator(".ai-assistant-page").getByText("支持语音输入").count(), 0);
    await page.screenshot({ path: path.join(artifactDir, "desktop-home.png") });

    // 2. 直接问答 + 验证 AgentRuntimeTimeline 与后端 toolTrace 挂载位
    await page.locator("textarea[aria-label='AI 助手输入']").fill("结合我的简历，优先补强哪类实证？");
    await page.getByRole("button", { name: "发送", exact: true }).click();
    await page.getByText("建议重点补齐项目指标口径").waitFor();
    const chatTimeline = page.locator('.assistant-chat-panel [data-testid="agent-runtime-timeline"][data-run-scope="assistant"]');
    await chatTimeline.waitFor({ state: "visible" });
    assert.equal((await chatTimeline.getByText("后端工具").count()) >= 1, true);
    await chatTimeline.locator(".runtime-step-row", { hasText: "后端实证检索" }).click();
    await chatTimeline.getByText("命中 2 条可量化项目片段").waitFor({ state: "visible" });

    // 3. 在助手输入框附件入口直接上传支持的简历（DOCX，含 UTF-16 代理对 emoji），自动展开协作区并验证并行双发 + 局部失败恢复 + 可拖拽分栏
    const docxPath = path.join(directory, "workbench-resume.docx");
    await fs.writeFile(
      docxPath,
      await buildDocxBuffer([
        "DOCX上传简历 · 姓名：林致远",
        "🚀主导智能检索问答平台，将首字响应耗时降低 35%",
        "参与校园课程网站前端页面维护，熟悉 TypeScript 与 React",
      ]),
    );
    await page.locator("input[aria-label='选择简历文件']").setInputFiles(docxPath);
    await page.locator(".assistant-collab-pane").waitFor();
    const resizer = page.locator('.harness-split-resizer[role="separator"]');
    await resizer.waitFor({ state: "visible" });
    const beforeCollabBox = await page.locator(".assistant-collab-pane").boundingBox();
    await resizer.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const afterCollabBox = await page.locator(".assistant-collab-pane").boundingBox();
    assert.equal(Boolean(beforeCollabBox && afterCollabBox && afterCollabBox.width > beforeCollabBox.width), true);
    await resizer.dblclick();

    // 必须同时收到 evidence 与 expression 两次请求（不等对方结束才发第二个）
    await bothParallelArrived;
    const uploadPhaseRequests = reviewRequests.filter((r) => r.phase === "upload");
    assert.equal(uploadPhaseRequests.length, 2);
    assert.equal(uploadPhaseRequests.every((r) => r.userMessage === "结合我的简历，优先补强哪类实证？"), true);

    // 验证 evidence 先完成时立即渲染真实状态与 UTF-16 精确高亮，同时 expression 仍在 running 或随后独立进入 error
    await page.locator('.reviewer-progress-chip[data-reviewer="evidence"].is-done').waitFor();
    assert.equal(await page.locator("mark.collab-highlight[data-reviewer='evidence']").innerText(), "🚀主导智能检索问答平台，将首字响应耗时降低 35%");
    if (releaseExpressionGate) releaseExpressionGate();
    await page.locator('.reviewer-progress-chip[data-reviewer="expression"].is-error').waitFor();
    // 一方失败不能丢失另一方的有效高亮与批注
    assert.equal(await page.locator(".review-annotation-card[data-reviewer='evidence']").count(), 1);

    // 点击单个审阅者“失败 · 重试”，只补发 expression
    const beforeRetryCount = reviewRequests.length;
    await page.locator('.reviewer-progress-chip[data-reviewer="expression"] .reviewer-retry-link').click();
    await page.locator('.reviewer-progress-chip[data-reviewer="expression"].is-done').waitFor();
    assert.equal(reviewRequests.length, beforeRetryCount + 1);
    assert.equal(reviewRequests.at(-1).reviewer, "expression");
    assert.equal(await page.locator(".review-annotation-card").count(), 2);

    await page.waitForTimeout(240);
    await page.screenshot({ path: path.join(artifactDir, "desktop-collab.png") });

    // 4. 采纳一条建议修改原文：必须立刻替换文本并丢弃剩余过期批注，防止旧 UTF-16 偏移错位
    await page.locator(".review-annotation-card[data-reviewer='evidence']").getByRole("button", { name: "采纳建议", exact: true }).click();
    await page.locator(".collab-stale-banner").waitFor();
    assert.equal(await page.locator("mark.collab-highlight").count(), 0);
    assert.equal(await page.locator(".review-annotation-card").count(), 0);
    assert.equal((await page.locator(".resume-annotated-doc").innerText()).includes("支持 50 并发"), true);

    // 5. 测试 Liquid Glass 输入框液滴清空 + 粘贴新简历与目标岗位后触发并行双审阅
    await page.getByRole("button", { name: "粘贴 / 编辑原文", exact: true }).click();
    const targetInput = page.getByLabel("审阅目标岗位");
    await targetInput.fill("临时误填岗位");
    await page.locator(".collab-target-input-wrap button[aria-label='清空']").click();
    assert.equal(await targetInput.inputValue(), "");
    await targetInput.fill("大模型产品实习生");
    await page.getByLabel("简历原文编辑框").fill("粘贴测试简历：完成 3 轮压测并落地缓存方案；熟悉 TypeScript 与 React。");
    await page.getByRole("button", { name: "保存并双人审阅", exact: true }).click();
    await page.locator('.reviewer-progress-chip[data-reviewer="evidence"].is-done').waitFor();
    await page.locator('.reviewer-progress-chip[data-reviewer="expression"].is-done').waitFor();
    assert.equal(reviewRequests.slice(-2).every((r) => r.jobTitle === "大模型产品实习生"), true);

    // 6. 同一工作区切换至 LaTeX 编辑编译再切回原文批注
    await page.locator(".assistant-collab-pane").getByRole("tab", { name: "LaTeX 编译", exact: true }).click();
    await page.locator(".assistant-collab-pane .overleaf-workbench").waitFor();
    await page.waitForTimeout(750);
    await page.waitForFunction(() => !document.querySelector(".assistant-collab-pane [data-glass-moving], .assistant-collab-pane [data-glass-traveling]"));
    await page.screenshot({ path: path.join(artifactDir, "desktop-latex.png") });
    await page.locator(".assistant-collab-pane").getByRole("tab", { name: "原文批注", exact: true }).click();
    await page.locator("mark.collab-highlight").first().waitFor();

    // 7. 移动端 390x844 标签切换无横向溢出
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".assistant-mobile-tabs").getByRole("tab", { name: /原文批注/ }).click();
    await page.locator(".assistant-collab-pane mark.collab-highlight").first().waitFor();
    await page.waitForFunction(() => !document.querySelector("[data-glass-moving], [data-glass-traveling]"));
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(artifactDir, "mobile-collab.png") });
    const mobileNoOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    assert.equal(mobileNoOverflow, true);

    // 8. 刷新页面恢复时不得自动调用模型
    const beforeReloadReviewCount = reviewRequests.length;
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".ai-assistant-page .resume-annotated-doc").waitFor();
    assert.equal(reviewRequests.length, beforeReloadReviewCount);
    assert.equal(errors.length, 0);
    await context.close();

    // --- 场景 2：访客严格隔离验证 ---
    const guestContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const guestPage = await guestContext.newPage();
    guestPage.setDefaultTimeout(10_000);
    const guestMemoryActions = [];
    guestPage.on("request", (req) => {
      if (req.url().endsWith("/api/memory")) {
        try {
          guestMemoryActions.push(req.postDataJSON().action);
        } catch {}
      }
    });
    await guestPage.goto(base, { waitUntil: "networkidle" });
    await guestPage.getByRole("button", { name: "访客体验", exact: true }).click();
    await guestPage.locator(".ai-assistant-page .k-character").waitFor();
    await guestPage.getByRole("button", { name: "粘贴简历", exact: true }).click();
    await guestPage.getByLabel("简历原文编辑框").fill("访客临时简历文本 12345");
    await guestPage.getByRole("button", { name: "仅保存原文", exact: true }).click();
    await guestPage.locator(".resume-annotated-doc").waitFor();
    assert.equal((await guestPage.locator(".resume-annotated-doc").innerText()).includes("访客临时简历文本"), true);
    await guestPage.reload({ waitUntil: "networkidle" });
    assert.equal(await guestPage.locator(".resume-annotated-doc").count(), 0);
    const storageKeys = await guestPage.evaluate(() =>
      [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k.startsWith("kongming")),
    );
    assert.deepEqual(storageKeys, []);
    assert.deepEqual(
      guestMemoryActions.filter((a) => !["auth-status", "login-demo", "logout"].includes(a)),
      [],
    );
    await guestContext.close();

    console.log(
      JSON.stringify(
        {
          ok: true,
          defaultHeading,
          totalReviewRequests: reviewRequests.length,
          mobileNoOverflow,
          guestStorageKeys: storageKeys.length,
          screenshots: ["desktop-collab.png", "desktop-latex.png", "mobile-collab.png"],
        },
        null,
        2,
      ),
    );
  } finally {
    if (browser) await browser.close();
    child.kill();
    await once(child, "exit").catch(() => {});
    await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error) => {
  console.error(error?.stack || error);
  process.exit(1);
});
