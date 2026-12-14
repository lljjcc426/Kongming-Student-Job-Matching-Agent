import { useState } from "react";
import {
  ArrowDownToLine,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AsyncStatus, JdPipelineStep, PipelineStep } from "../app/types";
import type { CareerOpsEvaluation } from "../careerOps";
import JobCard from "../components/jobs/JobCard";
import ScoreEvidencePanel from "../components/matching/ScoreEvidencePanel";
import ModelInsightMarkdown from "../components/model/ModelInsightMarkdown";
import { JdPipelineStatus } from "../components/status/PipelineStatus";
import { WorkbenchHeaderActions } from "../components/layout/WorkbenchShell";
import { FoldSection } from "../components/lumina/PorcelainPrimitives";
import { GlassButton, GlassInput, StatusBadge } from "../components/lumina/GlassPrimitives";
import AgentRuntimeTimeline from "../components/runtime/AgentRuntimeTimeline";
import type { Job, StudentProfile } from "../data";
import { analyzeMatch, type MatchResult } from "../matchEngine";
import type { StructuredResume } from "../modelParsers";
import type { OptimizedResumeDraft } from "../resumeOptimizer";

type MatchingWorkspacePageProps = {
  resume: {
    hasResume: boolean;
    source: string;
    status: AsyncStatus;
    step: PipelineStep;
    text: string;
    structured: StructuredResume | null;
  };
  jd: {
    title: string;
    text: string;
    status: AsyncStatus;
    step: JdPipelineStep;
    message: string;
    customJobs: Job[];
    onTitleChange: (value: string) => void;
    onTextChange: (value: string) => void;
    onAnalyze: () => void;
    onSelect: (jobId: string) => void;
    onDelete: (jobId: string) => void;
  };
  match: {
    hasAnalysis: boolean;
    profile: StudentProfile;
    rankedJobs: Job[];
    selectedJob: Job;
    result: MatchResult;
    careerOps: CareerOpsEvaluation;
    optimizedDraft: OptimizedResumeDraft;
  };
  insight: {
    modelStatus: AsyncStatus;
    modelMessage: string;
    modelInsight: string;
    copyStatus: string;
    onDownloadReport: () => void;
    onRunModelAnalysis: () => void;
    onCopyDraft: () => void;
    onApplySummary: () => void;
  };
  onBackToResume?: () => void;
};

const toneOf = (score: number): "success" | "info" | "warning" => {
  if (score >= 82) return "success";
  if (score >= 68) return "info";
  return "warning";
};

/**
 * Porcelain Job Matching Workbench: persistent secondary job/JD list rail paired with a clean
 * single-column point-to-point AI adaptation report canvas.
 */
export default function MatchingWorkspacePage({
  resume,
  jd,
  match,
  insight,
  onBackToResume,
}: MatchingWorkspacePageProps) {
  const [jdOpen, setJdOpen] = useState(true);

  return (
    <section className="matching-page" aria-label="岗位推荐与匹配分析">
      <WorkbenchHeaderActions>
        <GlassButton
          size="sm"
          icon={<ChevronDown size={14} style={{ transform: jdOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />}
          onClick={() => setJdOpen((v) => !v)}
        >
          {jdOpen ? "收起自定义 JD" : "添加自定义 JD"}
        </GlassButton>
        <GlassButton
          size="sm"
          icon={<ArrowDownToLine size={14} />}
          onClick={insight.onDownloadReport}
          disabled={!resume.hasResume || !match.hasAnalysis}
        >
          下载分析报告
        </GlassButton>
        <GlassButton
          tone="primary"
          size="sm"
          icon={<Sparkles size={14} />}
          busy={insight.modelStatus === "loading"}
          onClick={insight.onRunModelAnalysis}
          disabled={!resume.hasResume || !match.hasAnalysis}
        >
          {insight.modelStatus === "loading" ? "模型分析中" : "模型增强分析"}
        </GlassButton>
      </WorkbenchHeaderActions>

      <div className="matching-grid">
        <aside className="matching-left-col" aria-label="推荐岗位清单">
          <FoldSection open={jdOpen}>
            <div className="jd-lab">
              <div className="glass-card-head">
                <strong style={{ fontSize: 13 }}>意向岗位 JD 解析</strong>
              </div>
              <JdPipelineStatus jdStatus={jd.status} jdStep={jd.step} jdMessage={jd.message} />
              <GlassInput
                size="sm"
                value={jd.title}
                aria-label="目标岗位名称"
                placeholder="岗位名称（例如：前端开发实习生）"
                clearable
                clearLabel="清空"
                onChange={(e) => jd.onTitleChange(e.target.value)}
              />
              <textarea
                className="jd-textarea"
                rows={2}
                value={jd.text}
                onChange={(e) => jd.onTextChange(e.target.value)}
                aria-label="目标岗位 JD"
                placeholder="粘贴目标岗位 JD 描述或任职要求…"
              />
              <div className="jd-actions">
                <GlassButton
                  tone="primary"
                  size="sm"
                  icon={<Plus size={14} />}
                  onClick={jd.onAnalyze}
                  disabled={(!jd.title.trim() && !jd.text.trim()) || !resume.hasResume || jd.status === "loading"}
                >
                  分析该岗位
                </GlassButton>
                {jd.status !== "idle" && jd.message ? <span>{jd.message}</span> : null}
              </div>
            </div>
          </FoldSection>

          {jd.customJobs.length ? (
            <div className="custom-job-list">
              {jd.customJobs.map((job) => (
                <article key={job.id} className="custom-job-card">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <strong style={{ fontSize: 13 }}>{job.title}</strong>
                    <StatusBadge tone="info">{job.priority}优先级</StatusBadge>
                  </div>
                  <p style={{ margin: "4px 0 8px", fontSize: 12, color: "var(--lg-ink-secondary)" }}>
                    {job.jdAnalysis?.conclusion || job.summary}
                  </p>
                  <div style={{ display: "flex", gap: 6 }}>
                    <GlassButton size="sm" icon={<Search size={13} />} onClick={() => jd.onSelect(job.id)}>查看</GlassButton>
                    <GlassButton size="sm" tone="danger" icon={<Trash2 size={13} />} onClick={() => jd.onDelete(job.id)}>删除</GlassButton>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {match.hasAnalysis ? (
            <>
              <div className="matching-board-head">
                <span>推荐岗位清单</span>
                <small className="tabular">{match.rankedJobs.length} 个匹配结果</small>
              </div>
              <div className="job-board">
                {match.rankedJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    active={job.id === match.selectedJob.id}
                    result={analyzeMatch(match.profile, job, resume.text, resume.structured)}
                    onSelect={() => jd.onSelect(job.id)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
              <BriefcaseBusiness size={22} style={{ color: "var(--lg-accent)" }} />
              <strong style={{ fontSize: 13.5 }}>暂无推荐岗位</strong>
              <p className="studio-muted-hint">上传简历或分析 JD 后显示</p>
              {onBackToResume ? (
                <GlassButton size="sm" tone="primary" onClick={onBackToResume}>返回简历工作台</GlassButton>
              ) : null}
            </div>
          )}
        </aside>

        <section className={`matching-right-col ${insight.modelStatus === "loading" ? "km-sheen-host" : ""}`}>
          {insight.modelStatus === "loading" ? <span className="km-sheen-beam" aria-hidden="true" /> : null}
          <div className="matching-canvas-inner">
            <AgentRuntimeTimeline scopes={["matching"]} maxRuns={2} defaultExpanded={false} className="mb-3" />
            {match.hasAnalysis ? (
              <>
                <header className="selected-job">
                  <div className="selected-job-head">
                    <div>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--lg-ink-muted)", letterSpacing: "0.04em" }}>
                        {match.selectedJob.companyScenario}
                      </span>
                      <h2>{match.selectedJob.title}</h2>
                      <p>{match.selectedJob.summary}</p>
                    </div>
                    <div className="studio-verdict-wrap">
                      <span className="studio-verdict-caption">综合匹配</span>
                      <div className={`studio-verdict-score tabular ${toneOf(match.result.total)}`}>
                        {match.result.total}
                      </div>
                    </div>
                  </div>

                  <div className="matching-lists-grid">
                    <div>
                      <h4>岗位核心职责</h4>
                      <ul>{match.selectedJob.responsibilities.slice(0, 4).map((r) => <li key={r}>{r}</li>)}</ul>
                    </div>
                    <div>
                      <h4>关键任职要求</h4>
                      <ul>{match.selectedJob.requirements.slice(0, 4).map((r) => <li key={r}>{r}</li>)}</ul>
                    </div>
                  </div>

                  {(match.selectedJob.applicationLinks?.length ?? 0) > 0 ? (
                    <div className="apply-panel">
                      {match.selectedJob.knowledgeBase ? (
                        <small style={{ color: "var(--lg-ink-muted)" }}>
                          官方岗位数据 · 来源：{match.selectedJob.knowledgeBase.source}
                          {match.selectedJob.knowledgeBase.matchedTerms.length ? ` · 命中：${match.selectedJob.knowledgeBase.matchedTerms.slice(0, 5).join("、")}` : ""}
                        </small>
                      ) : null}
                      <div className="apply-links">
                        {(match.selectedJob.applicationLinks ?? []).map((link) => (
                          <a key={`${match.selectedJob.id}-${link.company}`} href={link.url} target="_blank" rel="noreferrer" className="ui-btn ui-btn--secondary ui-btn--sm">
                            <ExternalLink size={13} />
                            <span>{link.note || link.company}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </header>

                <div className="matching-fit-block">
                  <div className="glass-card-head">
                    <strong><Sparkles size={15} style={{ verticalAlign: "-2px" }} /> 适配诊断与改写建议</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                      <GlassButton size="sm" icon={insight.copyStatus ? <Check size={13} /> : <Copy size={13} />} onClick={insight.onCopyDraft}>
                        <span>{insight.copyStatus || "复制优化稿"}</span>
                      </GlassButton>
                      <GlassButton size="sm" tone="primary" onClick={insight.onApplySummary}>
                        应用总结到简历
                      </GlassButton>
                    </div>
                  </div>

                  <div className="studio-tag-row">
                    {match.result.coveredKeywords.map((kw) => <StatusBadge key={kw} tone="success" dot>{kw}</StatusBadge>)}
                    {match.result.missingKeywords.map((kw) => <StatusBadge key={kw} tone="warning">待补：{kw}</StatusBadge>)}
                  </div>

                  <div className="matching-advice-cols">
                    <div>
                      <strong style={{ fontSize: 12.5 }}>核心优势与差距</strong>
                      <ul className="advice-list">
                        {match.result.strengths.slice(0, 2).map((s) => (
                          <li key={s}><span className="advice-chip is-pro">优势</span><span>{s}</span></li>
                        ))}
                        {match.result.risks.slice(0, 2).map((r) => (
                          <li key={r}><span className="advice-chip is-gap">差距</span><span>{r}</span></li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <strong style={{ fontSize: 12.5 }}>优化后简历总结建议</strong>
                      <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--lg-ink-secondary)", lineHeight: 1.65 }}>
                        {match.optimizedDraft.summary}
                      </p>
                    </div>
                  </div>

                  {insight.modelInsight ? (
                    <div className="model-insight-box">
                      <ModelInsightMarkdown content={insight.modelInsight} />
                      {insight.modelMessage ? <p className="model-insight-meta">{insight.modelMessage}</p> : null}
                    </div>
                  ) : null}
                </div>

                <ScoreEvidencePanel result={match.result} />
              </>
            ) : (
              <div style={{ padding: "40px 0", display: "flex", flexDirection: "column", gap: 8 }}>
                <Sparkles size={22} style={{ color: "var(--lg-accent)" }} />
                <strong style={{ fontSize: 15 }}>暂无匹配分析</strong>
              </div>
            )}
          </div>
        </section>
      </div>
    </section>
  );
}
