import { ArrowDownRight, ArrowUpRight, History, Minus, Sparkles } from "lucide-react";
import type {
  InterviewDimensionGrowthTrend,
  InterviewFeedbackReport,
  InterviewGrowthComparison,
} from "../../types/interview";
import { StatusBadge } from "../lumina/GlassPrimitives";

type InterviewGrowthComparisonPanelProps = {
  comparison: InterviewGrowthComparison | null;
  report: InterviewFeedbackReport;
};

const trendLabel: Record<InterviewDimensionGrowthTrend["status"], string> = {
  improved: "证据提升",
  stable: "保持稳定",
  regressed: "证据下降",
  new_evidence: "新增基线",
  not_retested: "未复测",
  not_comparable: "暂不可比",
};

const signed = (value: number, suffix = "") => `${value > 0 ? "+" : ""}${value}${suffix}`;

const TrendIcon = ({ status }: { status: InterviewDimensionGrowthTrend["status"] }) => {
  if (status === "improved") return <ArrowUpRight size={13} />;
  if (status === "regressed") return <ArrowDownRight size={13} />;
  if (status === "new_evidence") return <Sparkles size={13} />;
  return <Minus size={13} />;
};

export default function InterviewGrowthComparisonPanel({ comparison, report }: InterviewGrowthComparisonPanelProps) {
  if (!comparison) {
    return (
      <section className="assessment-growth-comparison empty" data-testid="assessment-growth-comparison">
        <div className="glass-card-head">
          <strong><History size={14} /> 跨次面试基线</strong>
          <StatusBadge tone="neutral">首次记录</StatusBadge>
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--ink-secondary)" }}>
          本次综合 {report.overallScore} 分（覆盖 {report.coverageScore}% · 置信 {report.confidenceScore}%），已作为后续同方向复测对比基线。
        </p>
      </section>
    );
  }

  return (
    <section className={`assessment-growth-comparison ${comparison.comparisonQuality}`} data-testid="assessment-growth-comparison">
      <div className="glass-card-head">
        <strong><History size={14} /> 跨次面试成长对比</strong>
        <StatusBadge tone="info">{comparison.comparisonScope === "same_job" ? "同岗位对比" : "同方向对比"}</StatusBadge>
      </div>
      <div className="assessment-growth-metrics">
        <article>
          <span>综合分</span>
          <strong className="tabular">{comparison.overallComparable ? signed(comparison.overallDelta) : "口径不同"}</strong>
          <small>{comparison.previousOverallScore} → {comparison.currentOverallScore}</small>
        </article>
        <article>
          <span>覆盖变化</span>
          <strong className="tabular">{signed(comparison.coverageDelta, "%")}</strong>
          <small>{comparison.previousCoverageScore}% → {comparison.currentCoverageScore}%</small>
        </article>
        <article>
          <span>置信度变化</span>
          <strong className="tabular">{signed(comparison.confidenceDelta, "%")}</strong>
          <small>{comparison.previousConfidenceScore}% → {comparison.currentConfidenceScore}%</small>
        </article>
      </div>
      <p style={{ margin: "6px 0", fontSize: 12.5, color: "var(--ink-secondary)" }}>{comparison.summary}</p>
      <div className="assessment-growth-trends">
        {comparison.dimensionTrends.slice(0, 6).map((trend) => (
          <span key={trend.id} className={`ui-tag growth-trend-${trend.status}`}>
            <TrendIcon status={trend.status} />
            <span>{trend.name} · {trendLabel[trend.status]}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
