// Usage: node scripts/build-campus-index.mjs campus.sqlite new-release-directory
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [, , database, destination, existingJsonl] = process.argv;
const db = new DatabaseSync(database, { readOnly: true });
const jobs = db.prepare("SELECT record FROM jobs ORDER BY id").all().map(row => JSON.parse(row.record));
db.close();
if (!jobs.length) throw new Error("岗位库为空");
for (const job of jobs) {
  if (job.recruitment_type === "校园平台发布" && /应届|毕业生|校园招聘|校招/.test(job.title + job.responsibilities.join(" "))) {
    job.recruitment_type = "校园招聘";
  }
}
if (existingJsonl) {
  const ids = new Set(jobs.map(job => job.id));
  for (const line of readFileSync(existingJsonl, "utf8").trim().split("\n")) {
    const job = JSON.parse(line);
    if (!ids.has(job.id)) jobs.push(job);
  }
}
const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
const tokens_by_id = {};
const document_lengths = {};
const document_frequency = Object.create(null);
let totalLength = 0;
for (const job of jobs) {
  const text = [job.title, job.title, job.job_family, job.retrieval_text].join(" ").toLowerCase();
  const tokens = Array.from(segmenter.segment(text))
    .filter(part => part.isWordLike && part.segment.length > 1).map(part => part.segment);
  tokens.push(job.job_family);
  tokens_by_id[job.id] = tokens;
  document_lengths[job.id] = tokens.length;
  totalLength += tokens.length;
  for (const term of new Set(tokens)) document_frequency[term] = (document_frequency[term] ?? 0) + 1;
}
const version_id = "campus-" + new Date().toISOString().replace(/[:.]/g, "-");
const index = join(destination, "index");
const version = join(index, "versions", version_id);
mkdirSync(version, { recursive: true });
writeFileSync(join(version, "lexical-index.json"), JSON.stringify({
  document_count: jobs.length, average_document_length: totalLength / jobs.length,
  document_frequency, document_lengths, tokens_by_id,
}));
writeFileSync(join(destination, "jobs.jsonl"), jobs.map(job => JSON.stringify(job)).join("\n") + "\n");
writeFileSync(join(index, "active-index.json"), JSON.stringify({ version_id }));
console.log(version_id, jobs.length);
