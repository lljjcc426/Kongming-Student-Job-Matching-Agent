import type { MatchResult } from "../../matchEngine";
import { StatusBadge } from "../lumina/GlassPrimitives";

type ScoreEvidencePanelProps = {
  result: MatchResult;
};

export default function ScoreEvidencePanel({ result }: ScoreEvidencePanelProps) {
  const evidenceById = new Map(result.evidence.map((item) => [item.id, item]));

  return (
    <section className="score-evidence-panel" aria-labelledby="score-evidence-title" data-testid="score-evidence-panel">
      <div className="score-method-head">
        <div>
          <span className="studio-eyebrow">EVIDENCE · {result.scoreExplanation.methodVersion}</span>
          <h3 id="score-evidence-title" style={{ margin: "2px 0 4px", fontSize: 15 }}>五维评分与简历引用</h3>
          <p style={{ margin: 0, fontSize: 12, color: "var(--ink-secondary)" }}>
            能力覆盖 {result.scoreExplanation.evidenceCoverage}% · 引用 {result.scoreExplanation.usedEvidenceCount} 条简历原文证据
          </p>
        </div>
        <StatusBadge tone={result.total >= 82 ? "success" : result.total >= 68 ? "info" : "warning"}>
          总分 {result.total}
        </StatusBadge>
      </div>

      <div className="dimension-evidence-list">
        {result.dimensions.map((dimension) => {
          const cited = dimension.evidenceIds.map((id) => evidenceById.get(id)).filter(Boolean).slice(0, 3);
          const tone = dimension.score >= 82 ? "strong" : dimension.score >= 68 ? "medium" : "weak";
          return (
            <details key={dimension.id} className={`dimension-evidence-card ${tone}`} open={dimension.id === "ability"}>
              <summary>
                <div>
                  <span style={{ fontSize: 11, color: "var(--ink-tertiary)" }}>
                    {dimension.name} · 权重 {dimension.weight}% · 置信度 {dimension.confidence}
                  </span>
                  <strong style={{ display: "block", fontSize: 13 }}>{dimension.description}</strong>
                </div>
                <b className="tabular">{dimension.score} 分<small> · 贡献 {dimension.contribution}</small></b>
              </summary>
              <div className="dimension-evidence-body">
                {dimension.factors.map((factor) => (
                  <div key={factor.label} className="factor-row">
                    <div className="factor-row-top">
                      <strong>{factor.label}</strong>
                      <span className="tabular">{factor.score} 分 × {factor.weight}% = {factor.contribution}</span>
                    </div>
                    <div className="factor-score-track"><i style={{ width: `${factor.score}%` }} /></div>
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
                  <p className="studio-muted-hint" style={{ margin: "6px 0 0" }}>暂无可直接引用的简历条目。</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
