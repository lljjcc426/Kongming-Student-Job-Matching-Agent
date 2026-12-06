import type { ChatStatus } from "../../app/types";
import type { InterviewStatus } from "../../types/interview";

export type CompanionPhase =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "completed"
  | "error";

export interface CompanionStatus {
  phase: CompanionPhase;
  label: string;
  shortLabel: string;
  activeAudio?: boolean;
}

export function deriveAssistantCompanionState({
  chatStatus,
  speaking,
  justCompleted,
  statusMessage,
}: {
  chatStatus: ChatStatus;
  speaking: boolean;
  justCompleted?: boolean;
  statusMessage?: string;
}): CompanionStatus {
  if (speaking) {
    return {
      phase: "speaking",
      label: "正在语音播报",
      shortLabel: "播报中",
      activeAudio: true,
    };
  }
  if (chatStatus === "listening") {
    return {
      phase: "listening",
      label: "正在收听语音",
      shortLabel: "收听中",
      activeAudio: true,
    };
  }
  if (chatStatus === "loading") {
    return {
      phase: "thinking",
      label: "正在结合记忆思考",
      shortLabel: "思考中",
    };
  }
  if (chatStatus === "error") {
    return {
      phase: "error",
      label: statusMessage || "响应异常，请重试",
      shortLabel: "异常",
    };
  }
  if (justCompleted && chatStatus === "ready") {
    return {
      phase: "completed",
      label: "已生成解答",
      shortLabel: "已回复",
    };
  }
  return {
    phase: "idle",
    label: "随时待命",
    shortLabel: "待命",
  };
}

export function deriveInterviewCompanionState({
  status,
  speechStatus,
  justFinished,
}: {
  status: InterviewStatus;
  speechStatus: "idle" | "recording" | "recognizing" | "unsupported" | "error";
  justFinished?: boolean;
}): CompanionStatus {
  if (speechStatus === "recording" || speechStatus === "recognizing") {
    return {
      phase: "listening",
      label: speechStatus === "recording" ? "正在收听回答" : "正在转写语音",
      shortLabel: "收听中",
      activeAudio: true,
    };
  }
  if (status === "opening" || status === "asking") {
    return {
      phase: "speaking",
      label: status === "opening" ? "正在开场播报" : "正在语音提问",
      shortLabel: "播报中",
      activeAudio: true,
    };
  }
  if (status === "thinking" || status === "feedback") {
    return {
      phase: "thinking",
      label: status === "thinking" ? "正在思考追问" : "正在生成评估",
      shortLabel: "思考中",
    };
  }
  if (status === "listening") {
    return {
      phase: "listening",
      label: "等待你的回答",
      shortLabel: "待回答",
      activeAudio: false,
    };
  }
  if (status === "error") {
    return {
      phase: "error",
      label: "网络降级重试",
      shortLabel: "异常",
    };
  }
  if (justFinished && status === "finished") {
    return {
      phase: "completed",
      label: "本轮面试已完成",
      shortLabel: "已完成",
    };
  }
  return {
    phase: "idle",
    label: status === "finished" ? "面试已结束" : "准备就绪",
    shortLabel: status === "finished" ? "已结束" : "待机",
  };
}
