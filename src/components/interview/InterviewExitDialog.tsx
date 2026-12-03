import { useEffect, useRef } from "react";
import { FileWarning, PlayCircle, ShieldAlert } from "lucide-react";
import type { InterviewSessionEvaluation } from "../../types/interview";

type InterviewExitDialogProps = {
  evaluation: InterviewSessionEvaluation;
  onContinue: () => void;
  onGenerateStageReport: () => void;
};

/** Porcelain modal checking interview readiness before early exit. */
export default function InterviewExitDialog({ evaluation, onContinue, onGenerateStageReport }: InterviewExitDialogProps) {
  const continueRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    continueRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onContinue();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onContinue]);

  return (
    <div className="ui-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onContinue(); }}>
      <section className="ui-modal interview-exit-dialog" role="dialog" aria-modal="true" aria-labelledby="interview-exit-title" data-testid="interview-exit-dialog">
        <header style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--lg-ink-muted)", display: "inline-flex", alignItems: "center", gap: 5 }}>
            <ShieldAlert size={14} /> 结束面试确认
          </span>
          <h3 id="interview-exit-title" style={{ margin: 0, fontSize: 16.5 }}>当前证据还不足以生成正式报告</h3>
          <p style={{ margin: 0, fontSize: 13, color: "var(--lg-ink-secondary)" }}>
            你可以继续完成核心考察，或先生成一份明确标注为“阶段性”的诊断报告。
          </p>
        </header>

        <div className="interview-exit-metrics">
          <article><span>有效维度</span><strong className="tabular">{evaluation.evidenceDimensions}/{evaluation.policy.targetDimensions}</strong></article>
          <article><span>有效回答</span><strong className="tabular">{evaluation.effectiveAnswers}/{evaluation.policy.minimumEffectiveAnswers}</strong></article>
          <article><span>预计置信度</span><strong className="tabular">{evaluation.estimatedConfidence}%</strong></article>
        </div>

        <div className="interview-exit-gaps">
          <strong>正式报告还需要</strong>
          <ul>{evaluation.missingRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>

        <footer style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button ref={continueRef} type="button" className="ui-btn ui-btn--primary ui-btn--md" onClick={onContinue}>
            <PlayCircle size={15} />
            <span>继续面试</span>
          </button>
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--md" onClick={onGenerateStageReport}>
            <FileWarning size={15} />
            <span>生成阶段性报告</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
