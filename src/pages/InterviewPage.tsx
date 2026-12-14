import { isGuestId } from "../features/identity/identityClient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Brain,
  Code2,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  UsersRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Job, StudentProfile } from "../data";
import { getCompetencyModel } from "../features/interview/competencyModels";
import { createEmptyInterviewGrounding, prepareInterviewGrounding } from "../features/interview/interviewContext";
import { evaluateInterviewSession } from "../features/interview/sessionPlanner";
import { saveInterviewMemory } from "../features/assistant/agentMemoryClient";
import { getInterviewModelProvider } from "../modelProviders/interviewProvider";
import { BrowserSpeechRecognitionAdapter } from "../speechToText/browserSpeechRecognitionAdapter";
import { ServerSpeechAdapter } from "../tts/serverSpeechAdapter";
import type {
  AvatarSpeechState,
  InterviewCompletionReason,
  InterviewFeedbackReport,
  InterviewFollowUpDecision,
  InterviewGroundingContext,
  InterviewInputMode,
  InterviewMessage,
  InterviewReportKind,
  InterviewStatus,
  InterviewTurn,
  InterviewType,
} from "../types/interview";
import InterviewHistory from "../components/interview/InterviewHistory";
import InterviewDots from "../components/interview/InterviewDots";
import InterviewAssessmentReport from "../components/interview/InterviewAssessmentReport";
import InterviewExitDialog from "../components/interview/InterviewExitDialog";
import KCharacter from "../components/companion/KCharacter";
import { deriveInterviewCompanionState } from "../features/companion/companionState";
import { WorkbenchHeaderActions } from "../components/layout/WorkbenchShell";
import { GlassButton, SegmentedControl } from "../components/lumina/GlassPrimitives";
import AgentRuntimeTimeline from "../components/runtime/AgentRuntimeTimeline";
import { useAgentRuntimeActions } from "../features/runtime/useAgentRuntimeTimeline";

type InterviewPageProps = {
  userId: string;
  job: Job;
  profile: StudentProfile;
  resumeText: string;
  hasAnalysis: boolean;
  onComplete: (feedback: InterviewFeedbackReport, turns: InterviewTurn[], interviewType: InterviewType) => Promise<void>;
  onOpenGrowthPlan: () => void;
};

const interviewTypes = [
  { value: "综合面" as const, label: "综合面", icon: <Brain size={14} /> },
  { value: "技术面" as const, label: "技术面", icon: <Code2 size={14} /> },
  { value: "HR面" as const, label: "HR面", icon: <UsersRound size={14} /> },
];

const createMessage = (role: InterviewMessage["role"], content: string, inputMode?: InterviewInputMode): InterviewMessage => ({
  id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  role,
  content,
  timestamp: Date.now(),
  inputMode,
});

const statusLabel: Record<InterviewStatus, string> = {
  idle: "准备就绪",
  opening: "正在开场播报",
  asking: "正在语音提问",
  listening: "等待回答",
  thinking: "正在思考追问",
  feedback: "生成评估报告",
  finished: "面试已结束",
  error: "网络降级重试",
};

const avatarStateOf = (status: InterviewStatus): AvatarSpeechState => {
  if (status === "opening" || status === "asking" || status === "feedback") return "speaking";
  if (status === "listening") return "listening";
  if (status === "thinking") return "thinking";
  if (status === "error") return "error";
  return "idle";
};

const formatSeconds = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const firstOpeningOf = (type: InterviewType) => {
  if (type === "技术面") return "你好，我是 AI 技术面试官。我会结合目标岗位重点追问项目细节、技术原理与解决问题的过程。";
  if (type === "HR面") return "你好，我是 AI HR 面试官。接下来我会围绕求职动机、团队协作与抗压复盘与你交流。";
  return "你好，我是 AI 面试官。接下来我会围绕你的目标岗位展开综合模拟面试，请结合真实经历作答。";
};

export default function InterviewPage({
  userId,
  job,
  profile,
  resumeText,
  hasAnalysis,
  onComplete,
  onOpenGrowthPlan,
}: InterviewPageProps) {
  const [status, setStatus] = useState<InterviewStatus>("idle");
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [answer, setAnswer] = useState("");
  const [currentQuestion, setCurrentQuestion] = useState("等待开始面试");
  const [speechStatus, setSpeechStatus] = useState<"idle" | "recording" | "recognizing" | "unsupported" | "error">("idle");
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [feedback, setFeedback] = useState<InterviewFeedbackReport | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [inputMode, setInputMode] = useState<InterviewInputMode>("text");
  const [interviewType, setInterviewType] = useState<InterviewType>("综合面");
  const [growthPlanStatus, setGrowthPlanStatus] = useState<"idle" | "saving" | "ready" | "error">("idle");
  const [activeDecision, setActiveDecision] = useState<InterviewFollowUpDecision | null>(null);
  const [grounding, setGrounding] = useState<InterviewGroundingContext>(createEmptyInterviewGrounding);
  const [interviewMemoryStatus, setInterviewMemoryStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [finishDialogOpen, setFinishDialogOpen] = useState(false);
  const [reportPinned, setReportPinned] = useState(false);
  const [justFinished, setJustFinished] = useState(false);
  const [greetingTick, setGreetingTick] = useState(1);
  const [composerFocused, setComposerFocused] = useState(false);
  const prevStatusRef = useRef<InterviewStatus>(status);

  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if (status === "finished" && prev !== "finished" && prev !== "idle") {
      setJustFinished(true);
      const t = window.setTimeout(() => setJustFinished(false), 2200);
      return () => window.clearTimeout(t);
    }
    if (status === "idle" && messages.length === 0 && prev !== "idle") {
      setGreetingTick((n) => n + 1);
    }
    return undefined;
  }, [status, messages.length]);

  const chatRef = useRef<HTMLDivElement | null>(null);
  const sttRef = useRef<BrowserSpeechRecognitionAdapter | null>(null);
  const ttsRef = useRef(new ServerSpeechAdapter());
  const voiceOutputRef = useRef(voiceOutputEnabled);
  const isFinalizingRef = useRef(false);
  const runtime = useAgentRuntimeActions();

  useEffect(() => {
    voiceOutputRef.current = voiceOutputEnabled;
    if (!voiceOutputEnabled) ttsRef.current.stop();
  }, [voiceOutputEnabled]);

  const modelProvider = useMemo(() => getInterviewModelProvider(), []);
  const competencyModel = useMemo(() => getCompetencyModel(job), [job]);
  const resumeSummary = profile.resumeText || resumeText || profile.experiences.map((item) => item.evidence).join("；");
  const currentRound = turns.length + (status === "idle" || status === "finished" ? 0 : 1);
  const avatarState = avatarStateOf(status);
  const companion = deriveInterviewCompanionState({ status, speechStatus, justFinished });

  const sessionEvaluation = useMemo(() => evaluateInterviewSession({
    job,
    interviewType,
    turns,
    elapsedSeconds,
    resumeSummary,
  }), [elapsedSeconds, interviewType, job, resumeSummary, turns]);

  const scrollChatToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    window.requestAnimationFrame(() => {
      chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior });
    });
  }, []);

  const speakAsAvatar = useCallback(async (text: string, nextStatus: InterviewStatus = "listening", speakingStatus: InterviewStatus = "asking") => {
    if (!voiceOutputRef.current) {
      setStatus(nextStatus);
      return;
    }
    setStatus(speakingStatus);
    try {
      await ttsRef.current.speak(text);
    } finally {
      setStatus(nextStatus);
    }
  }, []);

  useEffect(() => {
    if (feedback) {
      window.requestAnimationFrame(() => {
        const report = chatRef.current?.querySelector(".interview-assessment-report");
        if (report instanceof HTMLElement) report.scrollIntoView({ block: "start", behavior: "auto" });
      });
      return;
    }
    scrollChatToBottom(messages.length <= 2 ? "auto" : "smooth");
  }, [messages, status, feedback, scrollChatToBottom]);

  useEffect(() => {
    if (status === "idle" || status === "finished") return undefined;
    const timer = window.setInterval(() => setElapsedSeconds((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => () => {
    ttsRef.current.stop();
    void sttRef.current?.stop();
  }, []);

  const askQuestion = useCallback(async (
    nextMessages: InterviewMessage[],
    nextTurns: InterviewTurn[],
    nextGrounding: InterviewGroundingContext = grounding,
    existingRunId?: string,
  ) => {
    const roundNumber = nextTurns.length + 1;
    const runId = existingRunId ?? runtime.startRun({
      scope: "interview",
      title: `第 ${roundNumber} 轮追问决策`,
      steps: [
        {
          id: "eval-turn",
          action: "问题生成与策略决策",
          target: `round-${roundNumber}`,
          status: "running",
          source: "client",
        },
      ],
    });
    if (existingRunId) {
      runtime.upsertStep(runId, {
        id: "eval-turn",
        action: "首轮提问生成",
        target: "round-1",
        status: "running",
        source: "client",
      });
    }
    setStatus("thinking");
    try {
      const reply = await modelProvider.generateInterviewReply({
        messages: nextMessages,
        turns: nextTurns,
        jobTarget: job,
        interviewType,
        resumeSummary,
        currentRound: roundNumber,
        grounding: nextGrounding,
      });
      const interviewerMessage = createMessage("interviewer", reply.question);
      if (nextTurns.length && reply.decision.previousAssessment) {
        setTurns(nextTurns.map((turn, idx) => idx === nextTurns.length - 1 ? {
          ...turn,
          followUp: reply.question,
          followUpIntent: reply.decision.strategy,
          assessment: reply.decision.previousAssessment ?? turn.assessment,
        } : turn));
      }
      runtime.upsertStep(runId, {
        id: "eval-turn",
        status: "done",
        detail: `${reply.decision.targetCompetencyName} · 策略 ${reply.decision.strategy}`,
      });
      runtime.finishRun(runId, "done");
      setActiveDecision(reply.decision);
      setMessages((prev) => [...prev, interviewerMessage]);
      setCurrentQuestion(reply.question);
      await speakAsAvatar(reply.question, "listening");
    } catch (error) {
      runtime.upsertStep(runId, {
        id: "eval-turn",
        status: "error",
        detail: error instanceof Error ? error.message : "提问生成失败",
      });
      runtime.finishRun(runId, "error");
      throw error;
    }
  }, [grounding, interviewType, job, modelProvider, resumeSummary, runtime, speakAsAvatar]);

  async function finishInterview(
    finalMessages: InterviewMessage[],
    finalTurns: InterviewTurn[],
    completionReason: InterviewCompletionReason,
    reportKind: InterviewReportKind,
  ) {
    if (isFinalizingRef.current) return;
    isFinalizingRef.current = true;
    setFinishDialogOpen(false);
    setStatus("feedback");
    setMessages(finalMessages);
    setTurns(finalTurns);
    ttsRef.current.stop();
    const runId = runtime.startRun({
      scope: "interview",
      title: `生成${reportKind === "formal" ? "正式" : "阶段性"}评估报告`,
      steps: [
        {
          id: "report",
          action: "多维度评估合成",
          target: `${finalTurns.length} 轮对话`,
          status: "running",
          source: "client",
        },
        ...(!isGuestId(userId)
          ? [{
              id: "memory",
              action: "写入面试记忆",
              target: job.title,
              status: "pending" as const,
              source: "client" as const,
            }]
          : []),
        {
          id: "growth",
          action: "同步成长行动计划",
          target: interviewType,
          status: "pending",
          source: "client",
        },
      ],
    });
    try {
      const report = await modelProvider.generateFeedback({
        messages: finalMessages,
        turns: finalTurns,
        jobTarget: job,
        interviewType,
        resumeSummary,
        currentRound: finalTurns.length,
        grounding,
        reportKind,
        completionReason,
        elapsedSeconds,
      });
      runtime.upsertStep(runId, {
        id: "report",
        status: "done",
        detail: `综合评分 ${report.overallScore} 分`,
      });
      setFeedback(report);
      if (!isGuestId(userId)) {
        runtime.upsertStep(runId, { id: "memory", status: "running" });
        setInterviewMemoryStatus("saving");
        void saveInterviewMemory(userId, {
          interviewId: `interview-${Date.now()}`,
          jobId: job.id,
          jobTitle: job.title,
          interviewType,
          report,
          turns: finalTurns.map(({ question, answer: ans }) => ({ question, answer: ans })),
        })
          .then(() => {
            setInterviewMemoryStatus("saved");
            runtime.upsertStep(runId, { id: "memory", status: "done", detail: "已归档本次表现" });
          })
          .catch(() => {
            setInterviewMemoryStatus("error");
            runtime.upsertStep(runId, { id: "memory", status: "error", detail: "面试归档失败" });
          });
      }

      runtime.upsertStep(runId, { id: "growth", status: "running" });
      setGrowthPlanStatus("saving");
      try {
        await onComplete(report, finalTurns, interviewType);
        setGrowthPlanStatus("ready");
        runtime.upsertStep(runId, { id: "growth", status: "done", detail: "成长行动项已更新" });
      } catch {
        setGrowthPlanStatus("error");
        runtime.upsertStep(runId, { id: "growth", status: "error", detail: "成长计划同步失败" });
      }

      runtime.finishRun(runId, "done");
      const summary = report.reportKind === "formal"
        ? `本次模拟面试已完成，综合评分 ${report.overallScore} 分。建议重点提升：${report.improvements[0] || "继续强化 STAR 量化表达"}。`
        : `已生成阶段性诊断报告（${report.overallScore} 分）。建议补充：${report.sessionEvaluation.missingRequirements[0] || "更多真实项目案例"}。`;
      setMessages((prev) => [...prev, createMessage("interviewer", summary)]);
      await speakAsAvatar(summary, "finished");
    } catch {
      runtime.upsertStep(runId, { id: "report", status: "error", detail: "评估报告生成异常" });
      runtime.finishRun(runId, "error");
      setStatus("error");
    } finally {
      isFinalizingRef.current = false;
    }
  }

  const handleStart = async () => {
    setFeedback(null);
    setTurns([]);
    setElapsedSeconds(0);
    setAnswer("");
    setGrowthPlanStatus("idle");
    setActiveDecision(null);
    setInterviewMemoryStatus("idle");
    setFinishDialogOpen(false);
    setReportPinned(false);
    isFinalizingRef.current = false;
    ttsRef.current.stop();

    const startRunId = runtime.startRun({
      scope: "interview",
      title: `面试准备与开场 · ${job.title}`,
      steps: [
        {
          id: "grounding",
          action: "岗位与记忆上下文准备",
          target: job.title,
          status: "running",
          source: "client",
          parallelGroup: "prep",
        },
        {
          id: "opening",
          action: "开场语音播报",
          target: interviewType,
          status: "running",
          source: "client",
          parallelGroup: "prep",
        },
      ],
    });

    const opening = firstOpeningOf(interviewType);
    const openingMessage = createMessage("interviewer", opening);
    setMessages([openingMessage]);
    setCurrentQuestion("开场介绍");
    const groundingPromise = prepareInterviewGrounding({ userId, job, resumeSummary });
    await speakAsAvatar(opening, "thinking", "opening");
    runtime.upsertStep(startRunId, { id: "opening", status: "done", detail: "开场已播报" });
    const nextGrounding = await groundingPromise.catch(() => ({
      ...createEmptyInterviewGrounding(),
      knowledgeStatus: "error" as const,
      memoryStatus: "error" as const,
    }));
    runtime.upsertStep(startRunId, {
      id: "grounding",
      status: nextGrounding.knowledgeStatus === "error" ? "error" : "done",
      detail: nextGrounding.knowledgeStatus === "error"
        ? "上下文降级使用基础题库"
        : `关联知识源 ${nextGrounding.knowledgeSources.length} 条 · 历史参考 ${nextGrounding.memoryReferences.length} 条`,
    });
    setGrounding(nextGrounding);
    await askQuestion([openingMessage], [], nextGrounding, startRunId);
  };

  const handleSendAnswer = async (mode: InterviewInputMode = inputMode) => {
    const text = answer.trim();
    if (!text || status === "thinking" || status === "feedback") return;
    if (speechStatus === "recording") {
      await sttRef.current?.stop();
      setSpeechStatus("idle");
    }
    const studentMessage = createMessage("student", text, mode);
    const nextMessages = [...messages, studentMessage];
    const nextTurns: InterviewTurn[] = [
      ...turns,
      {
        question: currentQuestion,
        answer: text,
        competencyId: activeDecision?.targetCompetencyId,
        competencyName: activeDecision?.targetCompetencyName,
        questionIntent: activeDecision?.strategy,
        integrityRiskId: activeDecision?.integrityRisk?.id,
        timestamp: Date.now(),
        inputMode: mode,
      },
    ];
    setMessages(nextMessages);
    setTurns(nextTurns);
    setAnswer("");
    setInputMode("text");

    const nextEval = evaluateInterviewSession({ job, interviewType, turns: nextTurns, elapsedSeconds, resumeSummary });
    if (nextEval.shouldAutoFinish) {
      await finishInterview(
        nextMessages,
        nextTurns,
        nextEval.readiness === "limit_reached" ? "round_limit" : "target_reached",
        nextEval.canGenerateFormal ? "formal" : "stage",
      );
      return;
    }
    await askQuestion(nextMessages, nextTurns);
  };

  const handleSkip = async () => {
    const nextMessages = [...messages, createMessage("system", "学生选择跳过当前问题。")];
    const nextTurns: InterviewTurn[] = [
      ...turns,
      {
        question: currentQuestion,
        answer: "未作答，选择跳过当前问题。",
        competencyId: activeDecision?.targetCompetencyId,
        competencyName: activeDecision?.targetCompetencyName,
        questionIntent: activeDecision?.strategy,
        integrityRiskId: activeDecision?.integrityRisk?.id,
        timestamp: Date.now(),
        inputMode: "text",
      },
    ];
    setMessages(nextMessages);
    setTurns(nextTurns);
    const nextEval = evaluateInterviewSession({ job, interviewType, turns: nextTurns, elapsedSeconds, resumeSummary });
    if (nextEval.shouldAutoFinish) {
      await finishInterview(nextMessages, nextTurns, "round_limit", nextEval.canGenerateFormal ? "formal" : "stage");
      return;
    }
    await askQuestion(nextMessages, nextTurns);
  };

  const handleVoice = async () => {
    if (speechStatus === "recording") {
      setSpeechStatus("recognizing");
      const text = await sttRef.current?.stop();
      if (text) {
        setAnswer((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
        setInputMode("voice");
      }
      setSpeechStatus("idle");
      return;
    }
    const adapter = new BrowserSpeechRecognitionAdapter();
    if (!adapter.isSupported()) {
      setSpeechStatus("unsupported");
      return;
    }
    sttRef.current = adapter;
    adapter.onPartialResult = (partial) => {
      setAnswer(partial);
      setInputMode("voice");
    };
    adapter.onError = () => {
      setSpeechStatus("error");
    };
    setSpeechStatus("recording");
    setStatus("listening");
    await adapter.start().catch(() => {
      setSpeechStatus("error");
      setStatus(messages.length ? "listening" : "idle");
    });
  };

  const handleFinish = () => {
    if (!sessionEvaluation.canGenerateFormal) {
      setFinishDialogOpen(true);
      return;
    }
    void finishInterview(messages, turns, "user_completed", "formal");
  };

  const handleGrowthAction = async () => {
    if (!feedback) return;
    if (growthPlanStatus === "error") {
      setGrowthPlanStatus("saving");
      try {
        await onComplete(feedback, turns, interviewType);
        setGrowthPlanStatus("ready");
      } catch {
        setGrowthPlanStatus("error");
        return;
      }
    }
    onOpenGrowthPlan();
  };

  const inputDisabled = status === "idle" || status === "finished" || status === "thinking" || status === "feedback";
  const lockType = status !== "idle" && status !== "finished";

  return (
    <section className="interview-panel" aria-label="AI 模拟面试">
      <WorkbenchHeaderActions>
        <div className={lockType ? "interview-type-locked" : undefined}>
          <SegmentedControl
            ariaLabel="面试类型选择"
            value={interviewType}
            onChange={(val) => !lockType && setInterviewType(val)}
            options={interviewTypes}
          />
        </div>

        <GlassButton
          size="sm"
          tone="secondary"
          className="interview-tool-btn"
          icon={voiceOutputEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          title="开启或静音 AI 语音播报"
          onClick={() => setVoiceOutputEnabled((v) => !v)}
        >
          {voiceOutputEnabled ? "语音播报开" : "已静音"}
        </GlassButton>

        <InterviewHistory key={userId} userId={userId} />

        <GlassButton
          tone="primary"
          size="sm"
          icon={status === "idle" || status === "finished" ? <Play size={14} /> : <RotateCcw size={14} />}
          onClick={() => void handleStart()}
          disabled={status === "thinking" || status === "feedback"}
        >
          {status === "idle" || status === "finished" ? "开始面试" : "重新开始"}
        </GlassButton>
      </WorkbenchHeaderActions>

      <div className="interview-telemetry-bar">
        <div className="interview-telemetry-inner">
          <div className="interview-meta-grid">
            <article><span>目标岗位</span><strong>{hasAnalysis ? job.title : "未选择岗位"}</strong></article>
            <article><span>胜任力方向</span><strong>{competencyModel.name.replace("胜任力模型", "")}</strong></article>
            <article><span>当前轮次</span><strong className="tabular">{Math.max(0, currentRound)} / {sessionEvaluation.policy.maximumRounds}</strong></article>
            <article><span>已用时间</span><strong className="tabular">{formatSeconds(elapsedSeconds)} / {sessionEvaluation.policy.targetMinutes}:00</strong></article>
          </div>

          <div className="interview-companion-group">
            <div className="k-companion-pill" data-phase={companion.phase}>
              <KCharacter
                phase={companion.phase}
                activeAudio={companion.activeAudio}
                greeting={messages.length === 0 ? greetingTick : undefined}
                size="sm"
                interactive
              />
              <div className="k-companion-copy">
                <span className="k-companion-title">AI 面试官</span>
                {companion.phase !== "idle" && companion.phase !== "completed" ? (
                  <span className="k-companion-status" role="status">{companion.label}</span>
                ) : null}
              </div>
              <InterviewDots state={avatarState} label={statusLabel[status]} answer={answer} hideLabel />
            </div>
          </div>
        </div>
      </div>

      <div className={`interview-report-dock ${feedback && reportPinned ? "" : "is-inline"}`}>
        <section className="interview-console">
          <div className="interview-dialogue" ref={chatRef} aria-live="polite">
            {messages.length === 0 ? (
              <div className="ah-empty-wrap">
                <div>
                  <h2 className="ah-empty-greeting">准备开始「{interviewType}」</h2>
                </div>
              </div>
            ) : null}

            {messages.map((message) => (
              <article key={message.id} className={message.role}>
                <header>
                  <span>{message.role === "student" ? "我的回答" : message.role === "system" ? "系统" : "AI 面试官"}</span>
                  {message.inputMode === "voice" ? <small>语音转写</small> : null}
                </header>
                <p>{message.content}</p>
              </article>
            ))}

            {status === "thinking" ? (
              <article className="interviewer pending">
                <header><span>AI 面试官</span></header>
                <p style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span className="rv-thought-pulse is-running" aria-hidden="true"><i /><i /><i /></span>
                  <span>正在结合岗位与简历整理追问…</span>
                </p>
              </article>
            ) : null}

            <AgentRuntimeTimeline scopes={["interview"]} maxRuns={1} defaultExpanded={false} />

            {feedback && !reportPinned ? (
              <InterviewAssessmentReport
                report={feedback}
                growthPlanStatus={growthPlanStatus}
                onOpenGrowthPlan={() => void handleGrowthAction()}
                memoryStatus={interviewMemoryStatus}
                pinned={false}
                onTogglePin={() => setReportPinned(true)}
              />
            ) : null}
          </div>

          {!feedback ? (
            <div className="interview-composer">
              <div
                className={`composer-irid-wrap ${composerFocused || status === "thinking" || status === "listening" || status === "opening" || status === "asking" ? "is-active" : ""}`}
              >
                <div className="composer-shell">
                  <textarea
                    value={answer}
                    onFocus={() => setComposerFocused(true)}
                    onBlur={() => setComposerFocused(false)}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      setInputMode("text");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendAnswer("text");
                      }
                    }}
                    placeholder={inputDisabled ? "点击开始面试" : "输入或语音回答"}
                    aria-label="模拟面试回答"
                    disabled={inputDisabled}
                  />

                  <div className="interview-composer-actions">
                    <div className="interview-composer-tools flex items-center gap-2 flex-wrap">
                      <GlassButton
                        tone="secondary"
                        size="sm"
                        className={`interview-tool-btn ${speechStatus === "recording" ? "is-recording" : ""}`}
                        icon={speechStatus === "recording" ? <MicOff size={14} /> : <Mic size={14} />}
                        onClick={() => void handleVoice()}
                        disabled={inputDisabled}
                      >
                        {speechStatus === "recording" ? "停止录音" : speechStatus === "recognizing" ? "正在识别" : "语音回答"}
                      </GlassButton>
                      <GlassButton
                        tone="quiet"
                        size="sm"
                        className="interview-tool-btn"
                        icon={<RotateCcw size={14} />}
                        onClick={() => { setAnswer(""); setInputMode("text"); }}
                        disabled={inputDisabled}
                      >
                        清空重答
                      </GlassButton>
                      <GlassButton
                        tone="quiet"
                        size="sm"
                        className="interview-tool-btn"
                        icon={<SkipForward size={14} />}
                        onClick={() => void handleSkip()}
                        disabled={inputDisabled}
                      >
                        跳过
                      </GlassButton>
                    </div>

                    <div className="interview-composer-submit-group flex items-center gap-2">
                      <GlassButton
                        tone="danger"
                        size="sm"
                        className="interview-tool-btn"
                        icon={<Square size={13} />}
                        onClick={handleFinish}
                        disabled={inputDisabled || turns.length === 0}
                      >
                        结束面试
                      </GlassButton>
                      <GlassButton
                        tone="primary"
                        size="sm"
                        className="interview-send-btn"
                        icon={<ArrowUp size={15} />}
                        onClick={() => void handleSendAnswer(inputMode)}
                        disabled={!answer.trim() || inputDisabled}
                      >
                        发送
                      </GlassButton>
                    </div>
                  </div>

                  {speechStatus === "unsupported" ? <p className="interview-hint">当前浏览器不支持 Web Speech API，请直接使用文字作答。</p> : null}
                  {speechStatus === "error" ? <p className="interview-hint error">语音识别未获取到音频，请重试或改用文字作答。</p> : null}
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {feedback && reportPinned ? (
          <aside className="interview-report-drawer" aria-label="评估报告对照栏">
            <InterviewAssessmentReport
              report={feedback}
              growthPlanStatus={growthPlanStatus}
              onOpenGrowthPlan={() => void handleGrowthAction()}
              memoryStatus={interviewMemoryStatus}
              pinned
              onTogglePin={() => setReportPinned(false)}
            />
          </aside>
        ) : null}
      </div>

      {finishDialogOpen ? (
        <InterviewExitDialog
          evaluation={sessionEvaluation}
          onContinue={() => setFinishDialogOpen(false)}
          onGenerateStageReport={() => void finishInterview(messages, turns, "user_early", "stage")}
        />
      ) : null}
    </section>
  );
}
