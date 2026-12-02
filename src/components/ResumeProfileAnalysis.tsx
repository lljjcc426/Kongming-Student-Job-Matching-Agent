import { useMemo } from "react";
import { CheckCircle2, Radar } from "lucide-react";
import type { StructuredResume } from "../modelParsers";
import { analyzeResumeProfile, type ResumeCompletenessKey } from "../resumeCompleteness";
import { GlassCard, StatusBadge } from "./lumina/GlassPrimitives";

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

function CompactRadarSvg({ dimensions }: { dimensions: Array<{ label: string; score: number }> }) {
  const cx = 148;
  const cy = 108;
  const maxR = 62;
  const count = Math.max(3, dimensions.length);
  const angleAt = (i: number) => (-Math.PI / 2) + (i * Math.PI * 2) / count;
  const pt = (i: number, r: number) => [cx + r * Math.cos(angleAt(i)), cy + r * Math.sin(angleAt(i))];

  const rings = [0.33, 0.66, 1].map((ratio) => {
    const d = dimensions.map((_, i) => pt(i, maxR * ratio).map((n) => n.toFixed(1)).join(",")).join(" ");
    return <polygon key={ratio} points={d} fill="none" stroke="rgba(15, 23, 42, 0.1)" strokeWidth="1" />;
  });

  const axes = dimensions.map((_, i) => {
    const [x, y] = pt(i, maxR);
    return <line key={i} x1={cx} y1={cy} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="rgba(15, 23, 42, 0.09)" strokeWidth="1" />;
  });

  const dataPts = dimensions.map((d, i) => pt(i, maxR * (d.score / 100)).map((n) => n.toFixed(1)).join(",")).join(" ");

  return (
    <svg width="296" height="216" viewBox="0 0 296 216" aria-label="六维完整度雷达图" style={{ maxWidth: "100%", height: "auto" }}>
      {rings}
      {axes}
      <polygon points={dataPts} fill="rgba(0, 122, 255, 0.22)" stroke="#007aff" strokeWidth="2" />
      {dimensions.map((d, i) => {
        const [dx, dy] = pt(i, maxR * (d.score / 100));
        const [lx, ly] = pt(i, maxR + 18);
        const anchor = Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end";
        return (
          <g key={d.label}>
            <circle cx={dx.toFixed(1)} cy={dy.toFixed(1)} r="3.4" fill="#007aff" stroke="#ffffff" strokeWidth="1.5" />
            <text x={lx.toFixed(1)} y={(ly + 4).toFixed(1)} textAnchor={anchor} fontSize="11" fontWeight="600" fill="#334155">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ResumeProfileAnalysis({ resume, resumeText, onSelectDimension }: ResumeProfileAnalysisProps) {
  const analysis = useMemo(() => analyzeResumeProfile(resume, resumeText), [resume, resumeText]);

  return (
    <div className="resume-profile-analysis">
      <GlassCard spotlight className="student-portrait-card glass-panel-pad">
        <header className="glass-card-head">
          <strong>人物画像</strong>
          <StatusBadge tone={resume ? "success" : "neutral"}>{resume ? "基于当前简历事实" : "等待生成"}</StatusBadge>
        </header>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65, color: "var(--ink-secondary)" }}>{analysis.portrait}</p>
      </GlassCard>

      <GlassCard className="resume-completeness-card glass-panel-pad" aria-label="简历完整度分析">
        <header className="completeness-heading">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="completeness-icon"><Radar size={16} /></span>
            <div>
              <strong>简历完整度</strong>
              <small style={{ display: "block", fontSize: 11.5, color: "var(--ink-tertiary)" }}>六个维度等权计算</small>
            </div>
          </div>
          <div className={`completeness-total tabular ${toneOf(analysis.overallScore)}`}>
            <strong>{analysis.overallScore}</strong>
            <span>分</span>
          </div>
        </header>

        <div className="completeness-radar-wrap">
          <CompactRadarSvg dimensions={analysis.dimensions} />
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
      </GlassCard>
    </div>
  );
}
