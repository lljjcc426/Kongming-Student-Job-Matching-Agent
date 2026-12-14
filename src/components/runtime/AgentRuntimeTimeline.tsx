import { useMemo, useState } from "react";
import { AlertCircle, Check, ChevronDown, ChevronRight, Circle, Loader2 } from "lucide-react";
import {
  formatRuntimeDuration,
  resolveStepDurationMs,
  type RuntimeRun,
  type RuntimeScope,
  type RuntimeStep,
} from "../../features/runtime/agentTimelineTypes";
import { useAgentRuntimeState } from "../../features/runtime/useAgentRuntimeTimeline";

type AgentRuntimeTimelineProps = {
  scopes?: RuntimeScope[];
  maxRuns?: number;
  className?: string;
  compactHistory?: boolean;
  defaultExpanded?: boolean;
};

function stepStatusIcon(status: RuntimeStep["status"]) {
  if (status === "running") return <Loader2 size={13} className="animate-spin text-[var(--lg-accent)] shrink-0" />;
  if (status === "done") return <Check size={13} className="text-[var(--lg-mint)] shrink-0" />;
  if (status === "error") return <AlertCircle size={13} className="text-[var(--lg-rose)] shrink-0" />;
  return <Circle size={11} className="text-[var(--lg-ink-muted)] shrink-0" />;
}

function RuntimeRunCard({
  run,
  nowMs,
  isLatest,
  defaultExpanded = true,
}: {
  run: RuntimeRun;
  nowMs: number;
  isLatest: boolean;
  defaultExpanded?: boolean;
}) {
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const [openStepIds, setOpenStepIds] = useState<Record<string, boolean>>({});

  const hasStepError = run.steps.some((step) => step.status === "error");
  const expanded = userExpanded ?? (run.status === "running" || hasStepError || (defaultExpanded && isLatest));
  const effectiveNow = run.status === "running" ? Math.max(nowMs, run.startedAt) : (run.finishedAt ?? run.startedAt);
  const runElapsedMs = Math.max(0, effectiveNow - run.startedAt);

  const parallelCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const step of run.steps) {
      if (step.parallelGroup) {
        counts[step.parallelGroup] = (counts[step.parallelGroup] ?? 0) + 1;
      }
    }
    return counts;
  }, [run.steps]);

  const doneCount = run.steps.filter((step) => step.status === "done").length;
  const errorCount = run.steps.filter((step) => step.status === "error").length;
  const hasBackendTrace = run.steps.some((step) => step.source === "backend");

  const statusSummary =
    run.status === "running"
      ? `执行中 ${doneCount}/${run.steps.length}`
      : errorCount > 0
        ? `${doneCount}/${run.steps.length} 完成 · ${errorCount} 异常`
        : `${run.steps.length} 步完成`;

  const toggleStep = (stepId: string) => {
    setOpenStepIds((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  return (
    <div
      className={`runtime-timeline-card ${run.status === "running" ? "is-running" : ""}`}
      data-testid="agent-runtime-timeline"
      data-run-scope={run.scope}
      data-run-status={run.status}
    >
      <button
        type="button"
        className="runtime-timeline-head"
        aria-expanded={expanded}
        onClick={() => setUserExpanded((prev) => !(prev ?? expanded))}
      >
        {stepStatusIcon(run.status === "running" ? "running" : errorCount > 0 ? "error" : "done")}
        <span className="runtime-timeline-title">{run.title}</span>
        <span className="runtime-timeline-count">{statusSummary}</span>
        {hasBackendTrace ? (
          <span
            className="runtime-step-source"
            style={{
              background: "var(--lg-accent-soft)",
              color: "var(--lg-accent)",
            }}
          >
            含后端工具
          </span>
        ) : null}
        <span className="runtime-timeline-elapsed">{formatRuntimeDuration(runElapsedMs)}</span>
        {expanded ? (
          <ChevronDown size={14} className="text-[var(--lg-ink-muted)] shrink-0" />
        ) : (
          <ChevronRight size={14} className="text-[var(--lg-ink-muted)] shrink-0" />
        )}
      </button>

      {expanded ? (
        <div className="runtime-steps-list">
          {run.steps.map((step) => {
            const hasDetails = Boolean(step.detail || (step.meta && Object.keys(step.meta).length > 0));
            const stepOpen = Boolean(openStepIds[step.id] ?? step.status === "error");
            const stepDuration = resolveStepDurationMs(step, effectiveNow);
            const isParallel = Boolean(step.parallelGroup && (parallelCounts[step.parallelGroup] ?? 0) > 1);

            return (
              <div key={step.id} className="runtime-step-wrap">
                <button
                  type="button"
                  disabled={!hasDetails}
                  onClick={() => hasDetails && toggleStep(step.id)}
                  className={`runtime-step-row ${step.status === "running" ? "is-working" : ""} ${!hasDetails ? "cursor-default" : "cursor-pointer"}`}
                  aria-expanded={hasDetails ? stepOpen : undefined}
                >
                  {stepStatusIcon(step.status)}
                  <span className="runtime-step-action">{step.action}</span>
                  {step.target ? <span className="runtime-step-target">{step.target}</span> : null}
                  {isParallel ? (
                    <span className="runtime-step-source">并行</span>
                  ) : null}
                  <span
                    className="runtime-step-source"
                    data-source={step.source}
                  >
                    {step.source === "backend" ? "后端工具" : "前端链路"}
                  </span>
                  <span className="runtime-step-time">
                    {stepDuration !== null ? formatRuntimeDuration(stepDuration) : "等待中"}
                  </span>
                  {hasDetails ? (
                    stepOpen ? (
                      <ChevronDown size={12} className="text-[var(--lg-ink-muted)] shrink-0" />
                    ) : (
                      <ChevronRight size={12} className="text-[var(--lg-ink-muted)] shrink-0" />
                    )
                  ) : null}
                </button>

                {hasDetails && stepOpen ? (
                  <div className="runtime-step-detail">
                    {step.detail ? <div>{step.detail}</div> : null}
                    {step.meta && Object.keys(step.meta).length > 0 ? (
                      <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-[var(--lg-ink-secondary)]">
                        {JSON.stringify(step.meta, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Renders chronological runtime execution timelines filtered by workspace scope.
 * Shows live elapsed clocks for active runs and optional backend `toolTrace` sub-steps.
 */
export default function AgentRuntimeTimeline({
  scopes,
  maxRuns = 2,
  className = "",
  compactHistory = true,
  defaultExpanded = true,
}: AgentRuntimeTimelineProps) {
  const { runs, nowMs } = useAgentRuntimeState();

  const visibleRuns = useMemo(() => {
    const filtered = scopes?.length ? runs.filter((run) => scopes.includes(run.scope)) : runs;
    return filtered.slice(-maxRuns).reverse();
  }, [maxRuns, runs, scopes]);

  if (!visibleRuns.length) return null;

  const displayedRuns = compactHistory ? visibleRuns : visibleRuns.slice(0, 1);

  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()} data-testid="agent-runtime-list">
      {displayedRuns.map((run, index) => (
        <RuntimeRunCard key={run.id} run={run} nowMs={nowMs} isLatest={index === 0} defaultExpanded={defaultExpanded} />
      ))}
    </div>
  );
}
