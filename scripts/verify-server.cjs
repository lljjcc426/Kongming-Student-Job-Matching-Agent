const assert = require("node:assert/strict");
const { once } = require("node:events");
const { mkdtemp, writeFile, mkdir, rm } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

async function main() {
  const root = await mkdtemp(path.join(os.tmpdir(), "kongming-http-"));
  process.env.AGENT_MEMORY_DB_PATH = path.join(root, "memory.sqlite3");
  const { createApp } = await import("../server/app.js");
  const { closeAgentMemoryStore } = await import("../server/agentMemoryCore.js");
  const dist = path.join(root, "dist");
  await mkdir(path.join(dist, "assets"), { recursive: true });
  await writeFile(path.join(dist, "index.html"), "<!doctype html><title>Kongming</title>");
  await writeFile(path.join(dist, "assets", "demo.mp4"), "0123456789");
  await writeFile(path.join(root, ".env"), "MODEL_API_KEY=private-test-value");
  const server = createApp({ distPath: dist }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/api/health`);
    assert.deepEqual(await health.json(), { ok: true });
    assert.match(health.headers.get("cache-control"), /no-store/);
    const route = await fetch(`${base}/interview`);
    assert.match(await route.text(), /<title>Kongming/);
    const range = await fetch(`${base}/assets/demo.mp4`, { headers: { Range: "bytes=2-5" } });
    assert.equal(range.status, 206);
    assert.equal(await range.text(), "2345");
    for (const routePath of ["/.env", "/server/modelProvider.js", "/assets/missing.js"]) {
      assert.equal((await fetch(`${base}${routePath}`)).status, 404, routePath);
    }
    assert.equal((await fetch(`${base}/api/ark`)).status, 401);
    const guest = await fetch(`${base}/api/memory`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "login-demo" }) });
    await guest.json();
    const cookie = guest.headers.get("set-cookie").split(";")[0];
    const speech = (withCookie = true) => fetch(base + "/api/tts", {
      method: "POST", headers: { "Content-Type": "application/json", ...(withCookie && { Cookie: cookie }) },
      body: JSON.stringify({ text: "你好" }),
    });
    delete process.env.TTS_BASE_URL;
    assert.equal((await speech(false)).status, 401);
    const unavailable = await speech();
    assert.equal(unavailable.status, 503);
    assert.equal((await unavailable.json()).fallback, "browser");
    const upstream = require("node:http").createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "audio/mpeg" });
      res.end("fixture-audio");
    }).listen(0, "127.0.0.1");
    await once(upstream, "listening");
    try {
      Object.assign(process.env, { TTS_BASE_URL: "http://127.0.0.1:" + upstream.address().port, TTS_MODEL: "fixture", TTS_VOICE: "fixture", TTS_API_KEY: "" });
      const audio = await speech();
      assert.equal(audio.status, 200);
      assert.equal(audio.headers.get("content-type"), "audio/mpeg");
      assert.equal(await audio.text(), "fixture-audio");
    } finally { await new Promise(resolve => upstream.close(resolve)); }
    assert.equal((await fetch(`${base}/api/ark`, { headers: { Cookie: cookie } })).status, 405);
    assert.equal((await fetch(`${base}/api/missing`, { headers: { Cookie: cookie } })).status, 404);
    const invalid = await fetch(`${base}/api/ark`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{invalid",
    });
    assert.equal(invalid.status, 400);
    assert.deepEqual(await invalid.json(), { ok: false, error: "请求 JSON 格式不正确。" });
    const oversized = await fetch(`${base}/api/ark`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "x".repeat(8 * 1024 * 1024) }),
    });
    assert.equal(oversized.status, 413);
    const validation = await fetch(`${base}/api/ark`, {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ task: "invalid-task" }),
    });
    assert.equal(validation.status, 400);

    // 验证 /api/latex/compile 鉴权、路径安全校验与实时编译/降级边界
    assert.equal((await fetch(`${base}/api/latex/compile`, { method: "POST" })).status, 401);
    assert.equal((await fetch(`${base}/api/latex/compile`, { headers: { Cookie: cookie } })).status, 405);
    const badPath = await fetch(`${base}/api/latex/compile`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ entry: "../evil.tex", files: [{ path: "../evil.tex", content: "hi" }] }),
    });
    assert.ok([400, 501].includes(badPath.status), `unexpected status for badPath: ${badPath.status}`);

    const latexCompile = await fetch(`${base}/api/latex/compile`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        entry: "main.tex",
        files: [
          { path: "main.tex", content: "\\documentclass{article}\\begin{document}\\input{sections/intro}\\end{document}" },
          { path: "sections/intro.tex", content: "Kongming LaTeX Compile Fixture" },
        ],
      }),
    });
    const latexBody = await latexCompile.json();
    if (latexCompile.status === 200) {
      assert.equal(latexBody.ok, true);
      assert.equal(latexBody.available, true);
      assert.ok(Buffer.from(latexBody.pdfBase64, "base64").subarray(0, 5).toString("ascii") === "%PDF-");
      const brokenTex = await fetch(`${base}/api/latex/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          entry: "main.tex",
          files: [{ path: "main.tex", content: "\\documentclass{article}\\begin{document}\\undefinedcmd{\\end{document}" }],
        }),
      });
      assert.equal(brokenTex.status, 422);
    } else {
      assert.equal(latexCompile.status, 501);
      assert.equal(latexBody.available, false);
    }

    console.log("生产 HTTP 服务验证通过：API 路由、SPA 刷新、媒体分段、私有文件隔离、LaTeX 编译及请求错误处理。");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    closeAgentMemoryStore();
    await rm(root, { recursive: true, force: true });
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
