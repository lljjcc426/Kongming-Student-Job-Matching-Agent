import { FileWarning, PlayCircle, ShieldAlert } from "lucide-react";
import type { InterviewSessionEvaluation } from "../../types/interview";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";

type InterviewExitDialogProps = {
  evaluation: InterviewSessionEvaluation;
  onContinue: () => void;
  onGenerateStageReport: () => void;
};

/** Liquid Glass Alert Dialog checking interview readiness before early exit. */
export default function InterviewExitDialog({ evaluation, onContinue, onGenerateStageReport }: InterviewExitDialogProps) {
  return (
    <GlassDialog
      alert
      open
      onOpenChange={(open) => {
        if (!open) onContinue();
      }}
    >
      <GlassDialogContent
        data-testid="interview-exit-dialog"
        className="!w-[min(28rem,calc(100%-2rem))] !rounded-[28px] !p-6 interview-exit-dialog"
      >
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--lg-ink-muted)]">
            <ShieldAlert size={14} /> 结束面试确认
          </span>
          <GlassDialogTitle id="interview-exit-title" className="!text-[16.5px] text-[var(--lg-ink)]">
            当前证据还不足以生成正式报告
          </GlassDialogTitle>
          <GlassDialogDescription className="!mt-0 !text-[13px] !opacity-85 text-[var(--lg-ink-secondary)]">
            你可以继续完成核心考察，或先生成一份明确标注为“阶段性”的诊断报告。
          </GlassDialogDescription>
        </div>

        <div className="interview-exit-metrics">
          <article><span>有效维度</span><strong className="tabular">{evaluation.evidenceDimensions}/{evaluation.policy.targetDimensions}</strong></article>
          <article><span>有效回答</span><strong className="tabular">{evaluation.effectiveAnswers}/{evaluation.policy.minimumEffectiveAnswers}</strong></article>
          <article><span>预计置信度</span><strong className="tabular">{evaluation.estimatedConfidence}%</strong></article>
        </div>

        <div className="interview-exit-gaps">
          <strong>正式报告还需要</strong>
          <ul>{evaluation.missingRequirements.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose variant="quiet" onClick={onGenerateStageReport}>
            <FileWarning size={15} />
            <span>生成阶段性报告</span>
          </GlassDialogClose>
          <GlassDialogClose variant="solid" onClick={onContinue}>
            <PlayCircle size={15} />
            <span>继续面试</span>
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
