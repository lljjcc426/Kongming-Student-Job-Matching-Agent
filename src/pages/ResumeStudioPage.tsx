import {
  lazy,
  Suspense,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  BriefcaseBusiness,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  PanelRight,
  RotateCcw,
  ScanText,
  Sparkles,
  Upload,
} from "lucide-react";
import type { AsyncStatus, PipelineStep } from "../app/types";
import type { Job } from "../data";
import type { MatchResult } from "../matchEngine";
import type { OriginalResumePreview } from "../features/resume/types";
import type { StructuredResume } from "../modelParsers";
import { findOcrHighlightRects } from "../ocrHighlight";
import type { OcrDocument } from "../ocrTypes";
import { findResumeHighlightRanges, RESUME_FIELD_LABELS, type ResumeFieldKey } from "../resumeHighlight";
import type { OptimizedResumeDraft } from "../resumeOptimizer";
import { GlassButton, GlassInput, SegmentedControl, StatusBadge } from "../components/lumina/GlassPrimitives";
import { WorkbenchDrawer } from "../components/lumina/PorcelainPrimitives";
import { useToast } from "../components/lumina/ToastProvider";
import { WorkbenchHeaderActions } from "../components/layout/WorkbenchShell";
import ResumeProfileAnalysis from "../components/ResumeProfileAnalysis";
import OverleafWorkbench from "../components/resume/OverleafWorkbench";
import { ResumePipelineStatus } from "../components/status/PipelineStatus";
import AgentRuntimeTimeline from "../components/runtime/AgentRuntimeTimeline";

const ResumePdfPreview = lazy(() => import("./ResumePdfPreview"));

type ResumeStudioPageProps = {
  userId: string;
  original: OriginalResumePreview;
  originalText: string;
  ocrDocument: OcrDocument | null;
  resume: StructuredResume | null;
  resumeText: string;
  hasResume: boolean;
  resumeSource: string;
  modelStatus: AsyncStatus;
  modelMessage?: string;
  pipelineStep: PipelineStep;
  uploadMessage: string;
  isUploading: boolean;
  isGenerating: boolean;
  rankedJobs: Job[];
  selectedJob: Job;
  matchResult: MatchResult;
  optimizedDraft: OptimizedResumeDraft;
  copyStatus: string;
  onChange: (resume: StructuredResume) => void;
  onUpload: (file?: File) => void | Promise<void>;
  onGenerateRecommendations: () => void;
  onSelectJob: (jobId: string) => void;
  onCopyDraft: () => void;
  onApplySummary: () => void;
  onDownloadReport: () => void;
  onOpenJobs: () => void;
};

type ListField = ResumeFieldKey;
type StudioMode = "normal" | "tex";
type LeftViewTab = "portrait" | "edit" | "original";
type InspectorTab = "tailor" | "proof";

const EMPTY_RESUME: StructuredResume = {
  basicInfo: [],
  competitions: [],
  certificates: [],
  languages: [],
  socialAccounts: [],
  name: "",
  education: [],
  internships: [],
  projects: [],
  campus: [],
  honors: [],
  skills: [],
  targetRoles: [],
  summary: "",
};

const EDITOR_FIELDS: Array<{
  key: ListField;
  label: string;
  placeholder: string;
  rows: number;
}> = [
  { key: "basicInfo", label: "基础信息", placeholder: "每行填写一项，例如：姓名：张明", rows: 3 },
  { key: "education", label: "教育经历", placeholder: "每行填写一段教育经历", rows: 2 },
  { key: "projects", label: "项目经历", placeholder: "每行填写一段项目经历", rows: 3 },
  { key: "competitions", label: "竞赛经历", placeholder: "每行填写一段竞赛经历", rows: 2 },
  { key: "certificates", label: "证书认证", placeholder: "每行填写一项证书或认证", rows: 2 },
  { key: "languages", label: "语言能力", placeholder: "每行填写一种语言及熟练度", rows: 2 },
];

function HighlightedOriginalText({
  text,
  activeField,
  resume,
}: {
  text: string;
  activeField: ResumeFieldKey | null;
  resume: StructuredResume;
}) {
  const ranges = useMemo(
    () => (activeField ? findResumeHighlightRanges(text, activeField, resume) : []),
    [text, resume, activeField],
  );
  if (!ranges.length) return <>{text}</>;
  let cursor = 0;
  const parts = [];
  for (const range of ranges) {
    if (range.start > cursor) parts.push(<span key={`p-${cursor}`}>{text.slice(cursor, range.start)}</span>);
    parts.push(<mark key={`m-${range.start}`} className="resume-text-highlight">{text.slice(range.start, range.end)}</mark>);
    cursor = range.end;
  }
  if (cursor < text.length) parts.push(<span key={`t-${cursor}`}>{text.slice(cursor)}</span>);
  return <>{parts}</>;
}

function OriginalComparisonView({
  original,
  originalText,
  ocrDocument,
  onUpload,
  uploadMessage,
  isUploading,
  activeField,
  resume,
}: {
  original: OriginalResumePreview;
  originalText: string;
  ocrDocument: OcrDocument | null;
  onUpload: (file?: File) => void | Promise<void>;
  uploadMessage: string;
  isUploading: boolean;
  activeField: ResumeFieldKey | null;
  resume: StructuredResume;
}) {
  const [dragging, setDragging] = useState(false);
  const imageRects = useMemo(
    () => (activeField && ocrDocument?.pages[0] ? findOcrHighlightRects(ocrDocument.pages[0], activeField, resume) : []),
    [ocrDocument, resume, activeField],
  );

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!isUploading) void onUpload(event.dataTransfer.files?.[0]);
  };

  if (!originalText.trim() && !original.url) {
    return (
      <div
        className={`ui-dropzone ${dragging ? "is-dragover" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <FileText size={24} style={{ color: "var(--lg-accent)" }} />
        <strong>暂无原件</strong>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--lg-ink-secondary)" }}>{uploadMessage}</p>
      </div>
    );
  }

  return (
    <div className="resume-original-workspace">
      {activeField ? (
        <div className="resume-highlight-guide">
          <ScanText size={14} />
          <span>{`正在对照「${RESUME_FIELD_LABELS[activeField]}」原文位置`}</span>
        </div>
      ) : null}
      {original.kind === "pdf" && original.url ? (
        <Suspense fallback={<div className="resume-pdf-status">正在准备 PDF 原件画布…</div>}>
          <ResumePdfPreview url={original.url} name={original.name} activeField={activeField} resume={resume} ocrDocument={ocrDocument} />
        </Suspense>
      ) : null}
      {original.kind === "image" && original.url ? (
        <div className="resume-original-media">
          <div className="resume-image-stage">
            <img className="resume-original-image" src={original.url} alt={original.name || "简历图片"} />
            {imageRects.length ? (
              <div className="resume-ocr-overlay" aria-hidden="true">
                {imageRects.map((rect, idx) => (
                  <span key={`${rect.left}-${idx}`} style={{ left: `${rect.left * 100}%`, top: `${rect.top * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} />
                ))}
              </div>
            ) : null}
          </div>
          {originalText ? <pre className="resume-original-text"><HighlightedOriginalText text={originalText} activeField={activeField} resume={resume} /></pre> : null}
        </div>
      ) : null}
      {original.kind === "text" || !original.url ? (
        <pre className="resume-original-text"><HighlightedOriginalText text={originalText} activeField={activeField} resume={resume} /></pre>
      ) : null}
    </div>
  );
}

/**
 * Porcelain Resume Studio: left document pane + docked right `.ah-workbench` inspector
 * drawer (target job tailoring + side-by-side original verification) + edge-to-edge LaTeX IDE.
 */
export default function ResumeStudioPage({
  userId,
  original,
  originalText,
  ocrDocument,
  resume,
  resumeText,
  hasResume,
  resumeSource,
  modelStatus,
  modelMessage,
  pipelineStep,
  uploadMessage,
  isUploading,
  isGenerating,
  rankedJobs,
  selectedJob,
  matchResult,
  optimizedDraft,
  copyStatus,
  onChange,
  onUpload,
  onGenerateRecommendations,
  onSelectJob,
  onCopyDraft,
  onApplySummary,
  onDownloadReport,
  onOpenJobs,
}: ResumeStudioPageProps) {
  const [studioMode, setStudioMode] = useState<StudioMode>("normal");
  const [openedTex, setOpenedTex] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftViewTab>("edit");
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("tailor");
  const [activeField, setActiveField] = useState<ResumeFieldKey | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<StructuredResume | null>(null);
  const [newSkill, setNewSkill] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { pushToast } = useToast();

  const handleModeChange = (mode: StudioMode) => {
    setStudioMode(mode);
    if (mode === "tex") setOpenedTex(true);
  };

  const handleInspectorTabChange = (next: InspectorTab) => {
    setInspectorTab(next);
    // Keep only one original viewer instance mounted in DOM when inspecting side-by-side
    if (next === "proof" && leftTab === "original") {
      setLeftTab("edit");
    }
  };

  const currentResume = resume ?? EMPTY_RESUME;

  const valueOf = (key: ListField) => {
    if (key === "projects") return [...currentResume.internships, ...currentResume.projects].join("\n");
    if (key === "certificates") return [...new Set([...currentResume.certificates, ...currentResume.honors])].join("\n");
    if (key === "competitions") return [...new Set([...currentResume.campus, ...currentResume.competitions])].join("\n");
    if (key === "languages") return [...new Set([...currentResume.languages, ...currentResume.skills])].join("\n");
    return currentResume[key].join("\n");
  };

  const updateListField = (key: ListField, value: string) => {
    const items = value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const next: StructuredResume = { ...currentResume };

    if (key === "basicInfo") {
      next.basicInfo = items;
      const findByLabel = (labels: string[]) => {
        for (const item of items) {
          const sep = item.search(/[:：]/);
          if (sep < 0) continue;
          const label = item.slice(0, sep).trim();
          if (labels.some((c) => label.includes(c))) return item.slice(sep + 1).trim();
        }
        return "";
      };
      next.name = findByLabel(["姓名", "名字"]);
      const rolesText = findByLabel(["求职意向", "意向岗位", "目标岗位", "期望职位"]);
      next.targetRoles = rolesText ? rolesText.split(/[、,，/]+/).map((s) => s.trim()).filter(Boolean) : [];
      next.summary = findByLabel(["个人简介", "个人总结", "自我评价", "简介"]);
    } else if (key === "education") {
      next.education = items;
    } else if (key === "projects") {
      next.internships = [];
      next.projects = items;
    } else if (key === "competitions") {
      next.campus = [];
      next.competitions = items;
    } else if (key === "certificates") {
      next.honors = [];
      next.certificates = items;
    } else if (key === "languages") {
      const langRe = /英语|中文|汉语|普通话|日语|韩语|法语|德语|雅思|托福|CET|TEM|English|Japanese/i;
      next.languages = items.filter((item) => langRe.test(item));
      next.skills = items.filter((item) => !langRe.test(item));
    }
    setUndoSnapshot(null);
    onChange(next);
  };

  const addSkillChip = (kw: string) => {
    const trimmed = kw.trim();
    if (!trimmed) return;
    if (currentResume.skills.includes(trimmed)) {
      pushToast(`技能栏已包含「${trimmed}」`);
      return;
    }
    setUndoSnapshot(currentResume);
    onChange({
      ...currentResume,
      skills: [...currentResume.skills, trimmed],
    });
    pushToast(`已写入技能「${trimmed}」`, "success");
  };

  const removeSkillChip = (kw: string) => {
    setUndoSnapshot(currentResume);
    onChange({
      ...currentResume,
      skills: currentResume.skills.filter((s) => s !== kw),
    });
  };

  const hasOriginalDocument = Boolean(originalText.trim() || original.url);

  return (
    <section className="studio-page" aria-label="智能简历工作台">
      <WorkbenchHeaderActions>
        <SegmentedControl
          ariaLabel="工作台模式"
          value={studioMode}
          onChange={handleModeChange}
          options={[
            { value: "normal", label: "画像与建议", icon: <FileText size={14} /> },
            { value: "tex", label: "LaTeX 工程", icon: <FileCode2 size={14} /> },
          ]}
        />

        {studioMode === "normal" ? (
          <>
            <label className="ui-btn ui-btn--secondary ui-btn--sm resume-editor-upload-control" style={{ cursor: "pointer" }}>
              <Upload size={14} />
              <span>{isUploading ? "解析中…" : "上传简历"}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.text,.pdf,application/pdf,image/*"
                hidden
                disabled={isUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void onUpload(file);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            {!inspectorOpen ? (
              <GlassButton
                size="sm"
                tone="secondary"
                icon={<PanelRight size={14} />}
                onClick={() => setInspectorOpen(true)}
              >
                展开检查面板
              </GlassButton>
            ) : null}
          </>
        ) : null}
      </WorkbenchHeaderActions>

      {openedTex ? (
        <div hidden={studioMode !== "tex"} style={{ display: studioMode === "tex" ? "flex" : "none", flex: 1, minHeight: 0, flexDirection: "column" }}>
          <OverleafWorkbench userId={userId} resume={resume} />
        </div>
      ) : null}

      <div
        className={`studio-normal-body ${inspectorOpen ? "" : "is-inspector-closed"}`}
        hidden={studioMode === "tex"}
        style={studioMode === "tex" ? { display: "none" } : undefined}
      >
        <div className="studio-editor-pane">
          <div className="studio-editor-inner">
          <div className="studio-status-strip">
            <div className="resume-original-upload-bar">
              <strong>{original.name || "简历解析状态"}</strong>
              <small>{uploadMessage}</small>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <ResumePipelineStatus
                hasResume={hasResume}
                resumeSource={resumeSource}
                modelStatus={modelStatus}
                pipelineStep={pipelineStep}
              />
              {hasResume && modelStatus === "ready" ? (
                <StatusBadge tone="success" dot>结构化画像已就绪</StatusBadge>
              ) : null}
              {modelStatus === "error" ? (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  {modelMessage ? <small style={{ color: "var(--lg-rose)" }}>{modelMessage}</small> : null}
                  <GlassButton size="sm" onClick={onGenerateRecommendations} disabled={!hasResume || isGenerating}>
                    重试生成推荐
                  </GlassButton>
                </div>
              ) : null}
            </div>
          </div>

          <AgentRuntimeTimeline scopes={["resume"]} maxRuns={1} defaultExpanded={false} />

          <div className="studio-pane-bar">
            <SegmentedControl
              ariaLabel="左侧视图切换"
              value={leftTab}
              variant="underline"
              onChange={(tab) => {
                setLeftTab(tab);
                if (tab === "original" && inspectorTab === "proof") {
                  setInspectorTab("tailor");
                }
              }}
              options={[
                { value: "edit", label: "编辑字段" },
                { value: "portrait", label: "画像与完整度" },
                { value: "original", label: "原文对照" },
              ]}
            />
          </div>

          {leftTab === "portrait" ? (
            <ResumeProfileAnalysis
              resume={resume}
              resumeText={resumeText}
              onSelectDimension={() => setLeftTab("edit")}
            />
          ) : null}

          {leftTab === "edit" ? (
            <>
              {!hasResume ? (
                <div
                  className="ui-dropzone"
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <Upload size={22} style={{ color: "var(--lg-accent)" }} />
                  <strong>上传 DOCX / PDF / MD / 图片</strong>
                </div>
              ) : null}

              <form className="resume-structured-form" onSubmit={(e) => e.preventDefault()}>
                {EDITOR_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className={`resume-form-field ${activeField === field.key ? "is-active" : ""}`}
                    onClick={() => setActiveField(field.key)}
                  >
                    <div className="resume-form-field-head">
                      <label htmlFor={`resume-field-${field.key}`}>{field.label}</label>
                    </div>
                    <textarea
                      id={`resume-field-${field.key}`}
                      rows={field.rows}
                      value={valueOf(field.key)}
                      placeholder={field.placeholder}
                      onFocus={() => setActiveField(field.key)}
                      onChange={(e) => updateListField(field.key, e.target.value)}
                    />
                  </div>
                ))}

                <div className="resume-form-field">
                  <div className="resume-form-field-head">
                    <label>技能标签</label>
                    <span>{currentResume.skills.length} 项</span>
                  </div>
                  <div className="resume-skill-tags-row">
                    {currentResume.skills.map((skill) => (
                      <span key={skill} className="ui-tag">
                        <span>{skill}</span>
                        <button type="button" aria-label={`删除 ${skill}`} onClick={() => removeSkillChip(skill)}>×</button>
                      </span>
                    ))}
                  </div>
                  <div className="resume-skill-adder flex items-center gap-2">
                    <GlassInput
                      size="sm"
                      value={newSkill}
                      placeholder="手动添加技能词，例如 React / SQL"
                      aria-label="添加技能词"
                      clearable
                      clearLabel="清空"
                      className="w-[240px]"
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkillChip(newSkill);
                          setNewSkill("");
                        }
                      }}
                    />
                    <GlassButton size="sm" onClick={() => { addSkillChip(newSkill); setNewSkill(""); }}>
                      添加
                    </GlassButton>
                  </div>
                </div>

                {/* Single direct-child button inside .resume-structured-form for E2E & clean single CTA semantics */}
                <GlassButton
                  tone="primary"
                  size="lg"
                  busy={isGenerating}
                  icon={<BriefcaseBusiness size={16} />}
                  className="primary-action justify-center"
                  onClick={onGenerateRecommendations}
                  disabled={!hasResume || isUploading || isGenerating}
                >
                  {isGenerating ? "正在生成推荐…" : "生成岗位推荐"}
                </GlassButton>
              </form>
            </>
          ) : null}

          {leftTab === "original" ? (
            <OriginalComparisonView
              original={original}
              originalText={originalText}
              ocrDocument={ocrDocument}
              onUpload={onUpload}
              uploadMessage={uploadMessage}
              isUploading={isUploading}
              activeField={activeField}
              resume={currentResume}
            />
          ) : null}
          </div>
        </div>

        <WorkbenchDrawer
          open={inspectorOpen}
          ariaLabel="简历检查与靶向优化"
          onClose={() => setInspectorOpen(false)}
          headerExtra={
            <SegmentedControl
              ariaLabel="检查抽屉模式"
              value={inspectorTab}
              onChange={handleInspectorTabChange}
              options={[
                { value: "tailor", label: "岗位靶向优化" },
                { value: "proof", label: hasOriginalDocument ? "原件校对 · 已就绪" : "原件校对" },
              ]}
            />
          }
        >
          {inspectorTab === "tailor" ? (
            <>
              {rankedJobs.length ? (
                <div className="ui-field">
                  <label className="ui-field-label" htmlFor="studio-target-job">
                    <span>对照岗位</span>
                    <span className="tabular" style={{ color: "var(--lg-accent)" }}>匹配度 {matchResult.total} 分</span>
                  </label>
                  <select
                    id="studio-target-job"
                    aria-label="对照岗位"
                    className="studio-job-select"
                    value={selectedJob.id}
                    onChange={(e) => onSelectJob(e.target.value)}
                  >
                    {rankedJobs.map((job) => (
                      <option key={job.id} value={job.id}>{job.title}</option>
                    ))}
                  </select>
                </div>
              ) : null}

              {undoSnapshot ? (
                <div className="studio-undo-banner">
                  <span>已更新技能或个人总结</span>
                  <GlassButton
                    size="sm"
                    icon={<RotateCcw size={13} />}
                    onClick={() => {
                      onChange(undoSnapshot);
                      setUndoSnapshot(null);
                      pushToast("已撤销上次修改");
                    }}
                  >
                    撤销
                  </GlassButton>
                </div>
              ) : null}

              <div className={`studio-verdict-banner ${matchResult.total >= 82 ? "strong" : ""}`}>
                <div>
                  <small>AI 靶向结论 · {selectedJob.title}</small>
                  <strong>{matchResult.verdict}</strong>
                </div>
                <div className="studio-verdict-wrap">
                  <span className="studio-verdict-caption">综合匹配</span>
                  <div className="studio-verdict-score tabular">{matchResult.total}</div>
                </div>
              </div>

              <div className="studio-kw-block">
                <div className="studio-subhead">
                  <strong>已覆盖岗位关键词</strong>
                  <span>{matchResult.coveredKeywords.length} 项</span>
                </div>
                <div className="studio-tag-row">
                  {matchResult.coveredKeywords.length ? (
                    matchResult.coveredKeywords.map((kw) => (
                      <StatusBadge key={kw} tone="success" dot>{kw}</StatusBadge>
                    ))
                  ) : (
                    <span className="studio-muted-hint">暂无</span>
                  )}
                </div>

                <div className="studio-subhead" style={{ marginTop: 12 }}>
                  <strong>待补强关键词</strong>
                  <span>{matchResult.missingKeywords.length} 项</span>
                </div>
                <div className="studio-tag-row">
                  {matchResult.missingKeywords.length ? (
                    matchResult.missingKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        className="ui-tag ui-tag--clickable"
                        onClick={() => addSkillChip(kw)}
                      >
                        <span>+ {kw}</span>
                      </button>
                    ))
                  ) : (
                    <StatusBadge tone="success">已全部覆盖当前岗位核心词</StatusBadge>
                  )}
                </div>
              </div>

              <div className="ah-delivery-card">
                <div className="studio-subhead">
                  <strong><Sparkles size={14} style={{ verticalAlign: "-2px" }} /> AI 个人总结优化对比</strong>
                </div>
                <p>{optimizedDraft.summary}</p>
                <div className="ah-delivery-actions">
                  <GlassButton size="sm" icon={copyStatus === "已复制" ? <Check size={13} /> : <Copy size={13} />} onClick={onCopyDraft}>
                    <span>{copyStatus || "复制优化稿"}</span>
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    tone="primary"
                    onClick={() => {
                      setUndoSnapshot(currentResume);
                      onApplySummary();
                      pushToast("已应用优化后的个人总结", "success");
                    }}
                  >
                    写入总结
                  </GlassButton>
                </div>
              </div>

              <div className="studio-drawer-footer-actions">
                <GlassButton size="sm" icon={<Download size={14} />} onClick={onDownloadReport}>
                  下载分析报告
                </GlassButton>
                <GlassButton size="sm" tone="primary" icon={<BriefcaseBusiness size={14} />} onClick={onOpenJobs}>
                  前往岗位匹配详情
                </GlassButton>
              </div>
            </>
          ) : leftTab === "original" ? (
            <p className="studio-muted-hint">已在左侧主视图展开原件全文，点击上方「编辑字段」可切换为左改右对照视图。</p>
          ) : (
            <OriginalComparisonView
              original={original}
              originalText={originalText}
              ocrDocument={ocrDocument}
              onUpload={onUpload}
              uploadMessage={uploadMessage}
              isUploading={isUploading}
              activeField={activeField}
              resume={currentResume}
            />
          )}
        </WorkbenchDrawer>
      </div>
    </section>
  );
}
