import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowUp, Bot, Database, Mic, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import ModelInsightMarkdown from "./model/ModelInsightMarkdown";
import type {
  AgentFeedback,
  AgentFeedbackRating,
  AgentMemoryStatus,
} from "../features/assistant/agentMemoryClient";
import { StatusBadge } from "./lumina/GlassPrimitives";
import { useSpotlight } from "./lumina/useMotion";

const logoUrl = "/brand/kongming-mark.svg";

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
};

const QUICK_QUESTIONS = ["帮我分析简历", "推荐适合我的岗位", "生成面试问题", "优化求职目标"];

const STATUS_LABEL: Record<AssistantChatStatus, string> = {
  idle: "就绪",
  listening: "正在收听语音…",
  loading: "正在思考与生成…",
  ready: "已连接长期记忆",
  error: "请稍后重试",
};

export default function AssistantChatPanel({
  messages,
  input,
  status,
  statusMessage,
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
}: AssistantChatPanelProps) {
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const spotlight = useSpotlight();
  const [feedbackDraftFor, setFeedbackDraftFor] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [feedbackSavingFor, setFeedbackSavingFor] = useState<string | null>(null);
  const [feedbackErrorFor, setFeedbackErrorFor] = useState<string | null>(null);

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
    <section className="lg-glass assistant-chat-panel" aria-label="AI 求职助手对话面板">
      <header className="assistant-chat-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="assistant-chat-avatar"><Bot size={18} /></span>
          <div>
            <strong>孔明 AI 助手</strong>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
              <span className={`rv-thought-pulse ${status === "loading" ? "is-running" : ""}`} aria-hidden="true">
                <i /><i /><i />
              </span>
              <small style={{ color: status === "error" ? "var(--accent-rose)" : "var(--ink-secondary)", fontSize: 12 }}>
                {STATUS_LABEL[status]}
              </small>
            </div>
          </div>
        </div>

        {memoryStatus !== "temporary" && <div className="assistant-memory-tools">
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
                    ? `长期记忆 ${memoryCount} 条`
                    : "长期记忆已启用"}
            </StatusBadge>
          </div>
          <button
            type="button"
            className="ui-btn ui-btn--quiet ui-btn--sm assistant-memory-clear"
            aria-label="清除长期记忆"
            title="清除当前账号的工作区与长期记忆"
            onClick={onClearMemory}
            disabled={memoryStatus === "loading" || status === "loading"}
          >
            <Trash2 size={14} />
          </button>
        </div>}
      </header>

      <div className="assistant-quick-row" aria-label="快捷问题">
        {QUICK_QUESTIONS.map((q) => (
          <button key={q} type="button" className="ui-tag ui-tag--clickable" onClick={() => onQuickQuestion(q)}>
            {q}
          </button>
        ))}
      </div>

      <div className="assistant-chat-body" ref={bodyRef} aria-live="polite">
        {messages.length ? (
          messages.map((message) => {
            const existing = feedback.find((item) => item.messageId === message.id);
            return (
              <article key={message.id} className={`assistant-chat-message ${message.role}`}>
                {message.role === "assistant" ? (
                  <span className="assistant-message-avatar ai"><img src={logoUrl} alt="" aria-hidden="true" /></span>
                ) : (
                  <span className="assistant-message-avatar user">你</span>
                )}

                {message.role === "assistant" ? (
                  <div
                    className="lg-glass lg-spotlight assistant-message-content ah-msg-bubble"
                    onPointerMove={spotlight.onPointerMove}
                    onPointerLeave={spotlight.onPointerLeave}
                  >
                    <ModelInsightMarkdown className="assistant-markdown-message" content={message.content} />
                    <div className="assistant-feedback-row" aria-label="评价这条回答">
                      <span>这条建议是否有帮助？</span>
                      <button
                        type="button"
                        className={existing?.rating === "positive" ? "active" : ""}
                        aria-label="这条回答有帮助"
                        aria-pressed={existing?.rating === "positive"}
                        disabled={feedbackSavingFor === message.id}
                        onClick={() => void submitFeedback(message.id, "positive")}
                      >
                        <ThumbsUp size={13} />
                      </button>
                      <button
                        type="button"
                        className={existing?.rating === "negative" ? "active negative" : "negative"}
                        aria-label="这条回答需要改进"
                        aria-pressed={existing?.rating === "negative"}
                        disabled={feedbackSavingFor === message.id}
                        onClick={() => {
                          setFeedbackDraftFor(message.id);
                          setFeedbackDraft(existing?.rating === "negative" ? existing.correction : "");
                          setFeedbackErrorFor(null);
                        }}
                      >
                        <ThumbsDown size={13} />
                      </button>
                      {existing ? <em>已记录</em> : null}
                    </div>

                    {feedbackDraftFor === message.id ? (
                      <div className="assistant-feedback-editor">
                        <label htmlFor={`feedback-${message.id}`}>告诉我哪里需要调整（可选）</label>
                        <textarea
                          id={`feedback-${message.id}`}
                          value={feedbackDraft}
                          maxLength={1000}
                          placeholder="例如：我只考虑北京岗位，不接受销售方向。"
                          onChange={(e) => setFeedbackDraft(e.target.value)}
                        />
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={() => { setFeedbackDraftFor(null); setFeedbackDraft(""); }}>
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
                    {feedbackErrorFor === message.id ? <small className="assistant-feedback-error">反馈保存失败，请重试。</small> : null}
                  </div>
                ) : (
                  <div className="ah-msg-bubble is-user">{message.content}</div>
                )}
              </article>
            );
          })
        ) : (
          <article className="assistant-chat-message assistant">
            <span className="assistant-message-avatar ai"><img src={logoUrl} alt="" aria-hidden="true" /></span>
            <div className="lg-glass assistant-message-content ah-msg-bubble">
              你好，我结合了你的简历解析事实、模拟面试历史与岗位知识库。可以直接让我分析差距、推荐岗位或生成追问训练。
            </div>
          </article>
        )}

        {status === "loading" ? (
          <article className="assistant-chat-message assistant pending">
            <span className="assistant-message-avatar ai"><img src={logoUrl} alt="" aria-hidden="true" /></span>
            <div className="lg-glass ah-msg-bubble" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
              <span>正在结合长期记忆整理回复…</span>
            </div>
          </article>
        ) : null}

        <div ref={bottomAnchorRef} className="assistant-chat-bottom-anchor" aria-hidden="true" />
      </div>

      {statusMessage ? <div className={`assistant-chat-status ${status === "error" ? "error" : ""}`}>{statusMessage}</div> : null}

      <footer className="lg-glass assistant-chat-composer">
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
        <button
          type="button"
          className={`assistant-round-button voice ${status === "listening" ? "listening" : ""}`}
          aria-label="语音输入"
          onClick={onVoiceInput}
          disabled={status === "listening" || status === "loading"}
        >
          <Mic size={17} />
        </button>
        <button
          type="button"
          className="assistant-round-button send"
          aria-label="发送"
          onClick={onSend}
          disabled={!input.trim() || status === "loading"}
        >
          <ArrowUp size={18} />
        </button>
      </footer>
    </section>
  );
}
