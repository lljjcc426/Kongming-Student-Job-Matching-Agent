import { useMemo } from "react";
import { CheckCircle2 } from "lucide-react";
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

/** Point-to-point resume completeness breakdown without radar spider SVG clutter. */
export default function ResumeProfileAnalysis({ resume, resumeText, onSelectDimension }: ResumeProfileAnalysisProps) {
  const analysis = useMemo(() => analyzeResumeProfile(resume, resumeText), [resume, resumeText]);

  return (
    <div className="resume-profile-analysis">
      <div className="student-portrait-card">
        <header className="glass-card-head">
          <strong>AI 人物画像与经历摘要</strong>
          <StatusBadge tone={resume ? "success" : "neutral"}>{resume ? "基于当前简历事实" : "等待解析"}</StatusBadge>
        </header>
        <p>{analysis.portrait}</p>
      </div>

      <section aria-label="简历完整性诊断">
        <header className="completeness-heading">
          <div>
            <strong style={{ fontSize: 13.5 }}>点对点完整度核验（六维）</strong>
            <small style={{ display: "block", fontSize: 12, color: "var(--lg-ink-muted)" }}>
              点击任意缺失维度可直接定位回填字段
            </small>
          </div>
          <StatusBadge tone={toneOf(analysis.overallScore)}>
            完整度 {analysis.overallScore}%
          </StatusBadge>
        </header>

        <div className="completeness-progress-bar" aria-hidden="true">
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
              <span className="dimension-check"><CheckCircle2 size={15} /></span>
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
