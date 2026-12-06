import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, History, X } from "lucide-react";
import { loadInterviewHistory, type InterviewReview } from "../../features/assistant/agentMemoryClient";
import { GlassButton, StatusBadge } from "../lumina/GlassPrimitives";

/**
 * Right slide-over drawer displaying saved interview transcripts and weakness reviews
 * while preserving the "面试记录" button label.
 */
export default function InterviewHistory({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<InterviewReview[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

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

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="session-panel-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <aside className="session-panel" role="dialog" aria-modal="true" aria-label="面试记录">
                <header className="session-panel-head">
                  <strong>历史模拟面试与复盘</strong>
                  <button
                    type="button"
                    className="ui-btn ui-btn--quiet ui-icon-btn"
                    aria-label="关闭面试记录"
                    onClick={() => setOpen(false)}
                  >
                    <X size={16} />
                  </button>
                </header>
                <div className="session-panel-body">
                  <p className="studio-muted-hint">
                    每次面试结束后自动同步至长期记忆，联动 AI 助手与成长规划提供针对性建议。
                  </p>
                  {status ? <p role="status" className="studio-muted-hint">{status}</p> : null}
                  <div className="interview-history-list">
                    {records.map((record, index) => {
                      const prev = records[index + 1];
                      const delta = prev ? record.overallScore - prev.overallScore : null;
                      return (
                        <details key={record.id} className="interview-history-item">
                          <summary>
                            <span>{record.jobTitle} · {record.interviewType}</span>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                              {delta !== null && delta !== 0 ? (
                                <StatusBadge tone={delta > 0 ? "success" : "warning"}>
                                  {delta > 0 ? `+${delta}` : delta}
                                </StatusBadge>
                              ) : null}
                              <StatusBadge tone={record.reportKind === "formal" ? "success" : "info"}>
                                {record.reportKind === "formal" ? "正式" : "阶段"} · {record.overallScore}分
                              </StatusBadge>
                              <small>{new Date(record.createdAt).toLocaleDateString("zh-CN")}</small>
                              <ChevronDown size={14} className="ah-disclosure-icon" aria-hidden="true" />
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
                      );
                    })}
                  </div>
                </div>
              </aside>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
