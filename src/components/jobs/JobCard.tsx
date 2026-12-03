import type { Job } from "../../data";
import type { MatchResult } from "../../matchEngine";

type JobCardProps = {
  job: Job;
  active: boolean;
  result: MatchResult;
  onSelect: () => void;
};

/** Clean Porcelain sidebar list item without mini bar charts or heavy rounded outer boxes. */
export default function JobCard({ job, active, result, onSelect }: JobCardProps) {
  return (
    <button className={`job-card ${active ? "active" : ""}`} onClick={onSelect} type="button">
      <div className="job-card-top">
        <span className="ui-badge ui-badge--info" style={{ padding: "2px 8px", fontSize: 11 }}>{job.track}</span>
        <span className="job-card-score tabular">{result.total} 分</span>
      </div>
      <strong>{job.title}</strong>
      <p>{job.city} · {job.level} · {job.companyScenario}</p>
      <small style={{ fontSize: 11, color: "var(--lg-ink-muted)" }}>
        {job.knowledgeBase ? `职业知识库 · ${job.knowledgeBase.source}` : `优先级 ${job.priority}`}
      </small>
    </button>
  );
}
