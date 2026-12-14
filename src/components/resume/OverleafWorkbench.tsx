import { isGuestId } from "../../features/identity/identityClient";
import { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Play,
  Plus,
  RefreshCw,
  Upload,
} from "lucide-react";
import type { StructuredResume } from "../../modelParsers";
import {
  base64ToPdfUrl,
  buildDefaultTexProject,
  compileLatexOnServer,
  expandTexInputs,
  parseTexFallbackDocument,
  type LatexProjectMap,
  type TexFallbackDocument,
} from "../../features/resume/latexClient";
import { GlassButton, StatusBadge } from "../lumina/GlassPrimitives";
import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator } from "@/components/liquid-glass/glass-button-group";
import { useToast } from "../lumina/ToastProvider";

type OverleafWorkbenchProps = {
  userId: string;
  resume: StructuredResume | null;
  compact?: boolean;
};

type CompilerStatus = "idle" | "compiling" | "ready" | "error" | "fallback";

const TEXT_EXT_RE = /\.(tex|cls|sty|bib|bst|txt|md)$/i;
const BINARY_EXT_RE = /\.(png|jpe?g|webp|pdf)$/i;

function readStorageProject(storageKey: string): LatexProjectMap | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, { type: "text"; content: string }>;
    if (!parsed || typeof parsed !== "object" || !Object.keys(parsed).length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function OverleafWorkbench({ userId, resume, compact = false }: OverleafWorkbenchProps) {
  const storageKey = userId && !isGuestId(userId) ? `kongming-tex-project:${userId}` : "";
  const { pushToast } = useToast();

  const [files, setFiles] = useState<LatexProjectMap>(
    () => (storageKey ? readStorageProject(storageKey) : null) ?? buildDefaultTexProject(resume),
  );
  const [entryPath, setEntryPath] = useState<string>(() => (
    files["main.tex"] ? "main.tex" : Object.keys(files).find((k) => /\.tex$/i.test(k)) || "main.tex"
  ));
  const [activePath, setActivePath] = useState<string>(() => entryPath);
  const [compileStatus, setCompileStatus] = useState<CompilerStatus>("idle");
  const [compileMessage, setCompileMessage] = useState("");
  const [serverPdfUrl, setServerPdfUrl] = useState<string | null>(null);
  const [fallbackDoc, setFallbackDoc] = useState<TexFallbackDocument | null>(
    () => parseTexFallbackDocument(expandTexInputs(entryPath, files), entryPath).doc,
  );
  const [treeCollapsed, setTreeCollapsed] = useState(compact);
  const [softWrap, setSoftWrap] = useState(compact);

  const gutterRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "");
      folderInputRef.current.setAttribute("directory", "");
    }
  }, []);

  useEffect(() => {
    if (!storageKey) return;
    try {
      const textOnly: Record<string, { type: "text"; content: string }> = {};
      for (const [k, v] of Object.entries(files)) {
        if (v.type === "text") textOnly[k] = v;
      }
      window.localStorage.setItem(storageKey, JSON.stringify(textOnly));
    } catch {
      // ignore quota limits
    }
  }, [files, storageKey]);

  useEffect(() => () => {
    if (serverPdfUrl) URL.revokeObjectURL(serverPdfUrl);
  }, [serverPdfUrl]);

  const sortedPaths = useMemo(() => (
    Object.keys(files).sort((a, b) => (a === entryPath ? -1 : b === entryPath ? 1 : a.localeCompare(b)))
  ), [files, entryPath]);

  const texEntryOptions = useMemo(() => sortedPaths.filter((p) => /\.tex$/i.test(p)), [sortedPaths]);

  const runCompile = async (targetEntry = entryPath, targetFiles = files) => {
    if (!targetFiles[targetEntry] || targetFiles[targetEntry].type !== "text") return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setCompileStatus("compiling");
    setCompileMessage("正在编译 LaTeX 工程…");

    const expanded = expandTexInputs(targetEntry, targetFiles);
    const fallbackParsed = parseTexFallbackDocument(expanded, targetEntry);
    if (fallbackParsed.doc) setFallbackDoc(fallbackParsed.doc);

    const result = await compileLatexOnServer(targetEntry, targetFiles, controller.signal);
    if (controller.signal.aborted) return;

    if (result.ok && result.pdfBase64) {
      const nextUrl = base64ToPdfUrl(result.pdfBase64);
      setServerPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setCompileStatus("ready");
      setCompileMessage("XeLaTeX 服务端编译完成");
      return;
    }

    if (!result.available) {
      if (fallbackParsed.error) {
        setCompileStatus("error");
        setCompileMessage(`语法错误：${fallbackParsed.error}`);
      } else {
        setCompileStatus("fallback");
        setCompileMessage("前端预览（未配置 XeLaTeX）");
      }
      return;
    }

    setCompileStatus("error");
    setCompileMessage(result.error || "XeLaTeX 编译存在错误，请检查源码。");
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runCompile(entryPath, files);
    }, 450);
    return () => window.clearTimeout(timer);
    // Recompile smoothly on entry or file edit
  }, [entryPath, files]);

  async function ingestFiles(fileList: FileList | null, isFolder: boolean) {
    if (!fileList?.length) return;
    const nextMap: LatexProjectMap = isFolder ? {} : { ...files };
    const uploadedTex: string[] = [];
    let firstKey = "";
    let count = 0;

    for (const file of Array.from(fileList)) {
      const rawRel = isFolder && file.webkitRelativePath
        ? file.webkitRelativePath.split("/").slice(1).join("/")
        : file.name;
      if (!rawRel || rawRel.split("/").some((part) => part.startsWith("."))) continue;

      if (TEXT_EXT_RE.test(rawRel)) {
        nextMap[rawRel] = { type: "text", content: await file.text() };
        if (!firstKey) firstKey = rawRel;
        if (/\.tex$/i.test(rawRel)) uploadedTex.push(rawRel);
        count += 1;
      } else if (BINARY_EXT_RE.test(rawRel)) {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
        const base64 = btoa(binary);
        nextMap[rawRel] = {
          type: "binary",
          base64,
          mime: file.type || "application/octet-stream",
          previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
        };
        if (!firstKey) firstKey = rawRel;
        count += 1;
      }
    }

    if (!count) {
      pushToast("未识别到 .tex / .cls / 图片等合法文件", "warning");
      return;
    }

    const detected =
      uploadedTex.find((p) => {
        const item = nextMap[p];
        return item.type === "text" && /\\documentclass/.test(item.content) && /main\.tex$/i.test(p);
      })
      || uploadedTex.find((p) => {
        const item = nextMap[p];
        return item.type === "text" && /\\documentclass/.test(item.content);
      })
      || uploadedTex[0];

    setFiles(nextMap);
    if (detected) {
      setEntryPath(detected);
      setActivePath(detected);
    } else if (firstKey) {
      setActivePath(firstKey);
    }
    pushToast(`已导入 ${count} 个工程文件`, "success");
  }

  async function exportZip(openInOverleaf: boolean) {
    const zip = new JSZip();
    for (const [name, entryObj] of Object.entries(files)) {
      if (entryObj.type === "text") {
        zip.file(name, entryObj.content);
      } else {
        zip.file(name, entryObj.base64, { base64: true });
      }
    }
    if (openInOverleaf) {
      const form = document.createElement("form");
      form.method = "POST";
      form.target = "_blank";
      form.rel = "noopener";
      form.action = "https://www.overleaf.com/docs";
      const input = document.createElement("input");
      input.name = "snip_uri";
      input.value = "data:application/zip;base64," + await zip.generateAsync({ type: "base64" });
      form.append(input);
      document.body.append(form);
      form.submit();
      form.remove();
      return;
    }
    const url = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "kongming-resume-latex.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    pushToast("已导出 LaTeX 工程压缩包 (.zip)", "success");
  }

  function handleExportPdf() {
    if (serverPdfUrl && compileStatus === "ready") {
      const link = document.createElement("a");
      link.href = serverPdfUrl;
      link.download = `${resume?.name || "孔明职配"}-简历.pdf`;
      link.click();
      return;
    }
    window.print();
  }

  const activeFile = files[activePath];
  const activeLines = activeFile?.type === "text" ? activeFile.content.split("\n").length : 1;

  return (
    <section className="overleaf-workbench" aria-label="LaTeX 工程编辑器">
      <div className="overleaf-toolbar">
        <div className="overleaf-toolbar-group">
          <GlassButton size="sm" onClick={() => setTreeCollapsed((v) => !v)}>
            {treeCollapsed ? "展开文件树" : "收起文件树"}
          </GlassButton>
          <label className="overleaf-inline-select">
            <span>入口</span>
            <select
              aria-label="工程文件"
              value={entryPath}
              onChange={(e) => {
                setEntryPath(e.target.value);
                setActivePath(e.target.value);
              }}
            >
              {texEntryOptions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </label>
          {compileMessage ? (
            <StatusBadge
              dot
              tone={compileStatus === "ready" ? "success" : compileStatus === "error" ? "danger" : compileStatus === "compiling" ? "info" : "neutral"}
            >
              {compileMessage.split("\n")[0]}
            </StatusBadge>
          ) : null}
        </div>

        <div className="overleaf-toolbar-group flex items-center gap-2 flex-wrap">
          <label className="ui-btn ui-btn--secondary ui-btn--sm" style={{ cursor: "pointer" }}>
            <Upload size={13} />
            <span>导入 .tex</span>
            <input type="file" accept=".tex" multiple hidden onChange={(e) => { void ingestFiles(e.target.files, false); e.currentTarget.value = ""; }} />
          </label>
          <label className="ui-btn ui-btn--secondary ui-btn--sm" style={{ cursor: "pointer" }}>
            <FolderOpen size={13} />
            <span>导入文件夹</span>
            <input ref={folderInputRef} type="file" multiple hidden onChange={(e) => { void ingestFiles(e.target.files, true); e.currentTarget.value = ""; }} />
          </label>
          <GlassButtonGroup aria-label="LaTeX 编译与导出工具组" size="sm" material="clear">
            <GlassButtonGroupItem
              disabled={compileStatus === "compiling"}
              onClick={() => void runCompile(entryPath, files)}
            >
              <Play size={13} />
              <span>{compileStatus === "compiling" ? "编译中" : "编译 PDF"}</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupSeparator />
            <GlassButtonGroupItem onClick={() => void exportZip(false)}>
              <Download size={13} />
              <span>下载工程</span>
            </GlassButtonGroupItem>
            <GlassButtonGroupItem onClick={() => void exportZip(true)}>
              <ExternalLink size={13} />
              <span>Overleaf</span>
            </GlassButtonGroupItem>
          </GlassButtonGroup>
          <GlassButton tone="primary" size="sm" icon={<Download size={13} />} onClick={handleExportPdf}>
            导出 PDF
          </GlassButton>
        </div>
      </div>

      <div className={`overleaf-grid ${treeCollapsed ? "is-tree-collapsed" : ""}`}>
        {!treeCollapsed ? (
          <aside className="overleaf-tree-col">
            <div className="overleaf-pane-head">
              <strong>工程文件 ({sortedPaths.length})</strong>
              <div style={{ display: "flex", gap: 4 }}>
                <GlassButton
                  size="sm"
                  tone="quiet"
                  icon={<RefreshCw size={12} />}
                  title="从当前简历结构重新生成源码"
                  onClick={() => {
                    const fresh = buildDefaultTexProject(resume);
                    setFiles(fresh);
                    setEntryPath("main.tex");
                    setActivePath("main.tex");
                    pushToast("已从结构化简历重新生成工程");
                  }}
                />
                <GlassButton
                  size="sm"
                  tone="quiet"
                  icon={<Plus size={13} />}
                  onClick={() => {
                    const name = `sections/custom-${sortedPaths.length + 1}.tex`;
                    setFiles((prev) => ({
                      ...prev,
                      [name]: { type: "text", content: `\\section*{补充模块}\n\\begin{itemize}\n  \\item 在此编写补充经历\n\\end{itemize}` },
                    }));
                    setActivePath(name);
                  }}
                >
                  新建
                </GlassButton>
              </div>
            </div>
            <div className="ui-tree-box overleaf-tree-list">
              {sortedPaths.map((filePath) => {
                const isBin = files[filePath].type === "binary";
                return (
                  <button
                    key={filePath}
                    type="button"
                    className={`ui-tree-node ${activePath === filePath ? "is-selected" : ""}`}
                    onClick={() => setActivePath(filePath)}
                  >
                    <span className="overleaf-tree-name">
                      {isBin ? <ImageIcon size={13} /> : <FileCode2 size={13} />}
                      <span>{filePath}</span>
                    </span>
                    {filePath === entryPath ? <span className="ui-badge ui-badge--info" style={{ padding: "1px 6px", fontSize: 10 }}>入口</span> : null}
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        <section className="overleaf-editor-col">
          <div className="overleaf-pane-head">
            <span className="overleaf-path-pill"><FileText size={13} /> {activePath}</span>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {activeFile?.type === "text" ? (
                <button
                  type="button"
                  className="overleaf-wrap-toggle"
                  onClick={() => setSoftWrap((v) => !v)}
                  title={softWrap ? "切换固定行号视图" : "开启源码软换行"}
                >
                  {softWrap ? "行号视图" : "软换行"}
                </button>
              ) : null}
              <small>{activeLines} 行</small>
            </div>
          </div>
          {activeFile?.type === "text" ? (
            <div className={`overleaf-code-shell ${softWrap ? "is-wrapped" : ""}`}>
              {!softWrap ? (
                <div ref={gutterRef} className="overleaf-gutter" aria-hidden="true">
                  {Array.from({ length: activeLines }, (_, i) => i + 1).join("\n")}
                </div>
              ) : null}
              <textarea
                ref={editorRef}
                className="overleaf-textarea"
                aria-label="LaTeX 源码"
                spellCheck={false}
                wrap={softWrap ? "soft" : "off"}
                value={activeFile.content}
                onScroll={() => {
                  if (gutterRef.current && editorRef.current) {
                    gutterRef.current.scrollTop = editorRef.current.scrollTop;
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setFiles((prev) => ({ ...prev, [activePath]: { type: "text", content: val } }));
                }}
              />
            </div>
          ) : (
            <div className="overleaf-binary-empty">
              {activeFile?.previewUrl ? <img src={activeFile.previewUrl} alt={activePath} /> : <ImageIcon size={28} />}
              <p>{activePath}（随工程编译挂载）</p>
            </div>
          )}
        </section>

        <section className="overleaf-preview-col">
          <div className="overleaf-pane-head">
            <strong>{serverPdfUrl && compileStatus !== "fallback" ? "PDF 预览" : "排版预览"}</strong>
          </div>

          {compileStatus === "error" ? (
            <div className="overleaf-compile-alert" role="alert">
              <pre>{compileMessage}</pre>
            </div>
          ) : null}

          {serverPdfUrl && compileStatus !== "fallback" ? (
            <object className="overleaf-pdf-object" data={serverPdfUrl} type="application/pdf" aria-label="LaTeX 编译 PDF 预览">
              <p style={{ padding: 16 }}>当前浏览器不支持内嵌 PDF，请点击右上角「导出 PDF」下载查看。</p>
            </object>
          ) : (
            <div className="overleaf-fallback-stage">
              <article className="overleaf-a4-paper">
                {fallbackDoc ? (
                  <>
                    <header className="overleaf-a4-header">
                      <h1>{fallbackDoc.name}</h1>
                      {fallbackDoc.metaLine ? <p>{fallbackDoc.metaLine}</p> : null}
                    </header>
                    {fallbackDoc.sections.map((sec) => (
                      <section key={sec.heading} className="overleaf-a4-section">
                        <h2>{sec.heading}</h2>
                        {sec.entries.map((ent, idx) => (
                          <div key={idx} className="overleaf-a4-entry">
                            <strong>{ent.org}{ent.role ? ` — ${ent.role}` : ""}</strong>
                            <span>{ent.period}</span>
                          </div>
                        ))}
                        {sec.paragraphs.map((p, idx) => <p key={idx}>{p}</p>)}
                        {sec.bullets.length ? (
                          <ul>
                            {sec.bullets.map((b, idx) => <li key={idx}>{b}</li>)}
                          </ul>
                        ) : null}
                      </section>
                    ))}
                  </>
                ) : (
                  <p style={{ color: "var(--ink-tertiary)" }}>暂无可预览内容</p>
                )}
              </article>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
