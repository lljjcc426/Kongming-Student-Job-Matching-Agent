import type { AsyncStatus, JdPipelineStep, PipelineStep } from "../../app/types";

type ResumePipelineStatusProps = {
  hasResume: boolean;
  resumeSource: string;
  modelStatus: AsyncStatus;
  pipelineStep: PipelineStep;
};

const RESUME_STEPS = [
  { id: "intake", label: "接收简历" },
  { id: "structure", label: "解析画像" },
  { id: "jobs", label: "生成岗位" },
  { id: "analysis", label: "匹配建议" },
] as const;

/**
 * Compact 1-line inline pipeline status shown only during active processing or failure
 * so idle workspaces stay uncluttered.
 */
export function ResumePipelineStatus({
  hasResume,
  resumeSource,
  modelStatus,
  pipelineStep,
}: ResumePipelineStatusProps) {
  if (modelStatus !== "loading" && modelStatus !== "error") {
    return null;
  }

  const progressIndex = pipelineStep === "done"
    ? RESUME_STEPS.length
    : pipelineStep === "error"
      ? 1
      : RESUME_STEPS.findIndex((step) => step.id === pipelineStep) + 1;

  return (
    <div
      className={`inline-progress km-sheen-host ${modelStatus}`}
      role="status"
      aria-label="简历分析进度"
    >
      {modelStatus === "loading" ? <span className="km-sheen-beam" aria-hidden="true" /> : null}
      <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
      <strong>{modelStatus === "loading" ? "AI 解析处理中" : "解析未完成"}</strong>
      <div className="inline-progress-steps">
        {RESUME_STEPS.map((step, index) => {
          const active = step.id === pipelineStep;
          const done = hasResume && index < progressIndex - 1;
          return (
            <span key={step.id} className={active ? "active" : done ? "done" : ""}>
              {step.label}
            </span>
          );
        })}
      </div>
      {resumeSource ? <small style={{ color: "var(--lg-ink-muted)" }}>{resumeSource}</small> : null}
    </div>
  );
}

type JdPipelineStatusProps = {
  jdStatus: AsyncStatus;
  jdStep: JdPipelineStep;
  jdMessage: string;
};

const JD_STEPS = [
  { id: "parse", label: "解析 JD" },
  { id: "evaluate", label: "评估适配" },
  { id: "links", label: "整理入口" },
] as const;

/** Compact inline progress indicator shown only while a custom JD analysis is running or errored. */
export function JdPipelineStatus({ jdStatus, jdStep, jdMessage }: JdPipelineStatusProps) {
  if (jdStatus !== "loading" && jdStatus !== "error") {
    return null;
  }

  const progressIndex = jdStep === "done"
    ? JD_STEPS.length
    : jdStep === "error"
      ? 1
      : JD_STEPS.findIndex((step) => step.id === jdStep) + 1;

  return (
    <div className={`inline-progress km-sheen-host ${jdStatus}`} role="status">
      {jdStatus === "loading" ? <span className="km-sheen-beam" aria-hidden="true" /> : null}
      <div className="inline-progress-steps">
        {JD_STEPS.map((step, index) => {
          const active = step.id === jdStep;
          const done = index < progressIndex - 1;
          return (
            <span key={step.id} className={active ? "active" : done ? "done" : ""}>
              {step.label}
            </span>
          );
        })}
      </div>
      {jdMessage ? <span>{jdMessage}</span> : null}
    </div>
  );
}
