import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  requestResumeReview,
  type ResumeReviewAnnotation,
  type ResumeReviewerRole,
} from "./resumeReviewClient";
import { resolveUtf16Annotations } from "./highlightRanges";

export type ReviewerProgressStatus = "idle" | "running" | "done" | "error";

export type ReviewerProgressState = {
  reviewer: ResumeReviewerRole;
  status: ReviewerProgressStatus;
  summary: string;
  error: string;
  count: number;
};

export type ReviewerStateMap = Record<ResumeReviewerRole, ReviewerProgressState>;

const EMPTY_REVIEWER_STATES = (): ReviewerStateMap => ({
  evidence: { reviewer: "evidence", status: "idle", summary: "", error: "", count: 0 },
  expression: { reviewer: "expression", status: "idle", summary: "", error: "", count: 0 },
});

/**
 * Coordinates parallel `evidence` and `expression` POST /api/ark `resume-review` calls,
 * tracks independent live progress/errors, and invalidates stale spans whenever text edits occur.
 */
export function useResumeReview(currentResumeText: string) {
  const [annotationsByRole, setAnnotationsByRole] = useState<Record<ResumeReviewerRole, ResumeReviewAnnotation[]>>({
    evidence: [],
    expression: [],
  });
  const [reviewerStates, setReviewerStates] = useState<ReviewerStateMap>(EMPTY_REVIEWER_STATES);
  const [reviewedText, setReviewedText] = useState("");
  const [staleNotice, setStaleNotice] = useState("");

  const epochRef = useRef(0);
  const roleVersionRef = useRef<Record<ResumeReviewerRole, number>>({ evidence: 0, expression: 0 });
  const currentTextRef = useRef(currentResumeText);
  currentTextRef.current = currentResumeText;
  const abortRefs = useRef<Partial<Record<ResumeReviewerRole, AbortController>>>({});

  const cancelInflight = useCallback((roles: ResumeReviewerRole[] = ["evidence", "expression"]) => {
    for (const role of roles) {
      abortRefs.current[role]?.abort();
      delete abortRefs.current[role];
    }
  }, []);

  const clearReviewState = useCallback((notice = "") => {
    epochRef.current += 1;
    roleVersionRef.current.evidence += 1;
    roleVersionRef.current.expression += 1;
    cancelInflight();
    setAnnotationsByRole({ evidence: [], expression: [] });
    setReviewerStates(EMPTY_REVIEWER_STATES());
    setReviewedText("");
    setStaleNotice(notice);
  }, [cancelInflight]);

  // Discard stale highlights & cancel outdated in-flight reviews whenever resume text diverges
  useEffect(() => {
    if (!reviewedText) return;
    if (currentResumeText !== reviewedText) {
      clearReviewState(currentResumeText.trim() ? "原文已更新，已清除过期批注，可点击重新审阅。" : "");
    }
  }, [currentResumeText, reviewedText, clearReviewState]);

  useEffect(() => () => cancelInflight(), [cancelInflight]);

  const runReview = useCallback(async ({
    resumeText,
    jobTitle,
    userMessage,
    reviewers = ["evidence", "expression"],
  }: {
    resumeText: string;
    jobTitle?: string;
    userMessage?: string;
    reviewers?: ResumeReviewerRole[];
  }) => {
    const targetText = resumeText;
    if (!targetText.trim()) return;

    const isFreshFullRun = reviewedText !== targetText || reviewers.length === 2;
    if (isFreshFullRun) {
      epochRef.current += 1;
    }
    const runEpoch = epochRef.current;

    cancelInflight(reviewers);
    setStaleNotice("");
    setReviewedText(targetText);
    if (isFreshFullRun && reviewers.length === 2) {
      setAnnotationsByRole({ evidence: [], expression: [] });
    }

    setReviewerStates((prev) => {
      const next = isFreshFullRun && reviewers.length === 2 ? EMPTY_REVIEWER_STATES() : { ...prev };
      for (const role of reviewers) {
        next[role] = { reviewer: role, status: "running", summary: "", error: "", count: 0 };
      }
      return next;
    });

    await Promise.allSettled(
      reviewers.map(async (role) => {
        const controller = new AbortController();
        abortRefs.current[role] = controller;
        const roleVersion = ++roleVersionRef.current[role];
        const result = await requestResumeReview(
          {
            task: "resume-review",
            resumeText: targetText,
            reviewer: role,
            ...(jobTitle?.trim() ? { jobTitle: jobTitle.trim() } : {}),
            ...(userMessage?.trim() ? { userMessage: userMessage.trim() } : {}),
          },
          { signal: controller.signal },
        );

        if (
          epochRef.current !== runEpoch
          || roleVersionRef.current[role] !== roleVersion
          || currentTextRef.current !== targetText
        ) {
          return;
        }
        if (!result.ok && result.error === "aborted") {
          return;
        }

        if (!result.ok) {
          setReviewerStates((prev) => ({
            ...prev,
            [role]: { reviewer: role, status: "error", summary: "", error: result.error, count: 0 },
          }));
          return;
        }

        setAnnotationsByRole((prev) => ({
          ...prev,
          [role]: result.annotations,
        }));
        setReviewerStates((prev) => ({
          ...prev,
          [role]: {
            reviewer: role,
            status: "done",
            summary: result.content,
            error: "",
            count: result.annotations.length,
          },
        }));
      }),
    );
  }, [cancelInflight, reviewedText]);

  const rawAnnotations = useMemo(
    () => [...annotationsByRole.evidence, ...annotationsByRole.expression],
    [annotationsByRole],
  );

  const isFresh = Boolean(reviewedText && reviewedText === currentResumeText);

  const resolvedAnnotations = useMemo(
    () => (isFresh ? resolveUtf16Annotations(currentResumeText, rawAnnotations) : []),
    [isFresh, currentResumeText, rawAnnotations],
  );

  const isRunning = reviewerStates.evidence.status === "running" || reviewerStates.expression.status === "running";

  return {
    reviewerStates,
    annotations: resolvedAnnotations,
    isRunning,
    hasReviewedCurrent: isFresh,
    staleNotice,
    runReview,
    clearReviewState,
  };
}
