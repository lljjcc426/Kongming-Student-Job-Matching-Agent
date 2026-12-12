const publicKeyword = value => typeof value === "string" && value.length >= 2 && value.length <= 80
  && !/[@:/\\]|\d{5}|(?:\d[\s-]*){7}|电话|身份证|邮箱|住址|微信|姓名/i.test(value);

export function searchTerms(call, body) {
  const sources = [body.userMessage, body.selectedJob?.title, body.selectedJob?.city, body.selectedJob?.company]
    .filter(value => typeof value === "string");
  const terms = Array.isArray(call.queries) ? call.queries : [call.query];
  return [...new Set(terms.filter(term => typeof term === "string").map(term => term.trim())
    .filter(term => publicKeyword(term) && term.split(/\s+/).every(word =>
      sources.some(source => source.includes(word)) || ["招聘", "公告", "校招", "实习", "官网"].includes(word))))].slice(0, 3);
}

async function campusJobs(title, signal) {
  const params = new URLSearchParams({ jobName: title, offset: "1", limit: "4" });
  const response = await fetch("https://www.ncss.cn/student/jobs/jobslist/ajax/?" + params, { signal });
  if (!response.ok) throw Error("就业平台暂不可用");
  const payload = await response.json();
  return payload.data.list.filter(item => item.recName && item.jobName && typeof item.jobId === "string"
    && /^[a-z0-9-]+$/i.test(item.jobId)).slice(0, 4).map(item => ({
      company: item.recName,
      url: "https://www.ncss.cn/student/jobs/" + item.jobId + "/detail.html",
      note: [item.jobName, item.areaCodeName].filter(Boolean).join(" · "),
      published: item.publishDate,
    }));
}

function deadline(ms, parent) {
  const timeout = AbortSignal.timeout(ms);
  return parent ? AbortSignal.any([timeout, parent]) : timeout;
}

export async function recruitingLinks(jobs, parent) {
  const requests = new Map();
  const signal = deadline(5000, parent);
  return Promise.all(jobs.map(job => {
    const title = typeof job?.title === "string" ? job.title.trim() : "";
    if (!publicKeyword(title)) return [];
    if (!requests.has(title) && requests.size < 6) {
      requests.set(title, campusJobs(title, signal).catch(() => []));
    }
    return requests.get(title) ?? [];
  }));
}

// agent-web-search runs stateless FastMCP with JSON responses.
async function gateway(name, args, signal) {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (process.env.WEB_SEARCH_MCP_TOKEN) headers.authorization = "Bearer " + process.env.WEB_SEARCH_MCP_TOKEN;
  const response = await fetch(process.env.WEB_SEARCH_MCP_URL, {
    method: "POST", headers, signal, redirect: "error",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  if (!response.ok) throw Error("检索服务不可用");
  const { result } = await response.json();
  if (!result || result.isError) throw Error("检索未完成");
  return result.structuredContent ?? JSON.parse(result.content[0].text);
}

function candidates(rows) {
  const unique = new Map();
  for (const item of rows) {
    const url = URL.parse(item?.url);
    if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) continue;
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
    }
    if (unique.has(url.href)) continue;
    unique.set(url.href, {
      url: url.href, title: String(item.title || item.note || "").slice(0, 140),
      excerpt: String(item.snippet || item.content || item.company || "").slice(0, 280),
      published: item.published,
    });
    if (unique.size === 6) break;
  }
  return [...unique.values()];
}

async function searchOne(query, signal) {
  if (!process.env.WEB_SEARCH_BASE_URL) return campusJobs(query, signal);
  const url = new URL("search", process.env.WEB_SEARCH_BASE_URL.replace(/\/?$/, "/"));
  url.search = new URLSearchParams({ q: query, format: "json" }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error("搜索引擎不可用");
  const { results } = await response.json();
  return results.slice(0, 4);
}

export async function researchJobs(queries, read = false, parent) {
  const signal = deadline(12000, parent);
  let results;
  let partial = false;
  if (process.env.WEB_SEARCH_MCP_URL) {
    const search = await gateway("web_search", { queries, limit: 4, scope: "web" }, signal);
    results = candidates(search.candidates);
    partial = search.queries.some(row => ["partial", "unavailable"].includes(row.status));
    if (read && results.length) {
      // Read only URLs returned by this search. Never accept a model-provided URL.
      const sources = results.slice(0, 3).map(item => item.url);
      const pages = await gateway("web_read", {
        sources, query: queries.join(" ") + " 招聘条件 岗位职责 报名截止日期", limit: 2,
      }, signal).catch(() => null);
      for (const item of results.slice(0, 3)) {
        const page = pages?.pages?.find(p => p.source === item.url);
        if (!page?.paragraphs?.length) {
          partial = true;
          continue;
        }
        item.original = page.paragraphs.slice(0, 2).map(p => String(p.text).slice(0, 330));
        item.stale = page.cache === "stale";
        if (/^https?:\/\//i.test(page.url)) item.url = page.url;
      }
    }
  } else {
    const batches = await Promise.allSettled(queries.map(q => searchOne(q, deadline(5000, parent))));
    partial = batches.some(batch => batch.status === "rejected");
    results = candidates(batches.flatMap(batch => batch.status === "fulfilled" ? batch.value : []));
  }
  return {
    source: process.env.WEB_SEARCH_MCP_URL ? "agent-web-search" : process.env.WEB_SEARCH_BASE_URL ? "SearXNG" : "国家大学生就业服务平台",
    status: results.length ? (partial ? "partial" : "ok") : partial ? "unavailable" : "empty",
    results,
  };
}
