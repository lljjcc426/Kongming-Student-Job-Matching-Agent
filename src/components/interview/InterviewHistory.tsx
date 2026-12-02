import { useState } from "react";
import { History } from "lucide-react";
import { loadInterviewHistory, type InterviewReview } from "../../features/assistant/agentMemoryClient";
import { GlassButton, GlassModal, StatusBadge } from "../lumina/GlassPrimitives";

export default function InterviewHistory({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<InterviewReview[]>([]);
  const [status, setStatus] = useState("");

  async function handleOpen() {
    setOpen(true);
    setRecords([]);
    setStatus("正在读取面试历史记录…");
    try {
      const history = await loadInterviewHistory(userId);
      setRecords(history);
      setStatus(history.length ? "" : "暂无已完成的面试记录");
    } catch {
      setStatus("加载失败，请关闭后重试");
    }
  }

  return (
    <>
      <GlassButton size="sm" className="interview-tool-btn interview-history-button" icon={<History size={14} />} onClick={() => void handleOpen()}>
        面试记录
      </GlassButton>

      <GlassModal open={open} title="历史模拟面试与复盘记录" ariaLabel="面试记录" onClose={() => setOpen(false)}>
        <p style={{ margin: 0, fontSize: 12, color: "var(--ink-tertiary)" }}>
          每次面试结束后会自动同步到长期记忆，并联动 AI 助手与成长规划生成针对性建议。
        </p>
        {status ? <p role="status" style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>{status}</p> : null}
        <div className="interview-history-list">
          {records.map((record) => (
            <details key={record.id} className="interview-history-item">
              <summary>
                <span>{record.jobTitle} · {record.interviewType}</span>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <StatusBadge tone={record.reportKind === "formal" ? "success" : "info"}>
                    {record.reportKind === "formal" ? "正式" : "阶段"} · {record.overallScore}分
                  </StatusBadge>
                  <small>{new Date(record.createdAt).toLocaleDateString("zh-CN")}</small>
                </div>
              </summary>
              <div className="interview-history-detail">
                <p style={{ margin: "0 0 8px" }}>{record.summary}</p>
                {record.review.turns?.map((turn, idx) => (
                  <div key={idx} className="interview-history-turn">
                    <strong>{idx + 1}. {turn.question}</strong>
                    <p>{turn.answer || "已跳过"}</p>
                  </div>
                ))}
                {record.review.improvements?.length ? (
                  <ul className="compact-bullets" style={{ marginTop: 8 }}>
                    {record.review.improvements.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </GlassModal>
    </>
  );
}
