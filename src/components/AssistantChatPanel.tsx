import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowUp, ClipboardPaste, Database, FileCode2, Mic, PanelRight, ThumbsDown, ThumbsUp, Trash2, Upload, Volume2, VolumeX } from "lucide-react";
import ModelInsightMarkdown from "./model/ModelInsightMarkdown";
import KCharacter from "./companion/KCharacter";
import { deriveAssistantCompanionState } from "../features/companion/companionState";
import type {
  AgentFeedback,
  AgentFeedbackRating,
  AgentMemoryStatus,
} from "../features/assistant/agentMemoryClient";
import { StatusBadge } from "./lumina/GlassPrimitives";
import { StarterActionsBar } from "./lumina/PorcelainPrimitives";
import { WorkbenchHeaderActions } from "./layout/WorkbenchShell";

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
  const [feedbackDraftFor, setFeedbackDraftFor] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [feedbackSavingFor, setFeedbackSavingFor] = useState<string | null>(null);
  const [feedbackErrorFor, setFeedbackErrorFor] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);
  const [greetingTick, setGreetingTick] = useState(0);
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
          <button
            type="button"
            className={`ui-btn ${collabOpen ? "ui-btn--secondary" : "ui-btn--quiet"} ui-btn--sm assistant-collab-toggle`}
            onClick={onToggleCollab}
          >
            <PanelRight size={14} />
            <span>
              {collabOpen
                ? "收起简历协作"
                : hasResume
                  ? `简历批注${annotationCount ? ` (${annotationCount})` : ""}`
                  : "打开简历协作"}
            </span>
          </button>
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
          <button
            type="button"
            className={`ui-btn ${voiceOutputEnabled || speaking ? "ui-btn--secondary" : "ui-btn--quiet"} ui-icon-btn`}
            aria-label={speaking ? "停止语音播报" : voiceOutputEnabled ? "关闭自动语音播报" : "开启自动语音播报"}
            title={speaking ? "正在语音播报，点击停止" : voiceOutputEnabled ? "自动语音播报已开启" : "开启自动语音播报"}
            onClick={onToggleVoiceOutput}
          >
            {voiceOutputEnabled || speaking ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
        ) : null}
        {memoryStatus !== "temporary" ? (
          <button
            type="button"
            className="ui-btn ui-btn--quiet ui-icon-btn assistant-memory-clear"
            aria-label="清除长期记忆"
            title="清除当前账号的工作区与长期记忆"
            onClick={onClearMemory}
            disabled={memoryStatus === "loading" || status === "loading"}
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </WorkbenchHeaderActions>

      {messages.length > 0 ? (
        <div className="assistant-companion-strip" data-phase={companion.phase}>
          <div className="assistant-companion-strip-inner">
            <div className="k-companion-pill" data-phase={companion.phase}>
              <KCharacter phase={companion.phase} activeAudio={companion.activeAudio} size="sm" />
              <div className="k-companion-copy">
                <span className="k-companion-title">孔明助手</span>
                <span className="k-companion-status" role="status">{companion.label}</span>
              </div>
            </div>
            <span className="assistant-companion-meta">
              {voiceOutputEnabled ? "已开启语音自动播报" : `共 ${messages.length} 条会话记录`}
            </span>
          </div>
        </div>
      ) : null}

      <div className="assistant-chat-body" ref={bodyRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="ah-empty-companion-stage">
            <div className="k-companion-pill k-companion-pill--hero" data-phase={companion.phase}>
              <KCharacter
                phase={companion.phase}
                activeAudio={companion.activeAudio}
                greeting={greetingTick}
                size="md"
              />
              <div className="k-companion-copy">
                <span className="k-companion-title">孔明助手 · K 伴侣</span>
                <span className="k-companion-status" role="status">{companion.label}</span>
              </div>
            </div>
            <StarterActionsBar
              greeting="有什么求职问题需要直接探讨？"
              subtitle="直接提问、粘贴简历或上传文档，实证与表达双审阅官将并肩标注原文，也可随时切换 LaTeX 精排。"
              actions={QUICK_QUESTIONS}
              onSelect={onQuickQuestion}
            />
            {!collabOpen && (onUploadResume || onOpenPasteResume || onOpenLatex) ? (
              <div className="assistant-hero-collab-actions">
                {onUploadResume ? (
                  <label className="ui-btn ui-btn--secondary ui-btn--sm assistant-resume-upload-control" style={{ cursor: "pointer" }}>
                    <Upload size={13} />
                    <span>上传简历分析</span>
                    <input
                      type="file"
                      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.text,.pdf,application/pdf,image/*"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void onUploadResume(file);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                ) : null}
                {onOpenPasteResume ? (
                  <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={onOpenPasteResume}>
                    <ClipboardPaste size={13} />
                    <span>粘贴简历分析</span>
                  </button>
                ) : null}
                {onOpenLatex ? (
                  <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={onOpenLatex}>
                    <FileCode2 size={13} />
                    <span>LaTeX 编辑编译</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="transcript-inner">
            {messages.map((message) => {
              const existing = feedback.find((item) => item.messageId === message.id);
              const draftOpen = feedbackDraftFor === message.id;
              return (
                <article key={message.id} className={`assistant-message-row ${message.role}`}>
                  {message.role === "assistant" ? (
                    <div className="assistant-bot-prose">
                      <div className="assistant-bot-head">
                        <span>孔明助手</span>
                      </div>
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
                            告诉我哪里需要调整（可选）
                          </label>
                          <input
                            id={`feedback-${message.id}`}
                            value={feedbackDraft}
                            maxLength={1000}
                            placeholder="例如：我只考虑北京岗位，不接受销售方向。"
                            onChange={(e) => setFeedbackDraft(e.target.value)}
                          />
                          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                            <button
                              type="button"
                              className="ui-btn ui-btn--secondary ui-btn--sm"
                              onClick={() => {
                                setFeedbackDraftFor(null);
                                setFeedbackDraft("");
                              }}
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              className="ui-btn ui-btn--primary ui-btn--sm"
                              disabled={feedbackSavingFor === message.id}
                              onClick={() => void submitFeedback(message.id, "negative", feedbackDraft)}
                            >
                              {feedbackSavingFor === message.id ? "保存中" : "保存反馈"}
                            </button>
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
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, color: "var(--lg-ink-secondary)" }}>
                  <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
                  <span>正在结合长期记忆整理回复…</span>
                </div>
              </article>
            ) : null}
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
        <div className="composer-shell">
          <textarea
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            aria-label="AI 助手输入"
            placeholder="输入求职问题，Enter 发送 / Shift+Enter 换行"
          />
          <div className="composer-footer">
            <div className="composer-footer-left">
              {!collabOpen && onUploadResume ? (
                <label className="ui-btn ui-btn--quiet ui-btn--sm assistant-composer-tool" style={{ cursor: "pointer" }}>
                  <Upload size={13} />
                  <span>上传简历</span>
                  <input
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt,.md,.text,.pdf,application/pdf,image/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUploadResume(file);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              ) : null}
              {!collabOpen && onOpenPasteResume ? (
                <button type="button" className="ui-btn ui-btn--quiet ui-btn--sm assistant-composer-tool" onClick={onOpenPasteResume}>
                  <ClipboardPaste size={13} />
                  <span>粘贴简历</span>
                </button>
              ) : null}
              {!collabOpen && onOpenLatex ? (
                <button type="button" className="ui-btn ui-btn--quiet ui-btn--sm assistant-composer-tool" onClick={onOpenLatex}>
                  <FileCode2 size={13} />
                  <span>LaTeX</span>
                </button>
              ) : null}
              <span className="composer-status-hint">
                {status === "listening" ? "正在收听语音…" : status === "loading" ? "正在结合长期记忆生成…" : statusMessage || "支持语音输入"}
              </span>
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
      </footer>
    </section>
  );
}
