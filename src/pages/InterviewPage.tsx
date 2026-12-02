import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Brain, Code2, Mic, MicOff, RotateCcw, SkipForward, Sparkles, Square, UsersRound, Video } from "lucide-react";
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
import ParticleGalaxyCore from "../components/ParticleGalaxyCore";
import InterviewAssessmentReport from "../components/interview/InterviewAssessmentReport";
import InterviewExitDialog from "../components/interview/InterviewExitDialog";
import StudentCameraPreview from "../components/interview/StudentCameraPreview";
import { useStudentCamera } from "../components/interview/useStudentCamera";

type InterviewPageProps = {
  userId: string;
  job: Job;
  profile: StudentProfile;
  resumeText: string;
  hasAnalysis: boolean;
  onComplete: (feedback: InterviewFeedbackReport, turns: InterviewTurn[], interviewType: InterviewType) => Promise<void>;
  onOpenGrowthPlan: () => void;
};

const interviewTypes: Array<{ value: InterviewType; label: string; description: string; icon: typeof Brain }> = [
  { value: "综合面", label: "综合面", description: "经历、动机、能力迁移", icon: Brain },
  { value: "技术面", label: "技术面", description: "专业能力、方案表达", icon: Code2 },
  { value: "HR面", label: "HR面", description: "稳定性、协作与规划", icon: UsersRound },
];

const createMessage = (role: InterviewMessage["role"], content: string, inputMode?: InterviewInputMode): InterviewMessage => ({
  id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  role,
  content,
  timestamp: Date.now(),
  inputMode,
});

const statusLabel: Record<InterviewStatus, string> = {
  idle: "准备中",
  opening: "正在开场",
  asking: "正在提问",
  listening: "正在倾听",
  thinking: "正在思考",
  feedback: "正在反馈",
  finished: "已结束",
  error: "已降级",
};

const avatarStateOf = (status: InterviewStatus): AvatarSpeechState => {
  if (status === "opening" || status === "asking" || status === "feedback") return "speaking";
  if (status === "listening") return "listening";
  if (status === "thinking") return "thinking";
  if (status === "error") return "error";
  return "idle";
};

const formatSeconds = (seconds: number) => {
  const minute = Math.floor(seconds / 60);
  const second = seconds % 60;
  return `${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;
};

const firstOpeningOf = (type: InterviewType) => {
  if (type === "技术面") {
    return "你好，我是今天的 AI 技术面试官。接下来我会围绕你的项目经历、技术基础和问题解决过程进行模拟提问，请尽量结合真实经历回答。";
  }
  if (type === "HR面") {
    return "你好，我是今天的 AI HR 面试官。接下来我会围绕岗位动机、团队协作、职业规划和稳定性进行模拟提问，请用真实、自然的方式回答。";
  }
  return "你好，我是今天的 AI 面试官。接下来我会围绕你的目标岗位进行综合模拟面试，请尽量用真实面试的方式回答。";
};

export default function InterviewPage({ userId, job, profile, resumeText, hasAnalysis, onComplete, onOpenGrowthPlan }: InterviewPageProps) {
  const [status, setStatus] = useState<InterviewStatus>("idle");
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [answer, setAnswer] = useState("");
  const [currentQuestion, setCurrentQuestion] = useState("等待开始面试");
  const [speechStatus, setSpeechStatus] = useState<"idle" | "recording" | "recognizing" | "unsupported" | "error">("idle");
  const [feedback, setFeedback] = useState<InterviewFeedbackReport | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [inputMode, setInputMode] = useState<InterviewInputMode>("text");
  const [interviewType, setInterviewType] = useState<InterviewType>("综合面");
  const [growthPlanStatus, setGrowthPlanStatus] = useState<"idle" | "saving" | "ready" | "error">("idle");
  const [activeDecision, setActiveDecision] = useState<InterviewFollowUpDecision | null>(null);
  const [grounding, setGrounding] = useState<InterviewGroundingContext>(createEmptyInterviewGrounding);
  const [interviewMemoryStatus, setInterviewMemoryStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [finishDialogOpen, setFinishDialogOpen] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const sttRef = useRef<BrowserSpeechRecognitionAdapter | null>(null);
  const ttsRef = useRef(new ServerSpeechAdapter());
  const isFinalizingRef = useRef(false);
  const camera = useStudentCamera();
  const modelProvider = useMemo(() => getInterviewModelProvider(), []);
  const competencyModel = useMemo(() => getCompetencyModel(job), [job]);
  const resumeSummary = profile.resumeText || resumeText || profile.experiences.map((item) => item.evidence).join("；");

  const currentRound = turns.length + (status === "idle" || status === "finished" ? 0 : 1);
  const avatarState = avatarStateOf(status);
  const sessionEvaluation = useMemo(() => evaluateInterviewSession({
    job,
    interviewType,
    turns,
    elapsedSeconds,
    resumeSummary,
  }), [elapsedSeconds, interviewType, job, resumeSummary, turns]);
  const closeFinishDialog = useCallback(() => setFinishDialogOpen(false), []);

  const scrollChatToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    window.requestAnimationFrame(() => {
      const chat = chatRef.current;
      if (!chat) return;
      chat.scrollTo({ top: chat.scrollHeight, behavior });
    });
  }, []);

  const speakAsAvatar = useCallback(async (text: string, nextStatus: InterviewStatus = "listening", speakingStatus: InterviewStatus = "asking") => {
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
        if (report instanceof HTMLElement) {
          report.scrollIntoView({ block: "start", behavior: "auto" });
        }
      });
      return;
    }
    scrollChatToBottom(messages.length <= 2 ? "auto" : "smooth");
  }, [messages, status, feedback, scrollChatToBottom]);

  useEffect(() => {
    if (status === "idle" || status === "finished") return undefined;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const askQuestion = useCallback(
    async (
      nextMessages: InterviewMessage[],
      nextTurns: InterviewTurn[],
      nextGrounding: InterviewGroundingContext = grounding,
    ) => {
      setStatus("thinking");
      const reply = await modelProvider.generateInterviewReply({
        messages: nextMessages,
        turns: nextTurns,
        jobTarget: job,
        interviewType,
        resumeSummary,
        currentRound: nextTurns.length + 1,
        grounding: nextGrounding,
      });
      const interviewerMessage = createMessage("interviewer", reply.question);
      if (nextTurns.length && reply.decision.previousAssessment) {
        setTurns(nextTurns.map((turn, index) => index === nextTurns.length - 1 ? {
          ...turn,
          followUp: reply.question,
          followUpIntent: reply.decision.strategy,
          assessment: reply.decision.previousAssessment ?? turn.assessment,
        } : turn));
      }
      setActiveDecision(reply.decision);
      setMessages((current) => [...current, interviewerMessage]);
      setCurrentQuestion(reply.question);
      await speakAsAvatar(reply.question, "listening");
    },
    [grounding, interviewType, job, modelProvider, resumeSummary, speakAsAvatar],
  );

  const handleStart = async () => {
    setFeedback(null);
    setTurns([]);
    setElapsedSeconds(0);
    setAnswer("");
    setGrowthPlanStatus("idle");
    setActiveDecision(null);
    setInterviewMemoryStatus("idle");
    setFinishDialogOpen(false);
    isFinalizingRef.current = false;
    ttsRef.current.stop();
    const opening = firstOpeningOf(interviewType);
    const openingMessage = createMessage("interviewer", opening);
    setMessages([openingMessage]);
    setCurrentQuestion("开场介绍");
    const groundingPromise = prepareInterviewGrounding({ userId, job, resumeSummary });
    await speakAsAvatar(opening, "thinking", "opening");
    const nextGrounding = await groundingPromise.catch(() => ({
      ...createEmptyInterviewGrounding(),
      knowledgeStatus: "error" as const,
      memoryStatus: "error" as const,
    }));
    setGrounding(nextGrounding);
    await askQuestion([openingMessage], [], nextGrounding);
  };

  const handleSendAnswer = async (mode: InterviewInputMode = inputMode) => {
    const text = answer.trim();
    if (!text || status === "thinking" || status === "feedback") return;
    const studentMessage = createMessage("student", text, mode);
    const nextMessages = [...messages, studentMessage];
    const nextTurns = [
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
    const nextEvaluation = evaluateInterviewSession({ job, interviewType, turns: nextTurns, elapsedSeconds, resumeSummary });
    if (nextEvaluation.shouldAutoFinish) {
      const completionReason: InterviewCompletionReason = nextEvaluation.readiness === "limit_reached" ? "round_limit" : "target_reached";
      await finishInterview(
        nextMessages,
        nextTurns,
        completionReason,
        nextEvaluation.canGenerateFormal ? "formal" : "stage",
      );
      return;
    }
    await askQuestion(nextMessages, nextTurns);
  };

  const handleSkip = async () => {
    const systemMessage = createMessage("system", "学生选择跳过当前问题。");
    const nextMessages = [...messages, systemMessage];
    const skippedTurn: InterviewTurn = {
      question: currentQuestion,
      answer: "未作答，选择跳过当前问题。",
      competencyId: activeDecision?.targetCompetencyId,
      competencyName: activeDecision?.targetCompetencyName,
      questionIntent: activeDecision?.strategy,
      integrityRiskId: activeDecision?.integrityRisk?.id,
      timestamp: Date.now(),
      inputMode: "text",
    };
    const nextTurns = [...turns, skippedTurn];
    setMessages(nextMessages);
    setTurns(nextTurns);
    const nextEvaluation = evaluateInterviewSession({ job, interviewType, turns: nextTurns, elapsedSeconds, resumeSummary });
    if (nextEvaluation.shouldAutoFinish) {
      await finishInterview(
        nextMessages,
        nextTurns,
        "round_limit",
        nextEvaluation.canGenerateFormal ? "formal" : "stage",
      );
      return;
    }
    await askQuestion(nextMessages, nextTurns);
  };

  const handleRestartAnswer = () => {
    setAnswer("");
    setInputMode("text");
    setStatus("listening");
  };

  const handleVoice = async () => {
    if (speechStatus === "recording") {
      setSpeechStatus("recognizing");
      const text = await sttRef.current?.stop();
      if (text) {
        setAnswer(text);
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
    adapter.onPartialResult = setAnswer;
    adapter.onError = () => {
      if (!answer.trim()) setSpeechStatus("error");
    };
    setSpeechStatus("recording");
    setStatus("listening");
    await adapter.start().catch(() => {
      setSpeechStatus("error");
      setStatus(messages.length ? "listening" : "idle");
    });
  };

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
      setFeedback(report);
      setInterviewMemoryStatus("saving");
      void saveInterviewMemory(userId, {
        interviewId: `interview-${Date.now()}`,
        jobId: job.id,
        jobTitle: job.title,
        interviewType,
        report,
      }).then(() => setInterviewMemoryStatus("saved")).catch(() => setInterviewMemoryStatus("error"));
      setGrowthPlanStatus("saving");
      try {
        await onComplete(report, finalTurns, interviewType);
        setGrowthPlanStatus("ready");
      } catch {
        setGrowthPlanStatus("error");
      }
      const summary = report.reportKind === "formal"
        ? `本次模拟面试已完成，已达到正式报告证据门槛。总体评分 ${report.overallScore} 分，重点建议是：${report.improvements[0] || "继续强化结构化表达。"}`
        : `本次已生成阶段性诊断报告，当前证据不足以完成正式能力认证。阶段评分 ${report.overallScore} 分，建议继续补充：${report.sessionEvaluation.missingRequirements[0] || "更多真实案例证据。"}`;
      const finalMessage = createMessage("interviewer", summary);
      setMessages((current) => [...current, finalMessage]);
      await speakAsAvatar(summary, "finished");
    } catch {
      setStatus("error");
    } finally {
      isFinalizingRef.current = false;
    }
  }

  const handleFinish = () => {
    if (!sessionEvaluation.canGenerateFormal) {
      setFinishDialogOpen(true);
      return;
    }
    void finishInterview(messages, turns, "user_completed", "formal");
  };

  const handleGrowthPlanAction = async () => {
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

  useEffect(() => () => {
    ttsRef.current.stop();
    void sttRef.current?.stop();
  }, []);

  const inputDisabled = status === "idle" || status === "finished" || status === "thinking" || status === "feedback";

  return (
    <section className="interview-panel">
      <div className="interview-page-grid">
        <aside className="interview-visual-column">
          <section className={`interview-core-card ${avatarState}`} aria-label="AI 面试官实时感知核心">
            <div className="avatar-panel-top">
              <span>AI 面试官 · {interviewType}</span>
              <strong className={avatarState}>{statusLabel[status]}</strong>
            </div>
            <ParticleGalaxyCore
              eyebrow="Career Intelligence Core"
              title="多维职业匹配引擎"
              state={avatarState}
              ariaLabel="AI 模拟面试核心视觉"
            />
          </section>

          <StudentCameraPreview
            status={camera.status}
            videoRef={camera.videoRef}
            onStart={() => void camera.startCamera()}
            onStop={camera.stopCamera}
          />
        </aside>

        <section className="interview-console">
          <div className="interview-console-head">
            <div>
              <span>AI Mock Interview</span>
              <h2>AI 模拟面试</h2>
            </div>
            <button
              type="button"
              className="primary-action compact-action"
              onClick={() => void handleStart()}
              disabled={status === "thinking" || status === "feedback"}
            >
              <Video size={16} />
              {status === "idle" || status === "finished" ? "开始面试" : "重新开始"}
            </button>
          </div>

          <div className="interview-type-tabs" role="tablist" aria-label="面试类型选择">
            {interviewTypes.map((type) => {
              const Icon = type.icon;
              const active = type.value === interviewType;
              return (
                <button
                  key={type.value}
                  type="button"
                  className={active ? "active" : ""}
                  onClick={() => setInterviewType(type.value)}
                  aria-pressed={active}
                  disabled={status !== "idle" && status !== "finished"}
                >
                  <Icon size={16} />
                  <span>{type.label}</span>
                  <small>{type.description}</small>
                </button>
              );
            })}
          </div>

          <div className="interview-meta-grid">
            <article>
              <span>目标岗位</span>
              <strong>{hasAnalysis ? job.title : "目标岗位待确认"}</strong>
            </article>
            <article>
              <span>胜任力方向</span>
              <strong>{competencyModel.name.replace("胜任力模型", "")}</strong>
            </article>
            <article>
              <span>当前轮次</span>
              <strong>{Math.max(0, currentRound)} / {sessionEvaluation.policy.maximumRounds}</strong>
            </article>
            <article>
              <span>已用时间</span>
              <strong>{formatSeconds(elapsedSeconds)} / {sessionEvaluation.policy.targetMinutes}:00</strong>
            </article>
          </div>

          <div className="interview-dialogue" ref={chatRef} aria-live="polite">
            {messages.length ? messages.map((message) => (
              <article key={message.id} className={message.role}>
                <header>
                  <span>{message.role === "student" ? "学生" : message.role === "system" ? "系统" : "AI 面试官"}</span>
                  {message.inputMode === "voice" ? <small>语音转写</small> : null}
                </header>
                <p>{message.content}</p>
              </article>
            )) : (
              <div className="interview-empty">
                <span className="interview-empty-icon"><Sparkles size={22} /></span>
                <strong>开始一场真实感模拟面试</strong>
                <p>选择综合面、技术面或 HR 面，点击右上角“开始面试”，系统将结合目标岗位与简历持续追问。</p>
              </div>
            )}

            {status === "thinking" ? (
              <article className="interviewer pending">
                <header>
                  <span>AI 面试官</span>
                </header>
                <p>正在整理追问问题…</p>
              </article>
            ) : null}

            {feedback ? (
              <InterviewAssessmentReport
                report={feedback}
                growthPlanStatus={growthPlanStatus}
                onOpenGrowthPlan={() => void handleGrowthPlanAction()}
                memoryStatus={interviewMemoryStatus}
              />
            ) : null}
          </div>

          {!feedback ? (
            <div className="interview-composer">
              <textarea
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setInputMode("text");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleSendAnswer("text");
                  }
                }}
                placeholder="输入你的回答，或点击语音按钮完成转写后再发送（Enter 发送，Shift + Enter 换行）"
                aria-label="模拟面试回答"
                disabled={inputDisabled}
              />
              <div className="interview-composer-actions">
                <div className="interview-composer-tools">
                  <button
                    type="button"
                    className={`interview-tool-btn ${speechStatus === "recording" ? "listening" : ""}`}
                    onClick={() => void handleVoice()}
                    disabled={inputDisabled}
                  >
                    {speechStatus === "recording" ? <MicOff size={15} /> : <Mic size={15} />}
                    {speechStatus === "recording" ? "停止录音" : speechStatus === "recognizing" ? "正在识别" : "语音回答"}
                  </button>
                  <button type="button" className="interview-tool-btn" onClick={handleRestartAnswer} disabled={inputDisabled}>
                    <RotateCcw size={15} />
                    重新回答
                  </button>
                  <button type="button" className="interview-tool-btn" onClick={() => void handleSkip()} disabled={inputDisabled}>
                    <SkipForward size={15} />
                    跳过问题
                  </button>
                  <button type="button" className="interview-tool-btn danger" onClick={handleFinish} disabled={inputDisabled || turns.length === 0}>
                    <Square size={14} />
                    结束面试
                  </button>
                </div>
                <button
                  type="button"
                  className="primary-action interview-send-btn"
                  onClick={() => void handleSendAnswer(inputMode)}
                  disabled={!answer.trim() || inputDisabled}
                >
                  <ArrowUp size={16} />
                  发送
                </button>
              </div>
              {speechStatus === "unsupported" ? <p className="interview-hint">当前浏览器不支持 Web Speech API，请使用文字输入。</p> : null}
              {speechStatus === "error" ? <p className="interview-hint error">语音识别失败，请重新录制或改用文字输入。</p> : null}
            </div>
          ) : null}
        </section>
      </div>
      {finishDialogOpen ? (
        <InterviewExitDialog
          evaluation={sessionEvaluation}
          onContinue={closeFinishDialog}
          onGenerateStageReport={() => void finishInterview(messages, turns, "user_early", "stage")}
        />
      ) : null}
    </section>
  );
}
