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
import { GlassButton, GlassCard, StatusBadge } from "../components/lumina/GlassPrimitives";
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
      <header className="lg-glass studio-header">
        <div>
          <span className="studio-eyebrow">JOB MATCHING · RAG</span>
          <h1>岗位推荐</h1>
        </div>
        <div className="studio-header-actions">
          <GlassButton
            size="sm"
            icon={<ChevronDown size={14} style={{ transform: jdOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />}
            onClick={() => setJdOpen((v) => !v)}
          >
            {jdOpen ? "收起自定义 JD" : "添加自定义 JD"}
          </GlassButton>
          <GlassButton size="sm" icon={<ArrowDownToLine size={14} />} onClick={insight.onDownloadReport} disabled={!resume.hasResume || !match.hasAnalysis}>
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
        </div>
      </header>

      <div className="matching-grid">
        {/* Left pane: Custom JD + Job List */}
        <aside className="matching-left-col">
          {jdOpen ? (
            <GlassCard className="glass-panel-pad jd-lab">
              <div className="glass-card-head">
                <strong>意向岗位 JD 解析</strong>
                <StatusBadge tone="neutral">{jd.message || "粘贴 JD 即时计算匹配度"}</StatusBadge>
              </div>
              <JdPipelineStatus jdStatus={jd.status} jdStep={jd.step} jdMessage={jd.message} />
              <div className="ui-input-shell">
                <input
                  value={jd.title}
                  placeholder="岗位名称（例如：前端开发实习生）"
                  onChange={(e) => jd.onTitleChange(e.target.value)}
                />
              </div>
              <div className="ui-input-shell is-textarea">
                <textarea
                  className="jd-textarea"
                  rows={3}
                  value={jd.text}
                  onChange={(e) => jd.onTextChange(e.target.value)}
                  aria-label="目标岗位 JD"
                  placeholder="粘贴目标岗位 JD 描述或任职要求…"
                />
              </div>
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
                <span>{jd.message}</span>
              </div>
            </GlassCard>
          ) : null}

          {jd.customJobs.length ? (
            <div className="custom-job-list">
              {jd.customJobs.map((job) => (
                <article key={job.id} className="lg-glass glass-panel-pad custom-job-card">
                  <div>
                    <StatusBadge tone="info">{job.priority}优先级</StatusBadge>
                    <strong style={{ display: "block", marginTop: 4 }}>{job.title}</strong>
                    <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--ink-secondary)" }}>
                      {job.jdAnalysis?.conclusion || job.summary}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    <GlassButton size="sm" icon={<Search size={13} />} onClick={() => jd.onSelect(job.id)}>查看</GlassButton>
                    <GlassButton size="sm" tone="danger" icon={<Trash2 size={13} />} onClick={() => jd.onDelete(job.id)}>删除</GlassButton>
                  </div>
                </article>
              ))}
            </div>
          ) : null}

          {match.hasAnalysis ? (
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
          ) : (
            <GlassCard className="glass-panel-pad empty-state-card">
              <BriefcaseBusiness size={24} style={{ color: "var(--accent-blue)" }} />
              <strong>暂无岗位推荐</strong>
              <p>先在简历工作台上传文档或完善字段后生成推荐，也可以直接上方粘贴 JD 分析。</p>
              {onBackToResume ? (
                <GlassButton size="sm" tone="primary" onClick={onBackToResume}>返回简历工作台</GlassButton>
              ) : null}
            </GlassCard>
          )}
        </aside>

        {/* Right pane: Focused Job Detail + Evidence + AI Rewrite */}
        <section className="matching-right-col">
          {match.hasAnalysis ? (
            <>
              <GlassCard spotlight className="glass-panel-pad selected-job">
                <div className="selected-job-head">
                  <div>
                    <span className="studio-eyebrow">{match.selectedJob.companyScenario}</span>
                    <h2>{match.selectedJob.title}</h2>
                    <p>{match.selectedJob.summary}</p>
                  </div>
                  <div className={`studio-verdict-score tabular ${toneOf(match.result.total)}`}>
                    {match.result.total}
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
                      <small style={{ color: "var(--ink-secondary)" }}>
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
              </GlassCard>

              <GlassCard className="glass-panel-pad">
                <ScoreEvidencePanel result={match.result} />
              </GlassCard>

              <GlassCard className="glass-panel-pad">
                <div className="glass-card-head">
                  <strong><Sparkles size={15} /> 匹配差距与简历优化建议</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <GlassButton size="sm" icon={insight.copyStatus ? <Check size={13} /> : <Copy size={13} />} onClick={insight.onCopyDraft}>
                      {insight.copyStatus || "复制优化稿"}
                    </GlassButton>
                    <GlassButton size="sm" tone="primary" onClick={insight.onApplySummary}>
                      应用总结到简历
                    </GlassButton>
                  </div>
                </div>

                <div className="studio-tag-row" style={{ marginBottom: 8 }}>
                  {match.result.coveredKeywords.map((kw) => <StatusBadge key={kw} tone="success" dot>{kw}</StatusBadge>)}
                  {match.result.missingKeywords.map((kw) => <StatusBadge key={kw} tone="warning">待补：{kw}</StatusBadge>)}
                </div>

                <div className="matching-advice-cols">
                  <div>
                    <strong style={{ fontSize: 12.5 }}>优势与差距</strong>
                    <ul className="compact-bullets">
                      {match.result.strengths.slice(0, 2).map((s) => <li key={s}>[优势] {s}</li>)}
                      {match.result.risks.slice(0, 2).map((r) => <li key={r}>[差距] {r}</li>)}
                    </ul>
                  </div>
                  <div>
                    <strong style={{ fontSize: 12.5 }}>优化后总结参照</strong>
                    <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.6 }}>
                      {match.optimizedDraft.summary}
                    </p>
                  </div>
                </div>

                {insight.modelMessage || insight.modelInsight ? (
                  <div className="model-insight-box">
                    {insight.modelMessage ? <strong>{insight.modelMessage}</strong> : null}
                    {insight.modelInsight ? <ModelInsightMarkdown content={insight.modelInsight} /> : null}
                  </div>
                ) : null}
              </GlassCard>
            </>
          ) : (
            <GlassCard className="glass-panel-pad empty-state-card">
              <Sparkles size={24} style={{ color: "var(--accent-blue)" }} />
              <strong>等待匹配分析</strong>
              <p>选择左侧任一推荐岗位，或先上传简历生成推荐列表。</p>
            </GlassCard>
          )}
        </section>
      </div>
    </section>
  );
}
