import type { BackendToolTraceItem } from "../../arkClient";

export type ResumeReviewerRole = "evidence" | "expression";

export type ResumeReviewAnnotation = {
  id: string;
  start: number;
  end: number;
  quote: string;
  comment: string;
  suggestion: string;
  reviewer: ResumeReviewerRole;
};

export type ResumeReviewRequest = {
  task: "resume-review";
  resumeText: string;
  reviewer: ResumeReviewerRole;
  jobTitle?: string;
  userMessage?: string;
};

export type ResumeReviewApiResponse = {
  ok: boolean;
  annotations?: Array<Partial<Omit<ResumeReviewAnnotation, "id">> & { start: number; end: number }>;
  content?: string;
  error?: string;
  model?: string;
  toolTrace?: BackendToolTraceItem[];
};

const DEFAULT_TIMEOUT_MS = 65_000;

export async function requestResumeReview(
  payload: ResumeReviewRequest,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<
  | { ok: true; annotations: ResumeReviewAnnotation[]; content: string; model?: string; toolTrace?: BackendToolTraceItem[] }
  | { ok: false; error: string }
> {
  const endpoint = import.meta.env.VITE_ARK_API_URL || "/api/ark";
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const combinedSignal = options.signal
    ? AbortSignal.any([options.signal, timeoutController.signal])
    : timeoutController.signal;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: combinedSignal,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as ResumeReviewApiResponse;
    if (!response.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || `${payload.reviewer === "evidence" ? "实证" : "表达"}审阅服务暂不可用`,
      };
    }

    const rawList = Array.isArray(data.annotations) ? data.annotations : [];
    const annotations: ResumeReviewAnnotation[] = rawList
      .filter((item) => item && typeof item.start === "number" && typeof item.end === "number")
      .map((item, idx) => ({
        id: `${payload.reviewer}-${item.start}-${item.end}-${idx}`,
        start: item.start,
        end: item.end,
        quote: typeof item.quote === "string" ? item.quote : "",
        comment: typeof item.comment === "string" ? item.comment.trim() : "",
        suggestion: typeof item.suggestion === "string" ? item.suggestion.trim() : "",
        reviewer: item.reviewer === "evidence" || item.reviewer === "expression" ? item.reviewer : payload.reviewer,
      }))
      .filter((item) => Boolean(item.comment || item.suggestion || item.quote));

    return {
      ok: true,
      annotations,
      content: typeof data.content === "string" ? data.content.trim() : "",
      model: data.model,
      toolTrace: Array.isArray(data.toolTrace) ? data.toolTrace : undefined,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        error: options.signal?.aborted ? "aborted" : "审阅请求超时，请稍后重试。",
      };
    }
    return {
      ok: false,
      error: "审阅请求失败，请检查网络连接。",
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
