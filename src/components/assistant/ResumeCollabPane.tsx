import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  FileCode2,
  FileText,
  LocateFixed,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import type { AsyncStatus } from "../../app/types";
import type { StructuredResume } from "../../modelParsers";
import {
  applyAnnotationReplacement,
  buildHighlightedSegments,
  type ResolvedAnnotation,
} from "../../features/resumeReview/highlightRanges";
import type { ResumeReviewerRole } from "../../features/resumeReview/resumeReviewClient";
import type { ReviewerStateMap } from "../../features/resumeReview/useResumeReview";
import { GlassButton, SegmentedControl, StatusBadge } from "../lumina/GlassPrimitives";
import OverleafWorkbench from "../resume/OverleafWorkbench";

export type CollabPaneMode = "review" | "latex";

type ResumeCollabPaneProps = {
  userId: string;
  resumeText: string;
  structuredResume: StructuredResume | null;
  sourceName: string;
  documentStatus: AsyncStatus;
  uploadMessage: string;
  jobTitle: string;
  onJobTitleChange: (next: string) => void;
  activeMode: CollabPaneMode;
  onModeChange: (mode: CollabPaneMode) => void;
  startInEdit?: boolean;
  onConsumeStartEdit?: () => void;
  reviewerStates: ReviewerStateMap;
  annotations: ResolvedAnnotation[];
  hasReviewedCurrent: boolean;
  isRunning: boolean;
  staleNotice: string;
  onRunReview: (reviewers?: ResumeReviewerRole[], overrideText?: string) => void;
  onUploadFile: (file?: File) => void | Promise<void>;
  onPasteSubmit: (rawText: string) => void;
  onEditResumeText: (nextText: string) => void;
  onClose?: () => void;
};

const ROLE_META: Record<ResumeReviewerRole, { label: string; badge: string; tone: "info" | "warning" }> = {
  evidence: { label: "实证审阅官", badge: "实证", tone: "info" },
  expression: { label: "表达审阅官", badge: "表达", tone: "warning" },
};

/**
 * Roppo-style document collaboration surface alongside the KCharacter personal assistant:
 * displays real per-reviewer progress, UTF-16 validated highlights with two-way location,
 * inline paste/edit (discarding stale spans), and seamless switching into the embedded LaTeX IDE.
 */
export default function ResumeCollabPane({
  userId,
  resumeText,
  structuredResume,
  sourceName,
  documentStatus,
  uploadMessage,
  jobTitle,
  onJobTitleChange,
  activeMode,
  onModeChange,
  startInEdit = false,
  onConsumeStartEdit,
  reviewerStates,
  annotations,
  hasReviewedCurrent,
  isRunning,
  staleNotice,
  onRunReview,
  onUploadFile,
  onPasteSubmit,
  onEditResumeText,
  onClose: _onClose,
}: ResumeCollabPaneProps) {
  const [editingText, setEditingText] = useState(() => startInEdit || !resumeText.trim());
  const [draftText, setDraftText] = useState(resumeText);
  const [latexOpened, setLatexOpened] = useState(activeMode === "latex");
  useEffect(() => {
    if (activeMode === "latex") setLatexOpened(true);
  }, [activeMode]);
  const [roleFilter, setRoleFilter] = useState<"all" | ResumeReviewerRole>("all");
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const docContainerRef = useRef<HTMLDivElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftText(resumeText);
    if (resumeText.trim() && !startInEdit) {
      setEditingText(false);
    }
  }, [resumeText]);

  useEffect(() => {
    if (!startInEdit) return;
    setEditingText(true);
    setDraftText(resumeText);
    onConsumeStartEdit?.();
  }, [startInEdit, resumeText, onConsumeStartEdit]);

  const validHighlightCount = useMemo(
    () => annotations.filter((ann) => ann.validRange).length,
    [annotations],
  );

  const segments = useMemo(
    () => buildHighlightedSegments(resumeText, annotations),
    [resumeText, annotations],
  );

  const filteredAnnotations = useMemo(
    () => (roleFilter === "all" ? annotations : annotations.filter((a) => a.reviewer === roleFilter)),
    [annotations, roleFilter],
  );

  const evidenceCount = useMemo(() => annotations.filter((a) => a.reviewer === "evidence").length, [annotations]);
  const expressionCount = useMemo(() => annotations.filter((a) => a.reviewer === "expression").length, [annotations]);

  const focusAnnotationInDoc = (ann: ResolvedAnnotation) => {
    setSelectedAnnId(ann.id);
    if (!ann.validRange || !docContainerRef.current) return;
    const markEl = docContainerRef.current.querySelector<HTMLElement>(`mark[data-start="${ann.resolvedStart}"]`);
    markEl?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const focusAnnotationInList = (annId: string) => {
    setSelectedAnnId(annId);
    const cardEl = listContainerRef.current?.querySelector<HTMLElement>(`[data-ann-id="${annId}"]`);
    cardEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleSaveDraftAndReview = (triggerReview: boolean) => {
    const trimmed = draftText.trim();
    if (!trimmed) return;
    setEditingText(false);
    setSelectedAnnId(null);
    if (!resumeText.trim()) {
      onPasteSubmit(trimmed);
    } else if (trimmed !== resumeText) {
      onEditResumeText(trimmed);
    }
    if (triggerReview) {
      onRunReview(["evidence", "expression"], trimmed);
    }
  };

  const handleApplySuggestion = (ann: ResolvedAnnotation) => {
    const nextText = applyAnnotationReplacement(resumeText, ann);
    if (nextText === null) return;
    setSelectedAnnId(null);
    onEditResumeText(nextText);
  };

  return (
    <aside className="assistant-collab-pane" aria-label="对话旁简历协作与 LaTeX 工作区">
      <header className="collab-pane-head">
        <div className="collab-pane-doc-meta">
          <FileText size={14} />
          <strong>{sourceName || "简历原文协作"}</strong>
          {resumeText.trim() ? <small className="tabular">{resumeText.length} 字</small> : null}
        </div>

        <div className="collab-pane-controls">
          <SegmentedControl
            ariaLabel="协作画布视图切换"
            value={activeMode}
            onChange={onModeChange}
            options={[
              { value: "review", label: "原文批注", icon: <Sparkles size={13} /> },
              { value: "latex", label: "LaTeX 编译", icon: <FileCode2 size={13} /> },
            ]}
          />
        </div>
      </header>

      {(latexOpened || activeMode === "latex") && (
        <div className="collab-latex-host" style={activeMode === "latex" ? undefined : { display: "none" }}>
          <OverleafWorkbench userId={userId} resume={structuredResume} compact />
        </div>
      )}
      {activeMode === "review" && (
        <div className="collab-review-layout">
          <div className="collab-toolbar">
            <div className="collab-toolbar-row">
              <label className="ui-btn ui-btn--secondary ui-btn--sm collab-upload-trigger" style={{ cursor: "pointer" }}>
                <Upload size={13} />
                <span>{documentStatus === "loading" ? "解析中…" : "上传简历"}</span>
                <input
                  type="file"
                  accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.text,.pdf,application/pdf,image/*"
                  hidden
                  disabled={documentStatus === "loading"}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onUploadFile(file);
                    e.currentTarget.value = "";
                  }}
                />
              </label>

              <GlassButton
                size="sm"
                tone="secondary"
                icon={<ClipboardPaste size={13} />}
                onClick={() => {
                  setDraftText(resumeText);
                  setEditingText((v) => !v);
                }}
              >
                {editingText ? "返回高亮视图" : "粘贴 / 编辑原文"}
              </GlassButton>

              <div className="collab-target-input-wrap">
                <label className="collab-target-field">
                  <span>岗位</span>
                  <input
                    className="collab-target-input"
                    value={jobTitle}
                    onChange={(e) => onJobTitleChange(e.target.value)}
                    placeholder="目标岗位（可选）"
                    aria-label="审阅目标岗位"
                  />
                </label>
                <GlassButton
                  size="sm"
                  tone="primary"
                  icon={<RefreshCw size={13} className={isRunning ? "spin-icon" : undefined} />}
                  disabled={!resumeText.trim() || editingText || isRunning}
                  onClick={() => onRunReview(["evidence", "expression"])}
                >
                  {isRunning ? "审阅中" : hasReviewedCurrent ? "重新审阅" : "双人审阅"}
                </GlassButton>
              </div>
            </div>

            {documentStatus === "error" && uploadMessage ? (
              <p className="collab-upload-status is-error" role="alert">{uploadMessage}</p>
            ) : null}

            <div className="reviewers-progress-bar" aria-label="审阅者实时进度">
              {(["evidence", "expression"] as ResumeReviewerRole[]).map((role) => {
                const state = reviewerStates[role];
                const meta = ROLE_META[role];
                return (
                  <div key={role} className={`reviewer-progress-chip is-${state.status}`} data-reviewer={role}>
                    <div className="reviewer-chip-head">
                      <span className={`reviewer-dot ${role}`} aria-hidden="true" />
                      <strong>{meta.label}</strong>
                      {state.status === "running" ? (
                        <span className="reviewer-status-text">
                          <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
                          <span>审阅中</span>
                        </span>
                      ) : state.status === "done" ? (
                        <span className="reviewer-status-text is-done">
                          <CheckCircle2 size={12} />
                          <span>完成 · {state.count} 条</span>
                        </span>
                      ) : state.status === "error" ? (
                        <button
                          type="button"
                          className="reviewer-retry-link"
                          onClick={() => onRunReview([role])}
                        >
                          <AlertCircle size={12} />
                          <span>失败 · 重试</span>
                        </button>
                      ) : (
                        <span className="reviewer-status-text is-idle">待审阅</span>
                      )}
                    </div>
                    {state.status === "error" && state.error ? (
                      <small className="reviewer-chip-msg is-error">{state.error}</small>
                    ) : state.summary ? (
                      <small className="reviewer-chip-msg">{state.summary}</small>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {staleNotice ? (
              <div className="collab-stale-banner" role="status">
                <span>{staleNotice}</span>
              </div>
            ) : null}
          </div>

          <div className="collab-split-scroll">
            {editingText || !resumeText.trim() ? (
              <div className="collab-paste-box">
                <label className="collab-section-label" htmlFor="collab-resume-textarea">
                  简历原文文本（修改或粘贴新内容将自动清除旧批注）
                </label>
                <textarea
                  id="collab-resume-textarea"
                  className="collab-paste-textarea"
                  aria-label="简历原文编辑框"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="可直接粘贴你的简历正文（如教育背景、实习/项目经历、技能清单），点击「保存并双人审阅」后，实证与表达两位审阅官将并行批注高亮…"
                  rows={10}
                />
                <div className="collab-paste-actions">
                  {resumeText.trim() ? (
                    <GlassButton size="sm" tone="quiet" onClick={() => { setDraftText(resumeText); setEditingText(false); }}>
                      取消
                    </GlassButton>
                  ) : null}
                  <GlassButton
                    size="sm"
                    tone="secondary"
                    disabled={!draftText.trim()}
                    onClick={() => handleSaveDraftAndReview(false)}
                  >
                    仅保存原文
                  </GlassButton>
                  <GlassButton
                    size="sm"
                    tone="primary"
                    icon={<Sparkles size={13} />}
                    disabled={!draftText.trim()}
                    onClick={() => handleSaveDraftAndReview(true)}
                  >
                    保存并双人审阅
                  </GlassButton>
                </div>
              </div>
            ) : (
              <>
                <section className="collab-doc-section" aria-label="简历原文高亮">
                  <div className="collab-section-head">
                    <span className="collab-section-label">简历原文与标注区间</span>
                    <small>{validHighlightCount ? `已高亮 ${validHighlightCount} 处原文区间` : "等待或完成审阅后可点击高亮定位"}</small>
                  </div>
                  <div ref={docContainerRef} className="resume-annotated-doc">
                    {segments.map((seg) => {
                      if (!seg.annotations.length) {
                        return <span key={seg.key}>{seg.text}</span>;
                      }
                      const primary = seg.annotations[0];
                      const isActive = seg.annotations.some((ann) => ann.id === selectedAnnId);
                      const isMixed = seg.annotations.some((a) => a.reviewer === "evidence")
                        && seg.annotations.some((a) => a.reviewer === "expression");
                      return (
                        <mark
                          key={seg.key}
                          className={`collab-highlight ${isActive ? "is-active" : ""}`}
                          data-reviewer={primary.reviewer}
                          data-mixed={isMixed ? "true" : undefined}
                          data-start={seg.start}
                          data-end={seg.end}
                          onClick={() => focusAnnotationInList(primary.id)}
                          title={`${ROLE_META[primary.reviewer].badge}：${primary.comment}`}
                        >
                          {seg.text}
                        </mark>
                      );
                    })}
                  </div>
                </section>

                <section className="collab-annotations-section" aria-label="审阅批注列表">
                  <div className="collab-section-head">
                    <span className="collab-section-label">双审阅者批注 ({annotations.length})</span>
                    <div className="collab-filter-pills" role="tablist" aria-label="按审阅者筛选批注">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={roleFilter === "all"}
                        className={roleFilter === "all" ? "is-active" : ""}
                        onClick={() => setRoleFilter("all")}
                      >
                        全部 ({annotations.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={roleFilter === "evidence"}
                        className={roleFilter === "evidence" ? "is-active" : ""}
                        onClick={() => setRoleFilter("evidence")}
                      >
                        实证 ({evidenceCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={roleFilter === "expression"}
                        className={roleFilter === "expression" ? "is-active" : ""}
                        onClick={() => setRoleFilter("expression")}
                      >
                        表达 ({expressionCount})
                      </button>
                    </div>
                  </div>

                  <div ref={listContainerRef} className="review-annotations-list">
                    {filteredAnnotations.length ? (
                      filteredAnnotations.map((ann) => {
                        const meta = ROLE_META[ann.reviewer];
                        return (
                          <article
                            key={ann.id}
                            data-ann-id={ann.id}
                            data-reviewer={ann.reviewer}
                            className={`review-annotation-card ${selectedAnnId === ann.id ? "is-active" : ""}`}
                          >
                            <header className="review-ann-head">
                              <div className="review-ann-badges">
                                <StatusBadge tone={meta.tone} dot>{meta.label}</StatusBadge>
                                {!ann.validRange ? <StatusBadge tone="neutral">全文建议</StatusBadge> : null}
                              </div>
                              <div className="review-ann-actions">
                                {ann.validRange ? (
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn--quiet ui-btn--sm"
                                    onClick={() => focusAnnotationInDoc(ann)}
                                  >
                                    <LocateFixed size={12} />
                                    <span>定位</span>
                                  </button>
                                ) : null}
                                {ann.validRange && ann.suggestion ? (
                                  <button
                                    type="button"
                                    className="ui-btn ui-btn--secondary ui-btn--sm"
                                    onClick={() => handleApplySuggestion(ann)}
                                  >
                                    <Check size={12} />
                                    <span>采纳建议</span>
                                  </button>
                                ) : null}
                              </div>
                            </header>

                            {ann.quote ? <blockquote className="review-ann-quote">“{ann.quote}”</blockquote> : null}
                            {ann.comment ? <p className="review-ann-comment">{ann.comment}</p> : null}
                            {ann.suggestion ? (
                              <div className="review-ann-suggestion">
                                <span>建议改写：</span>
                                <strong>{ann.suggestion}</strong>
                              </div>
                            ) : null}
                          </article>
                        );
                      })
                    ) : (
                      <p className="studio-muted-hint" style={{ padding: "8px 0" }}>
                        {isRunning
                          ? "审阅正在进行，任意一位审阅者完成后将立即展示批注。"
                          : hasReviewedCurrent
                            ? "当前筛选下暂无批注。"
                            : "点击「双人审阅」或上传/粘贴简历后，实证与表达两位审阅官将并行生成逐段批注。"}
                      </p>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
