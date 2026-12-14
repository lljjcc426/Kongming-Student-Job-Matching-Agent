import type { StructuredResume } from "../../modelParsers";

export type LatexProjectFile =
  | {
      type: "text";
      content: string;
    }
  | {
      type: "binary";
      base64: string;
      mime: string;
      previewUrl?: string;
    };

export type LatexProjectMap = Record<string, LatexProjectFile>;

export type LatexCompileResult = {
  ok: boolean;
  available: boolean;
  pdfBase64?: string;
  error?: string;
  log?: string;
};

export type TexFallbackSection = {
  heading: string;
  entries: Array<{ org: string; role: string; period: string; meta: string }>;
  paragraphs: string[];
  bullets: string[];
};

export type TexFallbackDocument = {
  name: string;
  role: string;
  metaLine: string;
  sections: TexFallbackSection[];
};

export function escapeLatex(text: string): string {
  return text.replace(/[\\{}%&#$_^~]/g, (ch) => {
    if (ch === "\\") return "\\textbackslash{}";
    if (ch === "^") return "\\textasciicircum{}";
    if (ch === "~") return "\\textasciitilde{}";
    return `\\${ch}`;
  });
}

export function buildDefaultTexProject(resume: StructuredResume | null): LatexProjectMap {
  const name = resume?.name?.trim() || "张明";
  const roles = resume?.targetRoles?.filter(Boolean).join(" / ") || "前端开发 / AI 应用实习生";
  const contact = (resume?.basicInfo || [])
    .filter((line) => !/^(姓名|求职意向|意向岗位|目标岗位|期望职位|个人简介|个人总结|自我评价|简介)\s*[:：]/.test(line))
    .slice(0, 3)
    .map(escapeLatex)
    .join(" \\textbar{} ");

  const summary = resume?.summary?.trim()
    || (resume?.basicInfo || []).find((line) => /^(个人简介|个人总结)\s*[:：]/.test(line))?.replace(/^[^:：]+[:：]\s*/, "")
    || "具备扎实工程基础与跨模块协作实践经验，注重指标驱动与代码质量。";

  const education = resume?.education?.length
    ? resume.education
    : ["示例大学 | 计算机科学与技术（本科） | 2022.09 -- 2026.06"];
  const experience = [...(resume?.internships || []), ...(resume?.projects || [])];
  const experienceLines = experience.length
    ? experience
    : ["校园智能协作平台 | 核心开发 | 2025.03 -- 2025.08 | 负责核心前端模块与检索交互优化"];
  const skillItems = Array.from(
    new Set(
      [
        resume?.skills?.length ? `核心技能：${resume.skills.join("、")}` : "",
        ...(resume?.competitions || []),
        ...(resume?.certificates || []),
        ...(resume?.languages || []),
        ...(resume?.honors || []),
      ]
        .map((item) => String(item || "").trim())
        .filter(Boolean),
    ),
  );

  return {
    "main.tex": {
      type: "text",
      content: [
        "% !TeX program = xelatex",
        "\\documentclass[UTF8,a4paper]{ctexart}",
        "\\usepackage[margin=1.6cm]{geometry}",
        "\\usepackage{enumitem}",
        "\\setlist[itemize]{leftmargin=1.4em,itemsep=2pt,topsep=3pt}",
        "\\pagestyle{empty}",
        "",
        "\\begin{document}",
        `{\\LARGE\\bfseries ${escapeLatex(name)}} \\quad {\\large ${escapeLatex(roles)}}\\par`,
        contact ? `\\vspace{4pt}\\small ${contact}\\par` : "",
        "\\vspace{6pt}\\hrule\\vspace{6pt}",
        "",
        "\\section*{个人总结}",
        escapeLatex(summary),
        "",
        "\\input{sections/education}",
        "\\input{sections/experience}",
        "\\input{sections/skills}",
        "\\end{document}",
      ].filter(Boolean).join("\n"),
    },
    "sections/education.tex": {
      type: "text",
      content: [
        "\\section*{教育经历}",
        "\\begin{itemize}",
        ...education.map((item) => `  \\item ${escapeLatex(item)}`),
        "\\end{itemize}",
      ].join("\n"),
    },
    "sections/experience.tex": {
      type: "text",
      content: [
        "\\section*{实习与项目经历}",
        "\\begin{itemize}",
        ...experienceLines.map((item) => `  \\item ${escapeLatex(item)}`),
        "\\end{itemize}",
      ].join("\n"),
    },
    "sections/skills.tex": {
      type: "text",
      content: [
        "\\section*{技能与荣誉证书}",
        "\\begin{itemize}",
        ...(skillItems.length ? skillItems : ["待补充技能、竞赛或语言能力"]).map((item) => `  \\item ${escapeLatex(item)}`),
        "\\end{itemize}",
      ].join("\n"),
    },
  };
}

export async function compileLatexOnServer(
  entry: string,
  files: LatexProjectMap,
  signal?: AbortSignal,
): Promise<LatexCompileResult> {
  const payloadFiles = Object.entries(files).map(([filePath, entryObj]) => (
    entryObj.type === "text"
      ? { path: filePath, content: entryObj.content, encoding: "utf8" as const }
      : { path: filePath, content: entryObj.base64, encoding: "base64" as const }
  ));

  try {
    const response = await fetch("/api/latex/compile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entry, files: payloadFiles }),
      signal,
    });
    const data = await response.json().catch(() => ({})) as Partial<LatexCompileResult>;
    return {
      ok: Boolean(response.ok && data.ok),
      available: data.available ?? response.status !== 501,
      pdfBase64: data.pdfBase64,
      error: data.error,
      log: data.log,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    return {
      ok: false,
      available: false,
      error: "编译服务暂不可达，已切换至前端轻量预览。",
    };
  }
}

export function base64ToPdfUrl(base64: string): string {
  const clean = base64.replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}

export function expandTexInputs(
  entryPath: string,
  files: LatexProjectMap,
  depth = 0,
  visited = new Set<string>(),
): string {
  if (depth > 8 || visited.has(entryPath)) return "";
  const fileObj = files[entryPath];
  if (!fileObj || fileObj.type !== "text") return "";
  const nextVisited = new Set(visited);
  nextVisited.add(entryPath);

  return fileObj.content.replace(/\\(?:input|include)\{([^}]+)\}/g, (_all, rawTarget: string) => {
    const cleaned = rawTarget.trim().replace(/^\.\//, "");
    const base = cleaned.split("/").pop() || "";
    const candidate = [cleaned, `${cleaned}.tex`, base, `${base}.tex`].find((key) => key && files[key]?.type === "text");
    if (!candidate) return `% [未找到引用文件: ${rawTarget}]`;
    return expandTexInputs(candidate, files, depth + 1, nextVisited);
  });
}

function stripLatexInline(raw: string): string {
  return raw
    .replace(/\\textbackslash\{\}/g, "\\")
    .replace(/\\textasciicircum\{\}/g, "^")
    .replace(/\\textasciitilde\{\}/g, "~")
    .replace(/\\textbar\{\}/g, " | ")
    .replace(/\\([%&#$_])/g, "$1")
    .replace(/\\(?:vspace|hspace|color)\*?\{[^}]*\}/g, " ")
    .replace(/\\(?:textbf|emph|textit|texttt|underline|mbox)\{([^}]*)\}/g, "$1")
    .replace(/\\(?:href|textcolor)\{[^}]+\}\{([^}]*)\}/g, "$1")
    .replace(
      /\\(?:Huge|huge|LARGE|Large|large|normalsize|small|footnotesize|scriptsize|tiny|bfseries|mdseries|itshape|upshape|rmfamily|sffamily|ttfamily|centering|raggedright|raggedleft|noindent|hrule|par|quad|qquad|hfill|vfill|newpage|clearpage|pagebreak)(?![a-zA-Z])\s*/g,
      " ",
    )
    .replace(/\\\\/g, " ")
    .replace(/[{}]/g, "")
    .replace(/--/g, "–")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseTexFallbackDocument(expanded: string, entryName: string): {
  error: string;
  doc: TexFallbackDocument | null;
} {
  let depth = 0;
  let lineNum = 1;
  let openLine = 1;
  for (let i = 0; i < expanded.length; i += 1) {
    const ch = expanded[i];
    if (ch === "\n") lineNum += 1;
    if (ch === "{" && expanded[i - 1] !== "\\") {
      if (depth === 0) openLine = lineNum;
      depth += 1;
    } else if (ch === "}" && expanded[i - 1] !== "\\") {
      depth -= 1;
      if (depth < 0) return { error: `第 ${lineNum} 行存在多余的 }`, doc: null };
    }
  }
  if (depth > 0) return { error: `第 ${openLine} 行附近存在未闭合的 {`, doc: null };

  const withoutComments = expanded
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|[^\\])%.*$/, "$1"))
    .join("\n");
  const bodyMatch = withoutComments.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : withoutComments;

  const sectionMatches = [...body.matchAll(/\\section\*?\{([^}]+)\}/g)];
  const preambleText = stripLatexInline(sectionMatches.length ? body.slice(0, sectionMatches[0].index) : body.split("\n").slice(0, 3).join(" "));
  const firstParts = preambleText.split(" ").filter(Boolean);

  const sections: TexFallbackSection[] = [];
  if (!sectionMatches.length) {
    sections.push({
      heading: "正文内容",
      entries: [],
      paragraphs: body.split(/\r?\n/).map(stripLatexInline).filter(Boolean),
      bullets: [],
    });
  } else {
    for (let i = 0; i < sectionMatches.length; i += 1) {
      const heading = stripLatexInline(sectionMatches[i][1]);
      const start = (sectionMatches[i].index ?? 0) + sectionMatches[i][0].length;
      const end = i + 1 < sectionMatches.length ? sectionMatches[i + 1].index : body.length;
      const chunk = body.slice(start, end);
      const bullets: string[] = [];
      const paragraphs: string[] = [];
      const entries: TexFallbackSection["entries"] = [];

      for (const rawLine of chunk.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line === "\\begin{itemize}" || line === "\\end{itemize}") continue;
        if (line.startsWith("\\item")) {
          const itemText = stripLatexInline(line.replace(/^\\item\s*/, ""));
          if (itemText) bullets.push(itemText);
        } else if (line.startsWith("\\cventry")) {
          const parts = [...line.matchAll(/\{([^}]*)\}/g)].map((m) => stripLatexInline(m[1]));
          entries.push({ org: parts[0] || "", role: parts[1] || "", period: parts[2] || "", meta: parts[3] || "" });
        } else {
          const text = stripLatexInline(line);
          if (text) paragraphs.push(text);
        }
      }
      sections.push({ heading, entries, paragraphs, bullets });
    }
  }

  return {
    error: "",
    doc: {
      name: firstParts[0] || entryName.replace(/\.tex$/i, ""),
      role: firstParts.slice(1, 4).join(" "),
      metaLine: firstParts.slice(1).join(" "),
      sections,
    },
  };
}
