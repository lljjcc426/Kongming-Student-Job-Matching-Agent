const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright");

async function main() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "kongming-k-character-"));
  const artifactDir = path.resolve("output/verification/k-character");
  await fs.mkdir(artifactDir, { recursive: true });

  const env = {
    ...process.env,
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: "0",
    AGENT_MEMORY_DB_PATH: path.join(directory, "memory.sqlite3"),
    JOB_RAG_DATA_PATH: "",
  };
  const child = spawn(process.execPath, ["server/index.js"], { env, stdio: ["ignore", "pipe", "pipe"] });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("测试服务启动超时")), 15_000);
      child.stdout.on("data", (chunk) => {
        const match = String(chunk).match(/listening on (http:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`测试服务异常退出: ${code}`));
      });
    });

    browser = await chromium.launch({ channel: process.env.UI_BROWSER_CHANNEL || "chrome", headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("img", { name: "四个 K 围看笔记本电脑" }).waitFor();
    await page.waitForTimeout(550);
    const ensembleSkins = await page.locator(".auth-ensemble .k-character").evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-skin")),
    );
    assert.deepEqual(ensembleSkins, ["obsidian", "cobalt", "lagoon", "citrus"]);
    await page.screenshot({ path: path.join(artifactDir, "k-login-ensemble.png") });

    await page.getByRole("button", { name: "访客体验", exact: true }).click();
    await page.locator(".ai-assistant-page .k-character").waitFor();

    // 打开 K 小人样式与动效工坊浮层
    await page.getByRole("button", { name: "定制 K 小人样式与动效" }).click();
    const popover = page.getByTestId("k-companion-popover");
    await popover.waitFor({ state: "visible" });
    assert.equal(await popover.locator(".k-skin-swatch").count(), 8);
    assert.equal(await popover.locator(".k-action-chip").count(), 12);
    assert.equal(await popover.locator(".k-state-chip").count(), 6);

    // 切换琉璃光棱与丹霞莓果配色并验证 Hero 同步更新
    await popover.getByRole("button", { name: /琉璃光棱/ }).click();
    assert.equal(
      await page.locator(".k-hero-trigger .k-character").getAttribute("data-skin"),
      "prism",
    );
    await popover.getByRole("button", { name: /果冻/ }).click();
    await page.waitForFunction(() =>
      document.querySelector(".k-hero-trigger .k-character")?.getAttribute("data-gesture-sheen") === "true",
    );
    await popover.getByRole("button", { name: /比心/ }).click();
    await page.waitForFunction(() =>
      document.querySelector(".k-hero-trigger .k-character")?.getAttribute("data-accent-kind") === "heart",
    );
    const stageBox = await popover.locator(".k-customizer-stage").boundingBox();
    const accentBox = await popover.locator(".k-customizer-stage .k-floating-accent").boundingBox();
    assert.ok(stageBox && accentBox && accentBox.y >= stageBox.y - 1, "比心悬浮装饰应在预览框内部");

    await popover.getByRole("button", { name: /青瓷湖水/ }).click();
    await popover.getByRole("button", { name: "思考", exact: true }).click();
    await page.waitForTimeout(280);
    await page.waitForFunction(() => {
      const checks = [".k-hero-trigger .k-character", ".k-customizer-stage .k-character"];
      return checks.every((sel) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        const openEl = el.querySelector(".k-eyes-open");
        const happyEl = el.querySelector(".k-eyes-happy");
        return (
          el.getAttribute("data-phase") === "thinking" &&
          !el.hasAttribute("data-accent-kind") &&
          !el.hasAttribute("data-gesture-happy") &&
          openEl &&
          Number(getComputedStyle(openEl).opacity) > 0.9 &&
          happyEl &&
          Number(getComputedStyle(happyEl).opacity) < 0.1
        );
      });
    });

    // 验证桌面端浮层不遮挡欢迎标题或快捷按钮，且底部「晕眩」状态项未被截断
    const desktopPopoverBox = await popover.boundingBox();
    const greetingBox = await page.locator(".ah-empty-greeting").boundingBox();
    const starterBtnBox = await page.getByRole("button", { name: "推荐适合我的岗位" }).boundingBox();
    const dizzyBtnDesktop = await popover.getByRole("button", { name: "晕眩", exact: true }).boundingBox();
    assert.ok(desktopPopoverBox && greetingBox && starterBtnBox && dizzyBtnDesktop);
    assert.ok(
      desktopPopoverBox.x >= greetingBox.x + greetingBox.width - 1 &&
        desktopPopoverBox.x >= starterBtnBox.x + starterBtnBox.width - 1,
      "桌面端工坊浮层不应遮挡求职问题欢迎标题或快捷按钮",
    );
    assert.ok(
      dizzyBtnDesktop.y + dizzyBtnDesktop.height <= desktopPopoverBox.y + desktopPopoverBox.height + 1 &&
        dizzyBtnDesktop.y + dizzyBtnDesktop.height <= 800,
      "桌面端「晕眩」状态按钮应完整可见且未被截断",
    );
    await page.screenshot({ path: path.join(artifactDir, "k-studio-popover-desktop.png") });

    // 验证手机端 390px 展示无横向溢出且「晕眩」完整可见
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(240);
    const mobileNoOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
    );
    const mobilePopoverBox = await popover.boundingBox();
    const dizzyBtnMobile = await popover.getByRole("button", { name: "晕眩", exact: true }).boundingBox();
    assert.equal(mobileNoOverflow, true);
    assert.ok(mobilePopoverBox && dizzyBtnMobile);
    assert.ok(
      dizzyBtnMobile.y + dizzyBtnMobile.height <= mobilePopoverBox.y + mobilePopoverBox.height + 1 &&
        dizzyBtnMobile.y + dizzyBtnMobile.height <= 844,
      "移动端「晕眩」状态按钮应完整可见且未被截断",
    );
    await page.screenshot({ path: path.join(artifactDir, "k-studio-popover-mobile.png") });

    // 验证访客皮肤切换不落库
    const guestKeys = await page.evaluate(() =>
      [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k.startsWith("kongming")),
    );
    assert.deepEqual(guestKeys, []);
    assert.deepEqual(errors, []);

    console.log(
      JSON.stringify(
        {
          ok: true,
          ensembleSkins,
          skinSwatches: 8,
          gestures: 12,
          mobileNoOverflow,
          guestStorageKeys: guestKeys.length,
          screenshots: [
            "k-login-ensemble.png",
            "k-studio-popover-desktop.png",
            "k-studio-popover-mobile.png",
          ],
        },
        null,
        2,
      ),
    );
    await context.close();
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
