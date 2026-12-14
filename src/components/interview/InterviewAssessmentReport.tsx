import { ChevronDown, Download, FileCheck2, PanelRight, TrendingUp } from "lucide-react";
import type { InterviewDimensionReport, InterviewFeedbackReport } from "../../types/interview";
import InterviewGrowthComparisonPanel from "./InterviewGrowthComparisonPanel";
import { GlassButton, StatusBadge } from "../lumina/GlassPrimitives";

type InterviewAssessmentReportProps = {
  report: InterviewFeedbackReport;
  growthPlanStatus: "idle" | "saving" | "ready" | "error";
  onOpenGrowthPlan: () => void;
  memoryStatus: "idle" | "saving" | "saved" | "error";
  pinned?: boolean;
  onTogglePin?: () => void;
};

const dimensionStatusLabel: Record<InterviewDimensionReport["status"], string> = {
  untested: "未考察",
  insufficient: "证据不足",
  supported: "已有支撑",
  boundary: "边界已识别",
};

const reportMarkdown = (report: InterviewFeedbackReport) => [
  `# ${report.modelName}${report.reportKind === "formal" ? "正式评估报告" : "阶段性诊断报告"}`,
  "",
  `- 综合得分：${report.overallScore}/100`,
  `- 岗位匹配度：${report.professionalFit}/100`,
  "",
  "## 评估结论",
  report.summary,
  "",
  "## 六维胜任力",
  ...report.dimensionReports.map((d) => `- ${d.name} (${d.weight}%): ${d.score} 分 · ${dimensionStatusLabel[d.status]} · ${d.recommendation}`),
  "",
  "## 优势与待补",
  ...report.strengths.map((s) => `- [优势] ${s}`),
  ...report.weaknesses.map((w) => `- [短板] ${w}`),
  "",
  "## 优先提升建议",
  ...report.improvements.map((i) => `- ${i}`),
  "",
  "## 优化回答参考",
  report.optimizedAnswer,
].join("\n");

const downloadReport = (report: InterviewFeedbackReport) => {
  const blob = new Blob([reportMarkdown(report)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `孔明职配-${report.modelTrack}-${report.reportKind === "formal" ? "正式评估报告" : "阶段性诊断报告"}.md`;
  anchor.click();
  URL.revokeObjectURL(url);
};

/**
 * Editorial point-to-point mock interview evaluation report without radar charts,
 * radial score rings, or multi-tile count cards.
 */
export default function InterviewAssessmentReport({
  report,
  growthPlanStatus,
  onOpenGrowthPlan,
  memoryStatus,
  pinned,
  onTogglePin,
}: InterviewAssessmentReportProps) {
  const verdictTone = report.overallScore >= 80 ? "is-strong" : report.overallScore >= 60 ? "is-medium" : "is-weak";

  return (
    <section
      className={`interview-assessment-report ${report.reportKind}`}
      aria-label={report.reportKind === "formal" ? "岗位胜任力正式评估报告" : "岗位胜任力阶段性诊断报告"}
    >
      <header className="assessment-report-head">
        <div className="assessment-report-head-top">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
              <div className={`assessment-verdict-pill ${verdictTone}`}>
                <strong className="assessment-verdict-score tabular">{report.overallScore}</strong>
                <span>分 · 岗位适配 {report.professionalFit}%</span>
              </div>
              <span style={{ fontSize: 11.5, color: "var(--lg-ink-muted)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                <FileCheck2 size={13} /> {report.reportKind === "formal" ? "正式评估" : "阶段性诊断"}
              </span>
            </div>
            <h3 style={{ margin: "2px 0 0", fontSize: 16 }}>{report.modelName}{report.reportKind === "formal" ? "正式评估报告" : "阶段性诊断报告"}</h3>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {onTogglePin ? (
              <GlassButton size="sm" icon={<PanelRight size={14} />} onClick={onTogglePin}>
                {pinned ? "移回对话区" : "右侧对照"}
              </GlassButton>
            ) : null}
            <GlassButton size="sm" icon={<Download size={14} />} onClick={() => downloadReport(report)}>
              下载报告
            </GlassButton>
          </div>
        </div>
        <p>{report.summary}</p>
      </header>

      <div className="assessment-session-summary" data-testid="assessment-session-summary">
        <strong>{report.reportKind === "formal" ? "正式报告门槛已满足" : "本报告为阶段性诊断"}</strong>
        <span>有效维度 {report.sessionEvaluation.evidenceDimensions}/{report.sessionEvaluation.policy.targetDimensions}</span>
        <span>有效回答 {report.sessionEvaluation.effectiveAnswers}/{report.sessionEvaluation.policy.minimumEffectiveAnswers}</span>
        {memoryStatus !== "idle" ? (
          <StatusBadge tone={memoryStatus === "saved" ? "success" : "neutral"}>
            {memoryStatus === "saved" ? "已存入历史记忆" : memoryStatus === "saving" ? "记忆保存中…" : "记忆就绪"}
          </StatusBadge>
        ) : null}
      </div>

      <div className="assessment-evidence-summary">
        <div>
          <strong style={{ fontSize: 13 }}>核心优势与待补短板</strong>
          <ul className="advice-list">
            {report.strengths.slice(0, 3).map((s) => (
              <li key={s}><span className="advice-chip is-pro">优势</span><span>{s}</span></li>
            ))}
            {report.weaknesses.slice(0, 3).map((w) => (
              <li key={w}><span className="advice-chip is-gap">短板</span><span>{w}</span></li>
            ))}
          </ul>
        </div>
        <div className="assessment-optimized-sample">
          <strong style={{ fontSize: 13 }}>AI 示范优化回答</strong>
          <p>{report.optimizedAnswer}</p>
        </div>
      </div>

      <div className="assessment-dimension-grid">
        {report.dimensionReports.map((dimension) => (
          <details key={dimension.id} className={`assessment-dimension-card ${dimension.status}`}>
            <summary>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>{dimension.name}</strong>
                <StatusBadge tone={dimension.status === "supported" ? "success" : dimension.status === "insufficient" ? "warning" : "neutral"}>
                  {dimensionStatusLabel[dimension.status]}
                </StatusBadge>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <em className="tabular">{dimension.score} 分</em>
                <ChevronDown size={15} className="ah-disclosure-icon" aria-hidden="true" />
              </div>
            </summary>
            <div className="assessment-dimension-body">
              <p><strong>考察锚点：</strong>{dimension.anchorText}</p>
              <p><strong>回答证据：</strong>{dimension.strongestEvidence}</p>
              <p><strong>改进建议：</strong>{dimension.recommendation}</p>
            </div>
          </details>
        ))}
      </div>

      <InterviewGrowthComparisonPanel comparison={report.growthComparison} report={report} />

      <footer className="assessment-report-footer">
        <GlassButton
          tone="primary"
          size="md"
          busy={growthPlanStatus === "saving"}
          className="interview-growth-action"
          icon={<TrendingUp size={15} />}
          onClick={onOpenGrowthPlan}
          disabled={growthPlanStatus === "saving"}
        >
          {growthPlanStatus === "saving" ? "正在生成成长计划…" : "基于短板生成成长计划"}
        </GlassButton>
      </footer>
    </section>
  );
}
