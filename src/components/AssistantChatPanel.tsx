import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowUp, ClipboardPaste, Database, FileCode2, Mic, PanelRight, ThumbsDown, ThumbsUp, Trash2, Upload, Volume2, VolumeX } from "lucide-react";
import ModelInsightMarkdown from "./model/ModelInsightMarkdown";
import KCharacter from "./companion/KCharacter";
import KCompanionPopover from "./companion/KCompanionPopover";
import { deriveAssistantCompanionState, type CompanionPhase } from "../features/companion/companionState";
import { useKCompanionAppearance } from "../features/companion/kCompanionSkins";
import type {
  AgentFeedback,
  AgentFeedbackRating,
  AgentMemoryStatus,
} from "../features/assistant/agentMemoryClient";
import { GlassButton, GlassIconButton, StatusBadge } from "./lumina/GlassPrimitives";
import { StarterActionsBar } from "./lumina/PorcelainPrimitives";
import { WorkbenchHeaderActions } from "./layout/WorkbenchShell";
import AgentRuntimeTimeline from "./runtime/AgentRuntimeTimeline";

export type AssistantChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type AssistantChatStatus = "idle" | "listening" | "loading" | "ready" | "error";

type AssistantChatPanelProps = {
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
  onInputChange: (value: string) => void;
  onSend: () => void;
  onVoiceInput: () => void;
  onQuickQuestion: (value: string) => void;
  onClearMemory: () => void;
  onFeedback: (messageId: string, rating: AgentFeedbackRating, correction?: string) => Promise<void>;
  hasResume?: boolean;
  collabOpen?: boolean;
  annotationCount?: number;
  onToggleCollab?: () => void;
  onUploadResume?: (file?: File) => void | Promise<void>;
  onOpenPasteResume?: () => void;
  onOpenLatex?: () => void;
};

const QUICK_QUESTIONS = ["帮我分析简历", "推荐适合我的岗位", "生成面试问题", "优化求职目标"];

/**
 * AI Assistant workbench directly modeled on pythc/agent-hub's chat view:
 * StarterActionsBar empty state -> centered `.transcript-inner` -> bottom `.composer-shell` capsule.
 */
export default function AssistantChatPanel({
  messages,
  input,
  status,
  statusMessage,
  speaking = false,
  voiceOutputEnabled = false,
  onToggleVoiceOutput,
  bodyRef,
  memoryStatus,
  memoryCount,
  memoryUpdatedAt,
  feedback,
  onInputChange,
  onSend,
  onVoiceInput,
  onQuickQuestion,
  onClearMemory,
  onFeedback,
  hasResume = false,
  collabOpen = false,
  annotationCount = 0,
  onToggleCollab,
  onUploadResume,
  onOpenPasteResume,
  onOpenLatex,
}: AssistantChatPanelProps) {
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [feedbackDraftFor, setFeedbackDraftFor] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [feedbackSavingFor, setFeedbackSavingFor] = useState<string | null>(null);
  const [feedbackErrorFor, setFeedbackErrorFor] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);
  const [greetingTick, setGreetingTick] = useState(0);
  const [composerFocused, setComposerFocused] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [previewPhase, setPreviewPhase] = useState<CompanionPhase | null>(null);
  const { skin, activeGesture, gestureSeq } = useKCompanionAppearance();
  const prevBusyRef = useRef(false);

  const busyNow = status === "loading" || speaking;
  useEffect(() => {
    const wasBusy = prevBusyRef.current;
    prevBusyRef.current = busyNow;
    if (wasBusy && !busyNow && status === "ready") {
      setJustCompleted(true);
      const t = window.setTimeout(() => setJustCompleted(false), 2200);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [busyNow, status]);

  useEffect(() => {
    if (messages.length === 0) setGreetingTick((n) => n + 1);
  }, [messages.length === 0]);

  const companion = deriveAssistantCompanionState({
    chatStatus: status,
    speaking,
    justCompleted,
    statusMessage,
  });

  const submitFeedback = async (messageId: string, rating: AgentFeedbackRating, correction = "") => {
    setFeedbackSavingFor(messageId);
    setFeedbackErrorFor(null);
    try {
      await onFeedback(messageId, rating, correction);
      setFeedbackDraftFor(null);
      setFeedbackDraft("");
    } catch {
      setFeedbackErrorFor(messageId);
    } finally {
      setFeedbackSavingFor(null);
    }
  };

  const scrollToLatest = (behavior: ScrollBehavior = "auto") => {
    const body = bodyRef.current;
    if (!body) return;
    body.scrollTop = body.scrollHeight;
    bottomAnchorRef.current?.scrollIntoView({ block: "end", behavior });
  };

  useLayoutEffect(() => {
    scrollToLatest("auto");
  }, [messages.length, status]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => scrollToLatest("auto"));
    const t = window.setTimeout(() => scrollToLatest("auto"), 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [bodyRef, messages, status, statusMessage]);

  return (
    <section className="assistant-chat-panel" aria-label="AI 求职助手对话面板">
      <WorkbenchHeaderActions>
        {onToggleCollab ? (
          <GlassButton
            size="sm"
            tone={collabOpen ? "secondary" : "quiet"}
            icon={<PanelRight size={14} />}
            className="assistant-collab-toggle"
            onClick={onToggleCollab}
          >
            {collabOpen
              ? "收起简历协作"
              : hasResume
                ? `简历批注${annotationCount ? ` (${annotationCount})` : ""}`
                : "打开简历协作"}
          </GlassButton>
        ) : null}
        {memoryStatus !== "temporary" ? (
          <div
            className={`assistant-memory-state ${memoryStatus}`}
            title={memoryUpdatedAt ? `最近更新：${new Date(memoryUpdatedAt).toLocaleString("zh-CN")}` : "长期记忆就绪"}
          >
            <StatusBadge dot tone={memoryStatus === "error" ? "danger" : memoryStatus === "ready" ? "success" : "neutral"}>
              <Database size={12} style={{ marginRight: 3, verticalAlign: "-1px" }} />
              {memoryStatus === "loading"
                ? "正在读取记忆"
                : memoryStatus === "error"
                  ? "记忆暂不可用"
                  : memoryCount > 0
                    ? <><span className="assistant-memory-prefix">长期</span>记忆 {memoryCount} 条</>
                    : <><span className="assistant-memory-prefix">长期</span>记忆已启用</>}
            </StatusBadge>
          </div>
        ) : null}
        {onToggleVoiceOutput ? (
          <GlassIconButton
            tone={voiceOutputEnabled || speaking ? "secondary" : "quiet"}
            label={speaking ? "停止语音播报" : voiceOutputEnabled ? "关闭自动语音播报" : "开启自动语音播报"}
            onClick={onToggleVoiceOutput}
          >
            {voiceOutputEnabled || speaking ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </GlassIconButton>
        ) : null}
        {memoryStatus !== "temporary" ? (
          <GlassIconButton
            tone="quiet"
            label="清除长期记忆"
            className="assistant-memory-clear"
            onClick={onClearMemory}
            disabled={memoryStatus === "loading" || status === "loading"}
          >
            <Trash2 size={14} />
          </GlassIconButton>
        ) : null}
      </WorkbenchHeaderActions>

      {messages.length > 0 ? (
        <div className="assistant-companion-strip" data-phase={companion.phase}>
          <div className="assistant-companion-strip-inner">
            <div className="k-customizer-anchor">
              <button
                type="button"
                className="k-companion-pill k-companion-pill-trigger"
                data-phase={previewPhase ?? companion.phase}
                data-k-popover-trigger
                aria-label="定制 K 小人样式与动效"
                title="点击切换 K 小人皮肤与动效"
                onClick={() => setCustomizerOpen((v) => !v)}
              >
                <KCharacter
                  phase={previewPhase ?? companion.phase}
                  skin={skin}
                  gesture={activeGesture ?? undefined}
                  gestureTrigger={gestureSeq}
                  activeAudio={companion.activeAudio || previewPhase === "listening" || previewPhase === "speaking"}
                  size="sm"
                  interactive={false}
                />
                <div className="k-companion-copy">
                  <span className="k-companion-title">孔明助手</span>
                  {companion.phase !== "idle" && companion.phase !== "completed" ? (
                    <span className="k-companion-status" role="status">{companion.label}</span>
                  ) : null}
                </div>
              </button>
              <KCompanionPopover
                open={customizerOpen}
                onClose={() => {
                  setCustomizerOpen(false);
                  setPreviewPhase(null);
                }}
                phase={companion.phase}
                previewPhase={previewPhase}
                onPreviewPhaseChange={setPreviewPhase}
                anchorClassName="k-customizer-popover--strip"
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="assistant-chat-body" ref={bodyRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="ah-empty-companion-stage">
            <div className="k-companion-hero-solo k-customizer-anchor" data-phase={previewPhase ?? companion.phase}>
              <button
                type="button"
                className="k-hero-trigger"
                data-k-popover-trigger
                aria-label="定制 K 小人样式与动效"
                title="点击体验 K 小人多种样式与物理动效"
                onClick={() => setCustomizerOpen((v) => !v)}
              >
                <KCharacter
                  phase={previewPhase ?? companion.phase}
                  skin={skin}
                  gesture={activeGesture ?? undefined}
                  gestureTrigger={gestureSeq}
                  activeAudio={companion.activeAudio || previewPhase === "listening" || previewPhase === "speaking"}
                  greeting={greetingTick}
                  size="lg"
                  trackPointer
                  interactive={false}
                />
              </button>
              <KCompanionPopover
                open={customizerOpen}
                onClose={() => {
                  setCustomizerOpen(false);
                  setPreviewPhase(null);
                }}
                phase={companion.phase}
                previewPhase={previewPhase}
                onPreviewPhaseChange={setPreviewPhase}
              />
              {companion.phase !== "idle" && companion.phase !== "completed" ? (
                <span className="k-companion-status" role="status">{companion.label}</span>
              ) : null}
            </div>
            <StarterActionsBar
              greeting="有什么求职问题？"
              items={
                collabOpen
                  ? QUICK_QUESTIONS.map((q) => ({ label: q, onSelect: () => onQuickQuestion(q) }))
                  : [
                      ...(onUploadResume
                        ? [{ label: "上传简历", icon: <Upload size={14} />, onSelect: () => uploadInputRef.current?.click() }]
                        : []),
                      ...(onOpenPasteResume
                        ? [{ label: "粘贴简历", icon: <ClipboardPaste size={14} />, onSelect: onOpenPasteResume }]
                        : []),
                      { label: "推荐适合我的岗位", onSelect: () => onQuickQuestion("推荐适合我的岗位") },
                      ...(onOpenLatex
                        ? [{ label: "LaTeX 编译", icon: <FileCode2 size={14} />, onSelect: onOpenLatex }]
                        : []),
                    ]
              }
            />
            <AgentRuntimeTimeline
              scopes={["assistant", "review", "resume"]}
              maxRuns={1}
              className="mt-2 w-full max-w-[680px]"
            />
          </div>
        ) : (
          <div className="transcript-inner">
            {(() => {
              let lastAssistantIdx = -1;
              for (let i = messages.length - 1; i >= 0; i -= 1) {
                if (messages[i].role === "assistant") {
                  lastAssistantIdx = i;
                  break;
                }
              }
              return (
                <>
                  {messages.map((message, index) => {
                    const existing = feedback.find((item) => item.messageId === message.id);
                    const draftOpen = feedbackDraftFor === message.id;
                    const attachTimelineBefore = message.role === "assistant" && index === lastAssistantIdx && status !== "loading";
                    return (
                      <article key={message.id} className={`assistant-message-row ${message.role}`}>
                        {attachTimelineBefore ? (
                          <AgentRuntimeTimeline
                            scopes={["assistant", "review", "resume"]}
                            maxRuns={2}
                            className="w-full"
                          />
                        ) : null}
                        {message.role === "assistant" ? (
                          <div className="assistant-bot-prose">
                            <ModelInsightMarkdown className="assistant-markdown-message" content={message.content} />
                            <div className="assistant-feedback-row" aria-label="评价这条回答">
                              <button
                                type="button"
                                className={existing?.rating === "positive" ? "active" : ""}
                                aria-label="这条回答有帮助"
                                aria-pressed={existing?.rating === "positive"}
                                disabled={feedbackSavingFor === message.id}
                                onClick={() => void submitFeedback(message.id, "positive")}
                              >
                                <ThumbsUp size={13} />
                                <span>有帮助</span>
                              </button>
                              <button
                                type="button"
                                className={existing?.rating === "negative" ? "active negative" : "negative"}
                                aria-label="这条回答需要改进"
                                aria-pressed={existing?.rating === "negative"}
                                disabled={feedbackSavingFor === message.id}
                                onClick={() => {
                                  setFeedbackDraftFor(draftOpen ? null : message.id);
                                  setFeedbackDraft(existing?.rating === "negative" ? existing.correction : "");
                                  setFeedbackErrorFor(null);
                                }}
                              >
                                <ThumbsDown size={13} />
                                <span>需要调整</span>
                              </button>
                              {existing ? <small style={{ fontSize: 11.5, color: "var(--lg-ink-muted)" }}>已记住偏好</small> : null}
                            </div>

                            {draftOpen ? (
                              <div className="assistant-feedback-form">
                                <label htmlFor={`feedback-${message.id}`} style={{ fontSize: 12, fontWeight: 600 }}>
                                  调整说明（可选）
                                </label>
                                <input
                                  id={`feedback-${message.id}`}
                                  value={feedbackDraft}
                                  maxLength={1000}
                                  placeholder="城市、岗位方向等偏好"
                                  onChange={(e) => setFeedbackDraft(e.target.value)}
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <GlassButton
                                    tone="secondary"
                                    size="sm"
                                    onClick={() => {
                                      setFeedbackDraftFor(null);
                                      setFeedbackDraft("");
                                    }}
                                  >
                                    取消
                                  </GlassButton>
                                  <GlassButton
                                    tone="primary"
                                    size="sm"
                                    busy={feedbackSavingFor === message.id}
                                    disabled={feedbackSavingFor === message.id}
                                    onClick={() => void submitFeedback(message.id, "negative", feedbackDraft)}
                                  >
                                    {feedbackSavingFor === message.id ? "保存中" : "保存反馈"}
                                  </GlassButton>
                                </div>
                              </div>
                            ) : null}
                            {feedbackErrorFor === message.id ? (
                              <small style={{ color: "var(--lg-rose)", fontSize: 12 }}>反馈保存失败，请重试。</small>
                            ) : null}
                          </div>
                        ) : (
                          <div className="assistant-user-bubble">{message.content}</div>
                        )}
                      </article>
                    );
                  })}

                  {status === "loading" ? (
                    <article className="assistant-message-row assistant pending">
                      <AgentRuntimeTimeline
                        scopes={["assistant", "review", "resume"]}
                        maxRuns={2}
                        className="w-full"
                      />
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--lg-ink-secondary)" }}>
                        <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
                        <span>正在结合长期记忆整理回复…</span>
                      </div>
                    </article>
                  ) : lastAssistantIdx === -1 ? (
                    <AgentRuntimeTimeline
                      scopes={["assistant", "review", "resume"]}
                      maxRuns={2}
                      className="w-full"
                    />
                  ) : null}
                </>
              );
            })()}
          </div>
        )}

        <div ref={bottomAnchorRef} aria-hidden="true" />
      </div>

      {status === "error" && statusMessage ? (
        <div
          style={{
            padding: "4px 20px",
            fontSize: 12,
            textAlign: "center",
            color: "var(--lg-rose)",
          }}
        >
          {statusMessage}
        </div>
      ) : null}

      <footer className="composer-dock">
        <div
          className={`composer-irid-wrap ${composerFocused || status === "loading" || status === "listening" || speaking ? "is-active" : ""}`}
        >
          <div className="composer-shell">
            <textarea
              value={input}
              onFocus={() => setComposerFocused(true)}
              onBlur={() => setComposerFocused(false)}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSend();
                }
              }}
              aria-label="AI 助手输入"
              placeholder="输入求职问题"
            />
            <div className="composer-footer">
              <div className="composer-footer-left">
                {onUploadResume ? (
                  <>
                    <input
                      ref={uploadInputRef}
                      type="file"
                      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.text,.pdf,application/pdf,image/*"
                      hidden
                      aria-label="选择简历文件"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void onUploadResume(file);
                        e.currentTarget.value = "";
                      }}
                    />
                    <GlassIconButton
                      tone="quiet"
                      label="上传简历文件"
                      className="assistant-attach-btn"
                      onClick={() => uploadInputRef.current?.click()}
                    >
                      <Upload size={15} />
                    </GlassIconButton>
                  </>
                ) : null}
                {status === "listening" || status === "loading" ? (
                  <span className="composer-status-hint">
                    {status === "listening" ? "正在收听语音…" : "正在生成回复…"}
                  </span>
                ) : null}
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className={`assistant-round-button voice ${status === "listening" ? "listening" : ""}`}
                  aria-label="语音输入"
                  onClick={onVoiceInput}
                  disabled={status === "listening" || status === "loading"}
                >
                  <Mic size={16} />
                </button>
                <button
                  type="button"
                  className="assistant-round-button primary send"
                  aria-label="发送"
                  onClick={onSend}
                  disabled={!input.trim() || status === "loading"}
                >
                  <ArrowUp size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </section>
  );
}
