import { useMemo } from "react";
import { AlertCircle, CheckCircle2, CircleDashed, Info } from "lucide-react";
import type { StructuredResume } from "../modelParsers";
import { analyzeResumeProfile, type ResumeCompletenessKey } from "../resumeCompleteness";
import { StatusBadge } from "./lumina/GlassPrimitives";

type ResumeProfileAnalysisProps = {
  resume: StructuredResume | null;
  resumeText: string;
  onSelectDimension?: (key: ResumeCompletenessKey) => void;
};

const toneOf = (score: number): "success" | "info" | "warning" | "neutral" => {
  if (score >= 80) return "success";
  if (score >= 60) return "info";
  if (score > 0) return "warning";
  return "neutral";
};

function renderDimensionIcon(score: number) {
  if (score >= 80) return <CheckCircle2 size={15} />;
  if (score >= 60) return <Info size={15} />;
  if (score > 0) return <AlertCircle size={15} />;
  return <CircleDashed size={15} />;
}

/** Point-to-point resume completeness breakdown without radar spider SVG clutter. */
export default function ResumeProfileAnalysis({ resume, resumeText, onSelectDimension }: ResumeProfileAnalysisProps) {
  const analysis = useMemo(() => analyzeResumeProfile(resume, resumeText), [resume, resumeText]);
  const overallTone = toneOf(analysis.overallScore);

  return (
    <div className="resume-profile-analysis">
      <div className="student-portrait-card">
        <header className="glass-card-head">
          <strong>AI 人物画像与经历摘要</strong>
        </header>
        <p>{analysis.portrait}</p>
      </div>

      <section aria-label="简历完整性诊断">
        <header className="completeness-heading">
          <div>
            <strong style={{ fontSize: 13.5 }}>完整度核验</strong>
          </div>
          <StatusBadge tone={overallTone}>
            完整度 {analysis.overallScore}%
          </StatusBadge>
        </header>

        <div className={`completeness-progress-bar is-${overallTone}`} aria-hidden="true">
          <i style={{ width: `${Math.max(4, analysis.overallScore)}%` }} />
        </div>

        <div className="completeness-reasons">
          {analysis.dimensions.map((dimension) => (
            <article
              key={dimension.key}
              className={toneOf(dimension.score)}
              role={onSelectDimension ? "button" : undefined}
              tabIndex={onSelectDimension ? 0 : undefined}
              onClick={() => onSelectDimension?.(dimension.key)}
              onKeyDown={(e) => {
                if (onSelectDimension && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectDimension(dimension.key);
                }
              }}
            >
              <span className="dimension-check">{renderDimensionIcon(dimension.score)}</span>
              <div>
                <header>
                  <strong>{dimension.label}</strong>
                  <b className="tabular">{dimension.score} 分</b>
                </header>
                <p>{dimension.reason}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
