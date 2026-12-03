import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ALLOWED_EXTENSIONS = new Set([
  ".tex",
  ".cls",
  ".sty",
  ".bib",
  ".bst",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".pdf",
]);

const MAX_FILE_COUNT = 80;
const MAX_TOTAL_BYTES = 6 * 1024 * 1024;
const COMPILE_TIMEOUT_MS = 20_000;

const COMMON_XELATEX_PATHS = [
  process.env.XELATEX_BIN,
  path.join(os.homedir(), "Library/TinyTeX/bin/universal-darwin/xelatex"),
  "/Library/TeX/texbin/xelatex",
  "/usr/local/bin/xelatex",
  "/usr/bin/xelatex",
].filter(Boolean);

export function resolveXelatexBinary() {
  for (const candidate of COMMON_XELATEX_PATHS) {
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const dir of (process.env.PATH || "").split(path.delimiter).filter(Boolean)) {
    const candidate = path.resolve(dir, process.platform === "win32" ? "xelatex.exe" : "xelatex");
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function normalizeSafeRelPath(rawPath) {
  if (typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes("\0") || /^[A-Za-z]:/.test(trimmed) || trimmed.startsWith("/") || trimmed.startsWith("\\")) {
    return null;
  }
  const unified = trimmed.replace(/\\/g, "/");
  const segments = unified.split("/").filter((seg) => seg !== "" && seg !== ".");
  if (!segments.length) return null;
  for (const seg of segments) {
    if (seg === ".." || seg.startsWith(".")) return null;
  }
  if (segments[0].startsWith("-")) return null;
  const normalized = segments.join("/");
  const ext = path.posix.extname(normalized).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;
  return normalized;
}

function decodeFileEntry(entry) {
  if (!entry || typeof entry.path !== "string" || typeof entry.content !== "string") {
    return { error: "文件列表条目格式无效。" };
  }
  const safePath = normalizeSafeRelPath(entry.path);
  if (!safePath) return { error: `包含非法或不支持的文件路径：${entry.path}` };
  const encoding = entry.encoding === "base64" ? "base64" : entry.encoding === undefined || entry.encoding === "utf8" ? "utf8" : null;
  if (!encoding) return { error: `不支持的编码类型：${String(entry.encoding)}` };

  if (encoding === "base64") {
    const clean = entry.content.replace(/\s+/g, "");
    if (!/^[A-Za-z0-9+/=]*$/.test(clean) || clean.length % 4 !== 0) {
      return { error: `文件 Base64 内容无效：${safePath}` };
    }
    const buf = Buffer.from(clean, "base64");
    return { safePath, buffer: buf };
  }
  return { safePath, buffer: Buffer.from(entry.content, "utf8") };
}

function summarizeLatexErrors(logText) {
  const lines = String(logText || "").split(/\r?\n/);
  const hits = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith("!") || /^l\.\d+/.test(line) || /LaTeX Error:|Emergency stop/i.test(line)) {
      hits.push(line);
      if (lines[i + 1] && /^l\.\d+/.test(lines[i + 1])) {
        hits.push(lines[i + 1]);
      }
      if (hits.length >= 10) break;
    }
  }
  return hits.length ? hits.join("\n") : lines.slice(-18).join("\n").trim() || "XeLaTeX 编译失败，请检查源码语法。";
}

function runXelatexProcess(binary, tmpDir, entryPath) {
  return new Promise((resolve) => {
    const child = spawn(
      binary,
      ["-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", "-output-directory=.", entryPath],
      {
        cwd: tmpDir,
        env: {
          PATH: process.env.PATH,
          HOME: tmpDir,
          ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}),
          openin_any: "p",
          openout_any: "p",
          TEXINPUTS: `${tmpDir}//:`,
        },
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const chunks = [];
    let timedOut = false;
    let killTimer = null;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => child.kill("SIGKILL"), 2_000);
    }, COMPILE_TIMEOUT_MS);

    child.stdout.on("data", (d) => chunks.push(d));
    child.stderr.on("data", (d) => chunks.push(d));
    child.on("error", (err) => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      resolve({ code: -1, timedOut: false, output: err.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      resolve({ code: code ?? -1, timedOut, output: Buffer.concat(chunks).toString("utf8") });
    });
  });
}

export async function runLatexCompile(body = {}) {
  const binary = resolveXelatexBinary();
  if (!binary) {
    return {
      status: 501,
      payload: {
        ok: false,
        available: false,
        error: "当前运行环境未安装 xelatex，已切换至前端轻量预览。",
      },
    };
  }

  const safeEntry = normalizeSafeRelPath(body.entry);
  if (!safeEntry || !safeEntry.toLowerCase().endsWith(".tex")) {
    return { status: 400, payload: { ok: false, available: true, error: "入口文件必须为合法的 .tex 相对路径。" } };
  }
  if (!Array.isArray(body.files) || !body.files.length) {
    return { status: 400, payload: { ok: false, available: true, error: "请提供需要编译的工程文件列表。" } };
  }
  if (body.files.length > MAX_FILE_COUNT) {
    return { status: 400, payload: { ok: false, available: true, error: `工程文件数量不能超过 ${MAX_FILE_COUNT} 个。` } };
  }

  const decodedFiles = [];
  const seenPaths = new Set();
  let totalBytes = 0;

  for (const item of body.files) {
    const decoded = decodeFileEntry(item);
    if (decoded.error) {
      return { status: 400, payload: { ok: false, available: true, error: decoded.error } };
    }
    if (seenPaths.has(decoded.safePath)) {
      return { status: 400, payload: { ok: false, available: true, error: `存在重复文件路径：${decoded.safePath}` } };
    }
    seenPaths.add(decoded.safePath);
    totalBytes += decoded.buffer.byteLength;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return { status: 413, payload: { ok: false, available: true, error: "工程总大小不能超过 6 MB。" } };
    }
    decodedFiles.push(decoded);
  }

  if (!seenPaths.has(safeEntry)) {
    return { status: 400, payload: { ok: false, available: true, error: `文件列表中缺少入口文件：${safeEntry}` } };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "kongming-tex-"));
  try {
    for (const file of decodedFiles) {
      const targetPath = path.join(tmpDir, file.safePath);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, file.buffer);
    }

    const result = await runXelatexProcess(binary, tmpDir, safeEntry);
    const stem = path.parse(safeEntry).name;
    const pdfPath = path.join(tmpDir, `${stem}.pdf`);
    const logPath = path.join(tmpDir, `${stem}.log`);
    const logText = fs.existsSync(logPath) ? fs.readFileSync(logPath, "utf8") : result.output;

    if (result.timedOut) {
      return { status: 422, payload: { ok: false, available: true, error: "XeLaTeX 编译超时（超过 20 秒），请简化宏包或循环。", log: logText.slice(-2000) } };
    }
    if (result.code !== 0 || !fs.existsSync(pdfPath)) {
      return {
        status: 422,
        payload: {
          ok: false,
          available: true,
          error: summarizeLatexErrors(logText),
          log: logText.slice(-4000),
        },
      };
    }

    const pdfBase64 = fs.readFileSync(pdfPath).toString("base64");
    return {
      status: 200,
      payload: {
        ok: true,
        available: true,
        pdfBase64,
        log: logText.slice(-2000),
      },
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
