import { ChevronDown } from "lucide-react";
import type { MatchResult } from "../../matchEngine";
import { StatusBadge } from "../lumina/GlassPrimitives";

type ScoreEvidencePanelProps = {
  result: MatchResult;
};

/**
 * Point-to-point AI adaptation evidence panel without weight-multiplication formulas
 * or mini score-track gauges.
 */
export default function ScoreEvidencePanel({ result }: ScoreEvidencePanelProps) {
  const evidenceById = new Map(result.evidence.map((item) => [item.id, item]));

  return (
    <section className="score-evidence-panel" aria-labelledby="score-evidence-title" data-testid="score-evidence-panel">
      <div className="score-method-head">
        <div>
          <h3 id="score-evidence-title">分维度适配诊断与简历原文证据</h3>
          <p className="studio-muted-hint">
            直接基于简历原文与岗位要求逐项对照（当前引用 {result.scoreExplanation.usedEvidenceCount} 条简历证据）
          </p>
        </div>
        <StatusBadge tone="neutral">
          引用 {result.scoreExplanation.usedEvidenceCount} 条原文证据
        </StatusBadge>
      </div>

      <div className="dimension-evidence-list">
        {result.dimensions.map((dimension) => {
          const cited = dimension.evidenceIds.map((id) => evidenceById.get(id)).filter(Boolean).slice(0, 3);
          const tone = dimension.score >= 82 ? "strong" : dimension.score >= 68 ? "medium" : "weak";
          return (
            <details key={dimension.id} className={`dimension-evidence-card ${tone}`} open={dimension.id === "ability"}>
              <summary>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 13.5, color: "var(--lg-ink)" }}>{dimension.name}</strong>
                  <span style={{ fontSize: 12.5, color: "var(--lg-ink-secondary)" }}>
                    {dimension.description}（{cited.length ? `已定位 ${cited.length} 条原文证据` : "待补强对应证据"}）
                  </span>
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                  <b className="tabular" style={{ fontSize: 13.5, whiteSpace: "nowrap", color: "var(--lg-ink)" }}>
                    {dimension.score} 分
                  </b>
                  <ChevronDown size={15} className="ah-disclosure-icon" aria-hidden="true" />
                </div>
              </summary>

              <div className="dimension-evidence-body">
                {dimension.factors.map((factor) => (
                  <div key={factor.label} className="factor-row">
                    <strong style={{ fontSize: 12.5, color: "var(--lg-ink)" }}>{factor.label}</strong>
                    <p>{factor.explanation}</p>
                  </div>
                ))}
                {cited.length ? (
                  <div className="dimension-citations">
                    {cited.map((item) => (
                      <blockquote key={item!.id}>
                        <span>{item!.label}</span>
                        “{item!.text}”
                      </blockquote>
                    ))}
                  </div>
                ) : (
                  <p className="studio-muted-hint">当前简历中暂未检索到可直接引用的对应条目。</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
