import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import AssistantChatPanel, { type AssistantChatMessage, type AssistantChatStatus } from "../components/AssistantChatPanel";
import ResumeCollabPane, { type CollabPaneMode } from "../components/assistant/ResumeCollabPane";
import { SegmentedControl } from "../components/lumina/GlassPrimitives";
import type { AsyncStatus } from "../app/types";
import type { StructuredResume } from "../modelParsers";
import type {
  AgentFeedback,
  AgentFeedbackRating,
  AgentMemoryStatus,
} from "../features/assistant/agentMemoryClient";
import { useResumeReview } from "../features/resumeReview/useResumeReview";

type AIAssistantPageProps = {
  userId: string;
  messages: AssistantChatMessage[];
  input: string;
  status: AssistantChatStatus;
  statusMessage: string;
  speaking?: boolean;
  voiceOutputEnabled?: boolean;
  onToggleVoiceOutput?: () => void;
  bodyRef: RefObject<HTMLDivElement | null>;
  memoryStatus: AgentMemoryStatus;
  memoryCount: number;
  memoryUpdatedAt: string | null;
  feedback: AgentFeedback[];
  resumeText: string;
  structuredResume: StructuredResume | null;
  resumeSourceName: string;
  documentStatus: AsyncStatus;
  uploadMessage: string;
  defaultJobTitle?: string;
  onUploadResume: (file?: File) => void | Promise<void>;
  onPasteResume: (rawText: string) => void;
  onReplaceResumeText: (nextText: string) => void;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onVoiceInput: () => void;
  onClearMemory: () => void;
  onFeedback: (messageId: string, rating: AgentFeedbackRating, correction?: string) => Promise<void>;
};

export default function AIAssistantPage({
  userId,
  messages,
  input,
  status,
  statusMessage,
  speaking,
  voiceOutputEnabled,
  onToggleVoiceOutput,
  bodyRef,
  memoryStatus,
  memoryCount,
  memoryUpdatedAt,
  feedback,
  resumeText,
  structuredResume,
  resumeSourceName,
  documentStatus,
  uploadMessage,
  defaultJobTitle = "",
  onUploadResume,
  onPasteResume,
  onReplaceResumeText,
  onInputChange,
  onSend,
  onVoiceInput,
  onClearMemory,
  onFeedback,
}: AIAssistantPageProps) {
  const [collabOpen, setCollabOpen] = useState(() => Boolean(resumeText.trim()));
  const [collabMode, setCollabMode] = useState<CollabPaneMode>("review");
  const [startInEdit, setStartInEdit] = useState(false);
  const [jobTitle, setJobTitle] = useState(defaultJobTitle);
  const [mobileView, setMobileView] = useState<"chat" | "review" | "latex">("chat");
  const [collabWidthPct, setCollabWidthPct] = useState<number | null>(null);
  const [resizingSplit, setResizingSplit] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pendingUploadReviewRef = useRef(false);
  const prevDocStatusRef = useRef(documentStatus);
  const seededDefaultJobRef = useRef(Boolean(defaultJobTitle.trim()));

  useEffect(() => {
    const trimmed = defaultJobTitle.trim();
    if (!trimmed) {
      seededDefaultJobRef.current = false;
      return;
    }
    if (!seededDefaultJobRef.current && !jobTitle.trim()) {
      setJobTitle(defaultJobTitle);
      seededDefaultJobRef.current = true;
    }
  }, [defaultJobTitle, jobTitle]);

  const {
    reviewerStates,
    annotations,
    isRunning,
    hasReviewedCurrent,
    staleNotice,
    runReview,
    clearReviewState,
  } = useResumeReview(resumeText);

  const latestUserQuestion = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

  useEffect(() => {
    const prev = prevDocStatusRef.current;
    prevDocStatusRef.current = documentStatus;
    if (pendingUploadReviewRef.current && prev === "loading" && documentStatus === "ready" && resumeText.trim()) {
      pendingUploadReviewRef.current = false;
      setCollabOpen(true);
      setCollabMode("review");
      setStartInEdit(false);
      void runReview({
        resumeText,
        jobTitle,
        userMessage: latestUserQuestion || undefined,
      });
    } else if (documentStatus === "error") {
      pendingUploadReviewRef.current = false;
    }
  }, [documentStatus, resumeText, jobTitle, latestUserQuestion, runReview]);

  const handleUploadWithReview = async (file?: File) => {
    if (!file) return;
    pendingUploadReviewRef.current = true;
    setCollabOpen(true);
    setCollabMode("review");
    setStartInEdit(false);
    await onUploadResume(file);
  };

  const handleOpenPasteResume = () => {
    setCollabOpen(true);
    setCollabMode("review");
    setStartInEdit(true);
    setMobileView("review");
  };

  const handleOpenLatex = () => {
    setCollabOpen(true);
    setCollabMode("latex");
    setMobileView("latex");
  };

  const handleToggleCollab = () => {
    if (collabOpen) {
      setCollabOpen(false);
      setMobileView("chat");
    } else {
      setCollabOpen(true);
      setCollabMode("review");
    }
  };

  const effectiveWidthPct = collabWidthPct ?? (collabMode === "latex" ? 62 : 47);

  const handleSplitPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    event.preventDefault();
    setResizingSplit(true);
    const updateFromClientX = (clientX: number) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width) return;
      const rightRatio = ((rect.right - clientX) / rect.width) * 100;
      setCollabWidthPct(Math.max(30, Math.min(70, Number(rightRatio.toFixed(1)))));
    };
    updateFromClientX(event.clientX);
    const onMove = (moveEvent: PointerEvent) => updateFromClientX(moveEvent.clientX);
    const onUp = () => {
      setResizingSplit(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleSplitKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setCollabWidthPct((prev) => Math.min(70, (prev ?? effectiveWidthPct) + 3));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setCollabWidthPct((prev) => Math.max(30, (prev ?? effectiveWidthPct) - 3));
    } else if (event.key === "Home" || event.key === "Enter") {
      event.preventDefault();
      setCollabWidthPct(null);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`ai-assistant-page ${collabOpen ? "has-collab" : ""} ${collabOpen && collabMode === "latex" ? "is-latex-mode" : ""}`}
      data-mobile-view={mobileView}
      style={
        collabOpen && collabWidthPct !== null
          ? ({ "--collab-width": `${collabWidthPct}%` } as CSSProperties)
          : undefined
      }
    >
      <div className="assistant-mobile-tabs">
        <SegmentedControl
          ariaLabel="手机端视图切换"
          variant="pill"
          value={mobileView}
          onChange={(next) => {
            if (next === "review") {
              setCollabOpen(true);
              setCollabMode("review");
            } else if (next === "latex") {
              setCollabOpen(true);
              setCollabMode("latex");
            }
            setMobileView(next);
          }}
          options={[
            { value: "chat" as const, label: "对话助手" },
            { value: "review" as const, label: `原文批注${annotations.length ? ` (${annotations.length})` : ""}` },
            { value: "latex" as const, label: "LaTeX 编译" },
          ]}
        />
      </div>

      <AssistantChatPanel
        messages={messages}
        input={input}
        status={status}
        statusMessage={statusMessage}
        speaking={speaking}
        voiceOutputEnabled={voiceOutputEnabled}
        onToggleVoiceOutput={onToggleVoiceOutput}
        bodyRef={bodyRef}
        memoryStatus={memoryStatus}
        memoryCount={memoryCount}
        memoryUpdatedAt={memoryUpdatedAt}
        feedback={feedback}
        onInputChange={onInputChange}
        onSend={onSend}
        onVoiceInput={onVoiceInput}
        onClearMemory={() => {
          clearReviewState();
          onClearMemory();
        }}
        onFeedback={onFeedback}
        onQuickQuestion={onInputChange}
        hasResume={Boolean(resumeText.trim())}
        collabOpen={collabOpen}
        annotationCount={annotations.length}
        onToggleCollab={handleToggleCollab}
        onUploadResume={handleUploadWithReview}
        onOpenPasteResume={handleOpenPasteResume}
        onOpenLatex={handleOpenLatex}
      />

      {collabOpen ? (
        <>
          <div
            className="harness-split-resizer"
            role="separator"
            aria-orientation="vertical"
            aria-label="调整协作区宽度"
            aria-valuenow={Math.round(effectiveWidthPct)}
            aria-valuemin={30}
            aria-valuemax={70}
            tabIndex={0}
            title="拖拽调整分栏宽度（双击恢复默认）"
            data-dragging={resizingSplit ? "true" : undefined}
            onPointerDown={handleSplitPointerDown}
            onDoubleClick={() => setCollabWidthPct(null)}
            onKeyDown={handleSplitKeyDown}
          />
          <ResumeCollabPane
          userId={userId}
          resumeText={resumeText}
          structuredResume={structuredResume}
          sourceName={resumeSourceName}
          documentStatus={documentStatus}
          uploadMessage={uploadMessage}
          jobTitle={jobTitle}
          onJobTitleChange={setJobTitle}
          activeMode={collabMode}
          onModeChange={(nextMode) => {
            setCollabMode(nextMode);
            setMobileView(nextMode);
          }}
          startInEdit={startInEdit}
          onConsumeStartEdit={() => setStartInEdit(false)}
          reviewerStates={reviewerStates}
          annotations={annotations}
          hasReviewedCurrent={hasReviewedCurrent}
          isRunning={isRunning}
          staleNotice={staleNotice}
          onRunReview={(reviewers, overrideText) => {
            void runReview({
              resumeText: overrideText ?? resumeText,
              jobTitle,
              userMessage: latestUserQuestion || undefined,
              reviewers,
            });
          }}
          onUploadFile={handleUploadWithReview}
          onPasteSubmit={(rawText) => onPasteResume(rawText)}
          onEditResumeText={(nextText) => onReplaceResumeText(nextText)}
            onClose={() => {
              setCollabOpen(false);
              setMobileView("chat");
            }}
          />
        </>
      ) : null}
    </div>
  );
}
