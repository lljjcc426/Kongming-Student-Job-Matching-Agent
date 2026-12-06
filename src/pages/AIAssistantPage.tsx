import type { RefObject } from "react";
import AssistantChatPanel, { type AssistantChatMessage, type AssistantChatStatus } from "../components/AssistantChatPanel";
import type {
  AgentFeedback,
  AgentFeedbackRating,
  AgentMemoryStatus,
} from "../features/assistant/agentMemoryClient";

type AIAssistantPageProps = {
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
  onClearMemory: () => void;
  onFeedback: (messageId: string, rating: AgentFeedbackRating, correction?: string) => Promise<void>;
};

export default function AIAssistantPage({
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
  onInputChange,
  onSend,
  onVoiceInput,
  onClearMemory,
  onFeedback,
}: AIAssistantPageProps) {
  return (
    <div className="ai-assistant-page">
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
        onClearMemory={onClearMemory}
        onFeedback={onFeedback}
        onQuickQuestion={onInputChange}
      />
    </div>
  );
}
