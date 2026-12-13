import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { BackendToolTraceItem } from "../../arkClient";
import {
  mapBackendToolTraceToSteps,
  type RuntimeRun,
  type RuntimeScope,
  type RuntimeStep,
  type StartRuntimeRunInput,
  type UpsertRuntimeStepInput,
} from "./agentTimelineTypes";

export type AgentRuntimeActions = {
  startRun: (input: StartRuntimeRunInput) => string;
  upsertStep: (runId: string, step: UpsertRuntimeStepInput) => void;
  finishRun: (runId: string, status?: "done" | "error") => void;
  appendBackendToolTrace: (runId: string, toolTrace?: BackendToolTraceItem[]) => void;
  clearRuns: (scopes?: RuntimeScope[]) => void;
};

export type AgentRuntimeState = {
  runs: RuntimeRun[];
  nowMs: number;
};

const MAX_RETAINED_RUNS = 14;

const NOOP_ACTIONS: AgentRuntimeActions = {
  startRun: () => "",
  upsertStep: () => {},
  finishRun: () => {},
  appendBackendToolTrace: () => {},
  clearRuns: () => {},
};

const EMPTY_STATE: AgentRuntimeState = {
  runs: [],
  nowMs: 0,
};

const AgentRuntimeActionsContext = createContext<AgentRuntimeActions>(NOOP_ACTIONS);
const AgentRuntimeStateContext = createContext<AgentRuntimeState>(EMPTY_STATE);

function createRunId(scope: RuntimeScope): string {
  return `run-${scope}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Provides volatile client-side agent orchestration timeline telemetry and live elapsed clocks.
 * Actions and state use split contexts so 100ms clock updates only re-render timeline subscribers.
 */
export function AgentRuntimeProvider({ children }: { children: ReactNode }) {
  const [runs, setRuns] = useState<RuntimeRun[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasActiveRun = useMemo(() => runs.some((run) => run.status === "running"), [runs]);

  useEffect(() => {
    if (!hasActiveRun) return undefined;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(timer);
  }, [hasActiveRun]);

  const startRun = useCallback((input: StartRuntimeRunInput) => {
    const now = Date.now();
    const runId = input.id?.trim() || createRunId(input.scope);
    const steps: RuntimeStep[] = (input.steps ?? []).map((step) => ({
      id: step.id,
      action: step.action,
      target: step.target,
      status: step.status ?? "running",
      source: step.source ?? "client",
      parallelGroup: step.parallelGroup,
      startedAt: now,
      finishedAt: step.status === "done" || step.status === "error" ? now : undefined,
      detail: step.detail,
      meta: step.meta,
    }));
    const nextRun: RuntimeRun = {
      id: runId,
      scope: input.scope,
      title: input.title,
      status: "running",
      startedAt: now,
      steps,
    };
    setNowMs(now);
    setRuns((prev) => [...prev.filter((item) => item.id !== runId), nextRun].slice(-MAX_RETAINED_RUNS));
    return runId;
  }, []);

  const upsertStep = useCallback((runId: string, stepInput: UpsertRuntimeStepInput) => {
    if (!runId) return;
    const now = Date.now();
    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== runId) return run;
        const idx = run.steps.findIndex((item) => item.id === stepInput.id);
        if (idx === -1) {
          const status = stepInput.status ?? "running";
          const nextStep: RuntimeStep = {
            id: stepInput.id,
            action: stepInput.action ?? stepInput.id,
            target: stepInput.target ?? "",
            status,
            source: stepInput.source ?? "client",
            parallelGroup: stepInput.parallelGroup,
            startedAt: now,
            finishedAt: status === "done" || status === "error" ? now : undefined,
            durationMs: stepInput.durationMs,
            detail: stepInput.detail,
            meta: stepInput.meta,
          };
          return { ...run, steps: [...run.steps, nextStep] };
        }

        const existing = run.steps[idx];
        const nextStatus = stepInput.status ?? existing.status;
        const transitionToActive = existing.status === "pending" && nextStatus === "running";
        const transitionToTerminal =
          (nextStatus === "done" || nextStatus === "error") && existing.status !== nextStatus;
        const updatedStep: RuntimeStep = {
          ...existing,
          action: stepInput.action ?? existing.action,
          target: stepInput.target ?? existing.target,
          status: nextStatus,
          source: stepInput.source ?? existing.source,
          parallelGroup: stepInput.parallelGroup ?? existing.parallelGroup,
          startedAt: transitionToActive ? now : existing.startedAt,
          finishedAt: transitionToTerminal ? now : existing.finishedAt,
          durationMs: stepInput.durationMs ?? existing.durationMs,
          detail: stepInput.detail !== undefined ? stepInput.detail : existing.detail,
          meta: stepInput.meta !== undefined ? stepInput.meta : existing.meta,
        };
        const nextSteps = [...run.steps];
        nextSteps[idx] = updatedStep;
        return { ...run, steps: nextSteps };
      }),
    );
  }, []);

  const finishRun = useCallback((runId: string, status?: "done" | "error") => {
    if (!runId) return;
    const now = Date.now();
    setNowMs(now);
    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== runId) return run;
        const settledSteps = run.steps.map((step) => {
          if (step.status === "running") {
            return {
              ...step,
              status: status === "error" ? ("error" as const) : ("done" as const),
              finishedAt: step.finishedAt ?? now,
            };
          }
          if (step.status === "pending") {
            return {
              ...step,
              status: "done" as const,
              finishedAt: step.finishedAt ?? now,
            };
          }
          return step;
        });
        const anyError = settledSteps.some((step) => step.status === "error");
        return {
          ...run,
          status: status ?? (anyError ? "error" : "done"),
          finishedAt: run.finishedAt ?? now,
          steps: settledSteps,
        };
      }),
    );
  }, []);

  const appendBackendToolTrace = useCallback((runId: string, toolTrace?: BackendToolTraceItem[]) => {
    if (!runId || !toolTrace?.length) return;
    const now = Date.now();
    const mapped = mapBackendToolTraceToSteps(toolTrace, now);
    if (!mapped.length) return;
    setRuns((prev) =>
      prev.map((run) => {
        if (run.id !== runId) return run;
        const existingMap = new Map(run.steps.map((step, index) => [step.id, index]));
        const nextSteps = [...run.steps];
        for (const item of mapped) {
          const hit = existingMap.get(item.id);
          if (hit !== undefined) {
            nextSteps[hit] = item;
          } else {
            nextSteps.push(item);
          }
        }
        return { ...run, steps: nextSteps };
      }),
    );
  }, []);

  const clearRuns = useCallback((scopes?: RuntimeScope[]) => {
    if (!scopes?.length) {
      setRuns([]);
      return;
    }
    const scopeSet = new Set(scopes);
    setRuns((prev) => prev.filter((run) => !scopeSet.has(run.scope)));
  }, []);

  const actions = useMemo<AgentRuntimeActions>(
    () => ({
      startRun,
      upsertStep,
      finishRun,
      appendBackendToolTrace,
      clearRuns,
    }),
    [startRun, upsertStep, finishRun, appendBackendToolTrace, clearRuns],
  );

  const state = useMemo<AgentRuntimeState>(() => ({ runs, nowMs }), [runs, nowMs]);

  return createElement(
    AgentRuntimeActionsContext.Provider,
    { value: actions },
    createElement(AgentRuntimeStateContext.Provider, { value: state }, children),
  );
}

export function useAgentRuntimeActions(): AgentRuntimeActions {
  return useContext(AgentRuntimeActionsContext);
}

export function useAgentRuntimeState(): AgentRuntimeState {
  return useContext(AgentRuntimeStateContext);
}
