import { useEffect, useRef, useState, type RefObject } from "react";
import AssistantChatPanel, { type AssistantChatMessage, type AssistantChatStatus } from "../components/AssistantChatPanel";
import ResumeCollabPane, { type CollabPaneMode } from "../components/assistant/ResumeCollabPane";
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

  const pendingUploadReviewRef = useRef(false);
  const prevDocStatusRef = useRef(documentStatus);

  useEffect(() => {
    if (!jobTitle.trim() && defaultJobTitle.trim()) {
      setJobTitle(defaultJobTitle);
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

  return (
    <div
      className={`ai-assistant-page ${collabOpen ? "has-collab" : ""} ${collabOpen && collabMode === "latex" ? "is-latex-mode" : ""}`}
      data-mobile-view={mobileView}
    >
      <div className="assistant-mobile-tabs" role="tablist" aria-label="手机端视图切换">
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === "chat"}
          className={mobileView === "chat" ? "is-active" : ""}
          onClick={() => setMobileView("chat")}
        >
          对话助手
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === "review"}
          className={mobileView === "review" ? "is-active" : ""}
          onClick={() => {
            setCollabOpen(true);
            setCollabMode("review");
            setMobileView("review");
          }}
        >
          原文批注{annotations.length ? ` (${annotations.length})` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === "latex"}
          className={mobileView === "latex" ? "is-active" : ""}
          onClick={() => {
            setCollabOpen(true);
            setCollabMode("latex");
            setMobileView("latex");
          }}
        >
          LaTeX 编译
        </button>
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
      ) : null}
    </div>
  );
}
