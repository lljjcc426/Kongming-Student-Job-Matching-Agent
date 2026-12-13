import { isGuestId } from "../identity/identityClient";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatStatus } from "../../app/types";
import { callArkAgent } from "../../arkClient";
import type { Job } from "../../data";
import type { MatchResult } from "../../matchEngine";
import type { StructuredResume } from "../../modelParsers";
import { ServerSpeechAdapter } from "../../tts/serverSpeechAdapter";
import {
  buildAgentMemoryPrompt,
  clearAgentMemory,
  createEmptyAgentMemory,
  loadAgentMemory,
  saveAgentFeedback,
  saveAgentMemory,
  type AgentMemory,
  type AgentMemoryContext,
  type AgentMemoryStatus,
  type AgentFeedbackRating,
} from "./agentMemoryClient";
import { useAgentRuntimeActions } from "../runtime/useAgentRuntimeTimeline";

type SpeechRecognitionResultLike = {
  0?: {
    transcript?: string;
  };
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorEventLike = {
  error?: string;
};

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop?: () => void;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const getSpeechRecognition = () => {
  const browserWindow = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;
};

type UseCareerChatOptions = {
  userId: string;
  resumeText: string;
  resumeProfile: StructuredResume | null;
  selectedJob: Job;
  matchResult: MatchResult;
  hasAnalysis: boolean;
};

export function useCareerChat({
  userId,
  resumeText,
  resumeProfile,
  selectedJob,
  matchResult,
  hasAnalysis,
}: UseCareerChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [memory, setMemory] = useState<AgentMemory>(createEmptyAgentMemory);
  const [memoryStatus, setMemoryStatus] = useState<AgentMemoryStatus>("loading");
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const memoryRef = useRef(memory);
  const ttsRef = useRef(new ServerSpeechAdapter());
  const voiceOutputRef = useRef(voiceOutputEnabled);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const runtime = useAgentRuntimeActions();

  useEffect(() => {
    voiceOutputRef.current = voiceOutputEnabled;
    if (!voiceOutputEnabled) {
      ttsRef.current.stop();
      setSpeaking(false);
    }
  }, [voiceOutputEnabled]);

  useEffect(() => () => {
    ttsRef.current.stop();
    recognitionRef.current?.stop?.();
  }, []);

  useEffect(() => {
    memoryRef.current = memory;
  }, [memory]);

  useEffect(() => {
    let active = true;
    void loadAgentMemory(userId)
      .then((storedMemory) => {
        if (!active) return;
        memoryRef.current = storedMemory;
        setMemory(storedMemory);
        setMessages(storedMemory.messages);
        setMemoryStatus("ready");
      })
      .catch(() => {
        if (active) setMemoryStatus("error");
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (isGuestId(userId) || (!resumeProfile && !hasAnalysis)) return;
    const context: AgentMemoryContext = {
      ...(resumeProfile ? { resumeProfile } : {}),
      ...(hasAnalysis ? { targetJob: selectedJob, matchResult } : {}),
    };
    const timer = window.setTimeout(() => {
      void saveAgentMemory(userId, [], context)
        .then((storedMemory) => {
          memoryRef.current = storedMemory;
          setMemory(storedMemory);
          setMemoryStatus("ready");
        })
        .catch(() => setMemoryStatus("error"));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [hasAnalysis, matchResult, resumeProfile, selectedJob, userId]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const startVoiceInput = () => {
    if (status === "listening" && recognitionRef.current) {
      recognitionRef.current.stop?.();
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setStatus("error");
      setStatusMessage("当前浏览器不支持语音转写，请直接输入文字。");
      return;
    }

    ttsRef.current.stop();
    setSpeaking(false);
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    let transcript = "";
    let committed = false;
    recognition.lang = "zh-CN";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setStatus("listening");
      setStatusMessage("正在收听，结束后会写入输入框。");
    };
    recognition.onresult = (event) => {
      transcript = Array.from(event.results)
        .map((item) => item[0]?.transcript ?? "")
        .join("")
        .trim();
      if (transcript) setStatusMessage("已识别到语音，结束后会写入输入框。");
    };
    recognition.onerror = (event) => {
      if (transcript || event.error === "no-speech" || event.error === "aborted") return;
      setStatus("error");
      setStatusMessage("语音转写未完成，请检查浏览器麦克风权限。");
    };
    recognition.onend = () => {
      setStatus((current) => (current === "listening" ? "idle" : current));
      if (transcript && !committed) {
        committed = true;
        setInput((current) => [current, transcript].filter(Boolean).join(current.trim() ? "\n" : ""));
        setStatusMessage("已完成语音转写，可以继续编辑或发送。");
      } else if (!transcript) {
        setStatusMessage("未识别到有效语音，请重试或直接输入文字。");
      }
    };
    recognition.start();
  };

  const send = async () => {
    const message = input.trim();
    if (!message || status === "loading") return;

    const nextUserMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: message,
    };
    const history = [...messages, nextUserMessage];
    const memoryContext: AgentMemoryContext = {
      ...(resumeProfile ? { resumeProfile } : {}),
      ...(hasAnalysis ? { targetJob: selectedJob, matchResult } : {}),
    };
    setMessages(history);
    setInput("");
    ttsRef.current.stop();
    setSpeaking(false);
    setStatus("loading");
    setStatusMessage("正在生成回复");
    const runId = runtime.startRun({
      scope: "assistant",
      title: "K 助手问答",
      steps: [
        {
          id: "memory",
          action: "记忆检索",
          target: isGuestId(userId) ? "临时对话会话" : "用户长期记忆",
          status: "running",
          source: "client",
        },
        {
          id: "ark-chat",
          action: "模型推理",
          target: "career-chat",
          status: "pending",
          source: "client",
        },
      ],
    });

    const storedMemory = await saveAgentMemory(userId, [nextUserMessage], memoryContext).catch(() => {
      setMemoryStatus("error");
      return memoryRef.current;
    });
    const persistentMemory = buildAgentMemoryPrompt(storedMemory, message, memoryContext);
    runtime.upsertStep(runId, {
      id: "memory",
      status: "done",
      detail: persistentMemory.relevantMessages.length
        ? `命中 ${persistentMemory.relevantMessages.length} 条关联记忆`
        : "已同步当前会话与画像上下文",
    });
    runtime.upsertStep(runId, {
      id: "ark-chat",
      status: "running",
    });

    const response = await callArkAgent(
      {
        task: "career-chat",
        userMessage: message,
        chatMessages: history.map(({ role, content }) => ({ role, content })),
        resumeText,
        resumeProfile,
        selectedJob: hasAnalysis ? selectedJob : undefined,
        matchResult: hasAnalysis ? matchResult : undefined,
        persistentMemory,
      },
      { timeoutMs: 45000 },
    );

    if (response.toolTrace?.length) {
      runtime.appendBackendToolTrace(runId, response.toolTrace);
    }

    if (response.ok && response.content) {
      runtime.upsertStep(runId, {
        id: "ark-chat",
        status: "done",
        detail: response.model ? `模型 ${response.model} 已生成解答` : "已生成解答",
      });
      runtime.finishRun(runId, "done");
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: response.content,
      };
      setMessages((current) => [
        ...current,
        assistantMessage,
      ]);
      void saveAgentMemory(userId, [nextUserMessage, assistantMessage], memoryContext)
        .then((storedMemory) => {
          memoryRef.current = storedMemory;
          setMemory(storedMemory);
          setMemoryStatus("ready");
        })
        .catch(() => setMemoryStatus("error"));
      setStatus("ready");
      setStatusMessage("已回复");
      if (voiceOutputRef.current) {
        setSpeaking(true);
        setStatusMessage("正在语音播报");
        void ttsRef.current.speak(response.content).finally(() => {
          setSpeaking(false);
          setStatusMessage("已回复");
        });
      }
      return;
    }

    runtime.upsertStep(runId, {
      id: "ark-chat",
      status: "error",
      detail: response.error || "模型回复失败",
    });
    runtime.finishRun(runId, "error");
    setStatus("error");
    setStatusMessage(response.error || "AI 助手暂时无法回复，请稍后重试。");
  };

  const clearMemory = async () => {
    if (!window.confirm("确定清除当前账号的对话、简历画像、目标岗位、面试记录和成长计划吗？此操作不可撤销。")) return false;
    try {
      const clearedMemory = await clearAgentMemory(userId);
      memoryRef.current = clearedMemory;
      setMemory(clearedMemory);
      setMessages([]);
      runtime.clearRuns();
      ttsRef.current.stop();
      setSpeaking(false);
      setMemoryStatus("ready");
      setStatusMessage("长期记忆已清除");
      return true;
    } catch {
      setMemoryStatus("error");
      return false;
    }
  };

  const submitFeedback = async (
    messageId: string,
    rating: AgentFeedbackRating,
    correction = "",
  ) => {
    try {
      const targetMessage = messages.find((message) => message.id === messageId);
      if (targetMessage) {
        await saveAgentMemory(userId, [targetMessage]);
      }
      const storedMemory = await saveAgentFeedback(userId, messageId, rating, correction);
      memoryRef.current = storedMemory;
      setMemory(storedMemory);
      setMemoryStatus("ready");
    } catch (error) {
      setMemoryStatus("error");
      throw error;
    }
  };

  const toggleVoiceOutput = () => {
    if (speaking) {
      ttsRef.current.stop();
      setSpeaking(false);
      setStatusMessage("已停止播报");
      return;
    }
    setVoiceOutputEnabled((v) => !v);
  };

  return {
    messages,
    input,
    setInput,
    status,
    statusMessage,
    speaking,
    voiceOutputEnabled,
    toggleVoiceOutput,
    bodyRef,
    memoryStatus: isGuestId(userId) ? "temporary" as const : memoryStatus,
    memoryCount: memory.messages.length,
    memoryUpdatedAt: memory.updatedAt,
    feedback: memory.feedback,
    startVoiceInput,
    send,
    clearMemory,
    submitFeedback,
  };
}
