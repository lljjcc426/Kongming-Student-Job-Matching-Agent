import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { completeWithSkills } from "../server/careerSkills.js";
import { closeAgentMemoryStore, runAgentMemoryRequest } from "../server/agentMemoryCore.js";

const dir = mkdtempSync(path.join(tmpdir(), "km-skills-"));
process.env.AGENT_MEMORY_DB_PATH = path.join(dir, "memory.sqlite3");
const request = { messages: [{ role: "system", content: "求职助手" }, { role: "user", content: "环境监测" }] };
const body = { userMessage: "环境监测", resumeText: "环境科学", selectedJob: { title: "环境监测" } };
delete process.env.WEB_SEARCH_MCP_URL;
const originalFetch = globalThis.fetch;
try {
  const account = await runAgentMemoryRequest({ action: "register", nickname: "技能验证", password: "skills-test-password" });
  const context = { body, account: account.payload.identity, sessionToken: account.sessionToken, allowLocal: false };
  process.env.WEB_SEARCH_BASE_URL = "https://search.example/";
  process.env.JOB_RAG_BACKEND = "remote";
  process.env.JOB_RAG_REMOTE_BASE_URL = "https://jobs.example";
  process.env.JOB_RAG_REMOTE_TOKEN = "test-only";
  let jobRequest;
  globalThis.fetch = async (url, options) => {
    const web = String(url).startsWith(process.env.WEB_SEARCH_BASE_URL);
    if (!web) jobRequest = JSON.parse(options.body);
    return Response.json({ ok: true, results: [web ? { title: "网页结果", url: "https://example.org/jobs" }
      : { title: "环境监测", company_name: "测试公司", source_url: "https://example.org/job" }] });
  };
  async function invoke(firstText, ctx = context) {
    const calls = [];
    const result = await completeWithSkills(request, ctx, async input => {
      calls.push(input);
      return { status: 200, payload: { ok: true, content: calls.length === 1 ? firstText : "最终答复",
        usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 } } };
    });
    assert.equal(result.payload.usage.totalTokens, calls.length * 3);
    return calls;
  }
  assert.equal((await invoke("直接答复")).length, 1);
  for (const [tool, expected] of Object.entries({ resume_extract: "环境科学", resume_analysis: "环境监测",
    job_company: "测试公司", web_search: "网页结果", memory: "summary", interview: "[]", growth: '"plan":null' })) {
    const calls = await invoke(JSON.stringify({ tool, query: "环境监测" }));
    assert.ok(calls[1].messages.at(-1).content.includes(expected), tool);
  }
  assert.equal(jobRequest.rerank, false);
  const loop = await completeWithSkills(request, context, async () => ({
    status: 200, payload: { ok: true, content: '{"tool":"resume_extract"}' },
  }));
  assert.equal(loop.status, 502);
  for (const [tool, ctx] of [["memory", { ...context, account: { accountKind: "demo" } }],
    ["web_search", { ...context, body: { ...body, agentRole: "interviewer" } }]]) {
    const calls = await invoke(JSON.stringify({ tool, query: "环境监测" }), ctx);
    assert.match(calls[1].messages.at(-1).content, /unavailable/);
  }
  globalThis.fetch = async () => { throw Error("offline"); };
  const offline = await invoke('{"tool":"web_search","query":"环境监测"}');
  assert.match(offline[1].messages.at(-1).content, /unavailable/);
  process.env.WEB_SEARCH_MCP_URL = "http://127.0.0.1:4496/mcp";
  const requests = [];
  const source = "https://example.org/campus";
  globalThis.fetch = async (_url, options) => {
    const { params } = JSON.parse(options.body);
    requests.push(params);
    const data = params.name === "web_search" ? {
      queries: [{ status: "ok" }, { status: "unavailable" }],
      candidates: [
        { url: source + "?utm_campaign=a", title: "环境监测历史公告" },
        { url: source + "#duplicate" },
        { url: "https://example.org/archive" },
        { url: "javascript:void(0)" },
      ],
    } : { pages: [
      { source, url: source, cache: "stale", paragraphs: [{ p: 1, text: "报名已截止" }] },
      { source: "https://example.org/archive", error: "timeout" },
    ] };
    return Response.json({ result: { content: [{ type: "text", text: JSON.stringify(data) }] } });
  };
  const mixed = await invoke(JSON.stringify({ calls: [
    { tool: "web_search", query: "环境监测" },
    { tool: "web_read", queries: ["环境监测", "环境监测 招聘", "私有信息", "13800000000"] },
    { tool: "resume_extract" },
  ] }));
  assert.deepEqual(requests.map(p => p.name), ["web_search", "web_read"]);
  assert.deepEqual(requests[0].arguments.queries, ["环境监测", "环境监测 招聘"]);
  assert.deepEqual(requests[1].arguments.sources, [source, "https://example.org/archive"]);
  const evidence = mixed[1].messages.at(-1).content;
  for (const value of ["报名已截止", "partial", "stale", "环境科学"]) assert.ok(evidence.includes(value));
  const denied = await invoke('{"tool":"web_read","query":"环境科学"}');
  assert.match(denied[1].messages.at(-1).content, /unavailable/);
  assert.equal(requests.length, 2);
  console.log("八项工具、并行调度、来源去重、过期证据、部分失败、角色权限、访客隔离和用量合计通过。");
} finally {
  globalThis.fetch = originalFetch;
  closeAgentMemoryStore();
  rmSync(dir, { recursive: true, force: true });
}
