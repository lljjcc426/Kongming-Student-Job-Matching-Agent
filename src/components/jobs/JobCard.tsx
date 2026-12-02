import type { Job } from "../../data";
import type { MatchResult } from "../../matchEngine";

type JobCardProps = {
  job: Job;
  active: boolean;
  result: MatchResult;
  onSelect: () => void;
};

export default function JobCard({ job, active, result, onSelect }: JobCardProps) {
  return (
    <button className={`lg-glass job-card ${active ? "active" : ""}`} onClick={onSelect} type="button">
      <div className="job-card-top">
        <span className="ui-badge ui-badge--info" style={{ padding: "2px 8px", fontSize: 11 }}>{job.track}</span>
        <small>
          {job.knowledgeBase ? `职业知识库 · ${job.knowledgeBase.source}` : `优先级 ${job.priority}`}
        </small>
      </div>
      <strong>{job.title}</strong>
      <p>{job.city} · {job.level} · {job.companyScenario}</p>
      <div className="job-card-bottom">
        <b className="tabular">{result.total}</b>
        <div className="job-card-bar"><i style={{ width: `${result.total}%` }} /></div>
      </div>
    </button>
  );
}
