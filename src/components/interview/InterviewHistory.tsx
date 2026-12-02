import { useRef, useState } from "react";
import { loadInterviewHistory, type InterviewReview } from "../../features/assistant/agentMemoryClient";

export default function InterviewHistory({ userId }: { userId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [records, setRecords] = useState<InterviewReview[]>([]);
  const [status, setStatus] = useState("");
  async function open() {
    dialog.current?.showModal();
    setRecords([]);
    setStatus("正在加载…");
    try {
      const history = await loadInterviewHistory(userId);
      setRecords(history);
      setStatus(history.length ? "" : "暂无已完成的面试");
    } catch {
      setStatus("加载失败，请关闭后重试");
    }
  }
  return <>
    <button type="button" className="interview-tool-btn interview-history-button" onClick={open}>面试记录</button>
    <dialog className="interview-history" ref={dialog} aria-label="面试记录">
      <header><h2>面试记录</h2><button className="interview-tool-btn" onClick={() => dialog.current?.close()}>关闭</button></header>
      {status && <p role="status">{status}</p>}
      {records.map(record => <details key={record.id}>
        <summary>{record.jobTitle} · {record.interviewType} · {new Date(record.createdAt).toLocaleString("zh-CN")}</summary>
        <p>{record.reportKind === "formal" ? "正式报告" : "阶段报告"} · {record.overallScore} 分</p>
        <p>{record.summary}</p>
        {record.review.turns?.map((turn, index) => <section key={index}><strong>{index + 1}. {turn.question}</strong><p>{turn.answer || "已跳过"}</p></section>)}
        {!!record.review.improvements?.length && <><h3>改进建议</h3><ul>{record.review.improvements.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
      </details>)}
    </dialog>
  </>;
}
