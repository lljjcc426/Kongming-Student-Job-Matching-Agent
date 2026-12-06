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
const originalFetch = globalThis.fetch;
try {
  const account = await runAgentMemoryRequest({ action: "register", nickname: "技能验证", password: "skills-test-password" });
  const context = { body, account: account.payload.identity, sessionToken: account.sessionToken, allowLocal: false };
  process.env.WEB_SEARCH_BASE_URL = "https://search.example/";
  process.env.JOB_RAG_BACKEND = "remote";
  process.env.JOB_RAG_REMOTE_BASE_URL = "https://jobs.example";
  process.env.JOB_RAG_REMOTE_TOKEN = "test-only";
  globalThis.fetch = async url => {
    const web = String(url).startsWith(process.env.WEB_SEARCH_BASE_URL);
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
  for (const [tool, ctx] of [["memory", { ...context, account: { accountKind: "demo" } }],
    ["web_search", { ...context, body: { ...body, agentRole: "interviewer" } }]]) {
    const calls = await invoke(JSON.stringify({ tool, query: "环境监测" }), ctx);
    assert.match(calls[1].messages.at(-1).content, /unavailable/);
  }
  globalThis.fetch = async () => { throw Error("offline"); };
  const offline = await invoke('{"tool":"web_search","query":"环境监测"}');
  assert.match(offline[1].messages.at(-1).content, /unavailable/);
  console.log("七项工具、单轮直答、角色权限、访客隔离、失败回退及用量合计通过。");
} finally {
  globalThis.fetch = originalFetch;
  closeAgentMemoryStore();
  rmSync(dir, { recursive: true, force: true });
}
