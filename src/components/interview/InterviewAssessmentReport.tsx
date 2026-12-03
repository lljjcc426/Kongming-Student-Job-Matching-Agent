import type { CSSProperties } from "react";
import { Download, FileCheck2, Fingerprint, ShieldCheck, Target, TrendingUp } from "lucide-react";
import type { InterviewDimensionReport, InterviewFeedbackReport } from "../../types/interview";
import InterviewGrowthComparisonPanel from "./InterviewGrowthComparisonPanel";
import { GlassButton, StatusBadge } from "../lumina/GlassPrimitives";

type InterviewAssessmentReportProps = {
  report: InterviewFeedbackReport;
  growthPlanStatus: "idle" | "saving" | "ready" | "error";
  onOpenGrowthPlan: () => void;
  memoryStatus: "idle" | "saving" | "saved" | "error";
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
  `- 考察覆盖：${report.coverageScore}% · 评估置信度：${report.confidenceScore}%`,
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

function AssessmentRadarSvg({ dims }: { dims: Array<{ name: string; score: number }> }) {
  const cx = 148;
  const cy = 104;
  const maxR = 60;
  const n = Math.max(3, dims.length);
  const angle = (i: number) => (-Math.PI / 2) + (i * Math.PI * 2) / n;
  const pt = (i: number, r: number) => [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))];
  const pts = dims.map((d, i) => pt(i, maxR * (d.score / 100)).map((v) => v.toFixed(1)).join(",")).join(" ");

  return (
    <svg width="100%" height="224" viewBox="-64 -8 424 224" style={{ maxWidth: 360, height: "auto", overflow: "visible" }} aria-hidden="true">
      {[0.33, 0.66, 1].map((r) => (
        <polygon key={r} points={dims.map((_, i) => pt(i, maxR * r).map((v) => v.toFixed(1)).join(",")).join(" ")} fill="none" stroke="rgba(15,23,42,0.1)" />
      ))}
      {dims.map((d, i) => {
        const [x, y] = pt(i, maxR);
        const [lx, ly] = pt(i, maxR + 17);
        const anchor = Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end";
        return (
          <g key={d.name}>
            <line x1={cx} y1={cy} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="rgba(15,23,42,0.08)" />
            <text x={lx.toFixed(1)} y={(ly + 4).toFixed(1)} textAnchor={anchor} fontSize="11" fontWeight="600" fill="#334155">
              {d.name}
            </text>
          </g>
        );
      })}
      <polygon points={pts} fill="rgba(0,122,255,0.22)" stroke="#007aff" strokeWidth="2" />
    </svg>
  );
}

export default function InterviewAssessmentReport({ report, growthPlanStatus, onOpenGrowthPlan, memoryStatus }: InterviewAssessmentReportProps) {
  const decisionCount = report.decisionSummary.clarify
    + report.decisionSummary.deepen
    + report.decisionSummary.challenge
    + report.decisionSummary.switch;
  const hasConsistency = report.integrityEvaluation.assessedTurns >= 2 || report.integrityEvaluation.riskCount > 0;

  return (
    <section
      className={`lg-glass interview-assessment-report ${report.reportKind}`}
      aria-label={report.reportKind === "formal" ? "岗位胜任力正式评估报告" : "岗位胜任力阶段性诊断报告"}
    >
      <header className="assessment-report-head">
        <div className="assessment-score-ring" style={{ "--assessment-score": `${report.overallScore * 3.6}deg` } as CSSProperties}>
          <strong className="tabular">{report.overallScore}</strong>
          <span>综合得分</span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="studio-eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <FileCheck2 size={14} /> {report.reportKind === "formal" ? "FORMAL REPORT" : "STAGE REPORT"}
          </span>
          <h3 style={{ margin: "3px 0" }}>{report.modelName}{report.reportKind === "formal" ? "正式评估报告" : "阶段性诊断报告"}</h3>
          <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>{report.summary}</p>
        </div>
        <GlassButton size="sm" icon={<Download size={14} />} onClick={() => downloadReport(report)}>
          下载报告
        </GlassButton>
      </header>

      <div className="assessment-metric-grid">
        <article><Target size={15} /><span>胜任度</span><strong className="tabular">{report.professionalFit}</strong></article>
        <article><FileCheck2 size={15} /><span>考察覆盖</span><strong className="tabular">{report.coverageScore}%</strong></article>
        <article><ShieldCheck size={15} /><span>评估置信度</span><strong className="tabular">{report.confidenceScore}%</strong></article>
        <article><TrendingUp size={15} /><span>动态追问</span><strong className="tabular">{decisionCount} 次</strong></article>
        <article><Fingerprint size={15} /><span>一致性</span><strong className="tabular">{hasConsistency ? report.integrityEvaluation.score : "--"}</strong></article>
      </div>

      <div className="assessment-session-summary" data-testid="assessment-session-summary">
        <strong>{report.reportKind === "formal" ? "正式报告门槛已满足" : "本报告为阶段性诊断"}</strong>
        <span>有效维度 {report.sessionEvaluation.evidenceDimensions}/{report.sessionEvaluation.policy.targetDimensions}</span>
        <span>有效回答 {report.sessionEvaluation.effectiveAnswers}/{report.sessionEvaluation.policy.minimumEffectiveAnswers}</span>
        {memoryStatus !== "idle" && <StatusBadge tone={memoryStatus === "saved" ? "success" : "neutral"}>
          {memoryStatus === "saved" ? "已存入历史记忆" : memoryStatus === "saving" ? "记忆保存中…" : "记忆就绪"}
        </StatusBadge>}
      </div>

      <div className="assessment-overview-grid">
        <div className="assessment-radar" role="img" aria-label={report.dimensionReports.map((d) => `${d.name}${d.score}分`).join("，")}>
          <AssessmentRadarSvg dims={report.dimensionReports} />
        </div>
        <div className="assessment-evidence-summary">
          <strong>优势与短板</strong>
          <ul className="compact-bullets">
            {report.strengths.slice(0, 3).map((s) => <li key={s}>[优势] {s}</li>)}
            {report.weaknesses.slice(0, 3).map((w) => <li key={w}>[短板] {w}</li>)}
          </ul>
          <strong style={{ display: "block", marginTop: 10 }}>优化回答参考</strong>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.55 }}>{report.optimizedAnswer}</p>
        </div>
      </div>

      <div className="assessment-dimension-grid">
        {report.dimensionReports.map((dimension) => (
          <details key={dimension.id} className={`assessment-dimension-card ${dimension.status}`}>
            <summary>
              <div>
                <small>{dimension.weight}% · {dimensionStatusLabel[dimension.status]}</small>
                <strong>{dimension.name}</strong>
              </div>
              <em className="tabular">{dimension.score}</em>
            </summary>
            <div className="assessment-dimension-body">
              <p><strong>行为锚点：</strong>{dimension.anchorText}</p>
              <p><strong>最强证据：</strong>{dimension.strongestEvidence}</p>
              <p><strong>下一步：</strong>{dimension.recommendation}</p>
            </div>
          </details>
        ))}
      </div>

      <InterviewGrowthComparisonPanel comparison={report.growthComparison} report={report} />

      <footer className="assessment-report-footer">
        <p style={{ margin: 0, fontSize: 12, color: "var(--ink-tertiary)" }}>
          <ShieldCheck size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          未考察维度不计分；历史记录可在顶部「面试记录」中随时回看复盘。
        </p>
        <button type="button" className="ui-btn ui-btn--primary ui-btn--md interview-growth-action" onClick={onOpenGrowthPlan} disabled={growthPlanStatus === "saving"}>
          <TrendingUp size={15} />
          <span>{growthPlanStatus === "saving" ? "正在生成成长计划…" : "基于短板生成成长计划"}</span>
        </button>
      </footer>
    </section>
  );
}
