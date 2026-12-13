import type { BackendToolTraceItem } from "../../arkClient";

export type RuntimeScope = "assistant" | "review" | "resume" | "matching" | "interview";
export type RuntimeStepStatus = "pending" | "running" | "done" | "error";
export type RuntimeStepSource = "client" | "backend";

export type RuntimeStep = {
  id: string;
  action: string;
  target: string;
  status: RuntimeStepStatus;
  source: RuntimeStepSource;
  parallelGroup?: string;
  startedAt: number;
  finishedAt?: number;
  durationMs?: number;
  detail?: string;
  meta?: Record<string, unknown>;
};

export type RuntimeRun = {
  id: string;
  scope: RuntimeScope;
  title: string;
  status: "running" | "done" | "error";
  startedAt: number;
  finishedAt?: number;
  steps: RuntimeStep[];
};

export type StartRuntimeRunInput = {
  id?: string;
  scope: RuntimeScope;
  title: string;
  steps?: Array<{
    id: string;
    action: string;
    target: string;
    status?: RuntimeStepStatus;
    source?: RuntimeStepSource;
    parallelGroup?: string;
    detail?: string;
    meta?: Record<string, unknown>;
  }>;
};

export type UpsertRuntimeStepInput = {
  id: string;
  action?: string;
  target?: string;
  status?: RuntimeStepStatus;
  source?: RuntimeStepSource;
  parallelGroup?: string;
  durationMs?: number;
  detail?: string;
  meta?: Record<string, unknown>;
};

export function formatRuntimeDuration(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  if (safe < 60_000) {
    return `${(safe / 1000).toFixed(1)}s`;
  }
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m${String(seconds).padStart(2, "0")}s`;
}

export function resolveStepDurationMs(step: RuntimeStep, nowMs: number): number | null {
  if (typeof step.durationMs === "number" && Number.isFinite(step.durationMs)) {
    return Math.max(0, step.durationMs);
  }
  if (step.status === "pending") return null;
  const end = step.status === "running" ? nowMs : (step.finishedAt ?? step.startedAt);
  return Math.max(0, end - step.startedAt);
}

export function mapBackendToolTraceToSteps(
  toolTrace: BackendToolTraceItem[] | undefined,
  fallbackNow = Date.now(),
): RuntimeStep[] {
  if (!Array.isArray(toolTrace) || toolTrace.length === 0) return [];
  return toolTrace
    .filter((item) => item && typeof item.name === "string" && item.name.trim())
    .map((item, idx) => {
      const normalizedStatus: RuntimeStepStatus =
        item.status === "pending" || item.status === "running" || item.status === "error" || item.status === "done"
          ? item.status
          : "done";
      const startedAt = typeof item.startedAt === "number" ? item.startedAt : fallbackNow;
      const finishedAt =
        typeof item.finishedAt === "number"
          ? item.finishedAt
          : normalizedStatus === "done" || normalizedStatus === "error"
            ? startedAt + (typeof item.durationMs === "number" ? Math.max(0, item.durationMs) : 0)
            : undefined;
      const detail = item.detail?.trim() || item.outputSummary?.trim() || item.inputSummary?.trim() || undefined;
      const meta: Record<string, unknown> = {};
      if (item.inputSummary?.trim() && item.inputSummary.trim() !== detail) {
        meta.inputSummary = item.inputSummary.trim();
      }
      if (item.outputSummary?.trim() && item.outputSummary.trim() !== detail) {
        meta.outputSummary = item.outputSummary.trim();
      }
      return {
        id: item.id?.trim() || `backend-${item.name}-${idx}`,
        action: item.label?.trim() || "后端工具",
        target: item.name.trim(),
        status: normalizedStatus,
        source: "backend",
        startedAt,
        finishedAt,
        durationMs: typeof item.durationMs === "number" ? Math.max(0, item.durationMs) : undefined,
        detail,
        meta: Object.keys(meta).length ? meta : undefined,
      };
    });
}
