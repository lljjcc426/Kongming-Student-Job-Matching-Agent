import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  FileCheck2,
  Flag,
  FolderGit2,
  GraduationCap,
  LockKeyhole,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import type { GrowthPlan, GrowthPlanStatus, GrowthStageDays, GrowthTask } from "../features/growth/types";
import { growthDateAfterDays } from "../features/growth/growthEngine";
import { GlassButton, GlassCard, StatusBadge } from "../components/lumina/GlassPrimitives";

type GrowthPlanPageProps = {
  plan: GrowthPlan | null;
  status: GrowthPlanStatus;
  message: string;
  progress: { completed: number; total: number; percentage: number };
  isTargetCurrent: boolean;
  onOpenInterview: () => void;
  onUpdateTask: (taskId: string, evidenceText: string, evidenceUrl: string, completed: boolean) => Promise<void>;
  onUpdateTargetDate: (targetDate: string) => Promise<void>;
  onRegenerate: () => Promise<void>;
  onReassess: () => Promise<void>;
};

type EvidenceDraft = { text: string; url: string };

const stageLabel = (plan: GrowthPlan, stageIndex: number) => {
  const stage = plan.stages[stageIndex];
  const startDay = stage.startDay ?? (stageIndex === 0 ? 1 : plan.stages[stageIndex - 1].days + 1);
  return `第${startDay}-${stage.days}天`;
};

const taskIcon = (task: GrowthTask) => {
  if (task.kind === "course") return <BookOpenCheck size={16} />;
  if (task.kind === "project") return <FolderGit2 size={16} />;
  if (task.kind === "certificate") return <Award size={16} />;
  if (task.kind === "resume") return <FileCheck2 size={16} />;
  return <GraduationCap size={16} />;
};

export default function GrowthPlanPage({
  plan,
  status,
  message,
  progress,
  isTargetCurrent,
  onOpenInterview,
  onUpdateTask,
  onUpdateTargetDate,
  onRegenerate,
  onReassess,
}: GrowthPlanPageProps) {
  const [activeStage, setActiveStage] = useState<GrowthStageDays>(0);
  const [drafts, setDrafts] = useState<Record<string, EvidenceDraft>>({});
  const [taskError, setTaskError] = useState<Record<string, string>>({});
  const [workingTask, setWorkingTask] = useState<string | null>(null);
  const [dateError, setDateError] = useState("");
  const [workingDate, setWorkingDate] = useState(false);
  const [reassessError, setReassessError] = useState("");

  useEffect(() => {
    if (!plan) return;
    setDrafts((current) => Object.fromEntries(plan.tasks.map((task) => [
      task.id,
      task.completed
        ? { text: task.evidenceText, url: task.evidenceUrl }
        : current[task.id] ?? { text: task.evidenceText, url: task.evidenceUrl },
    ])));
  }, [plan]);

  useEffect(() => {
    if (!plan?.stages.length) return;
    setActiveStage((current) => (plan.stages.some((s) => s.days === current) ? current : plan.stages[0].days));
  }, [plan]);

  const resolvedActiveStage = plan?.stages.some((s) => s.days === activeStage)
    ? activeStage
    : plan?.stages[0]?.days ?? activeStage;

  const stageTasks = useMemo(
    () => plan?.tasks.filter((task) => task.stageDays === resolvedActiveStage) ?? [],
    [plan, resolvedActiveStage],
  );

  if (!plan) {
    return (
      <section className="growth-plan-page growth-empty-page">
        <GlassCard className="growth-empty-card glass-panel-pad">
          <span className="studio-eyebrow"><Sparkles size={14} /> CAREER GROWTH</span>
          <h1>完成模拟面试后生成成长计划</h1>
          <p>结合目标岗位、简历短板和面试复测结果，沉淀可跟踪的阶段任务与证据清单。</p>
          <GlassButton tone="primary" size="lg" icon={<GraduationCap size={16} />} onClick={onOpenInterview}>
            前往模拟面试
          </GlassButton>
          <small style={{ color: status === "error" ? "var(--accent-rose)" : "var(--ink-tertiary)" }}>{message}</small>
        </GlassCard>
      </section>
    );
  }

  const activeStageInfo = plan.stages.find((s) => s.days === resolvedActiveStage) ?? plan.stages[0];
  const activeStageIndex = Math.max(0, plan.stages.findIndex((s) => s.days === activeStageInfo.days));
  const stageCompleted = stageTasks.filter((t) => t.completed && t.evidenceStatus === "verified").length;
  const revisionTaskCount = plan.tasks.filter((t) => t.evidenceStatus === "needs_revision").length;
  const planningDays = plan.planningDays ?? plan.stages[plan.stages.length - 1]?.days ?? 90;
  const planningWeeks = plan.planningWeeks ?? Math.ceil(planningDays / 7);

  const submitTask = async (task: GrowthTask, completed: boolean) => {
    const draft = drafts[task.id] ?? { text: "", url: "" };
    setWorkingTask(task.id);
    setTaskError((c) => ({ ...c, [task.id]: "" }));
    try {
      await onUpdateTask(task.id, draft.text, draft.url, completed);
    } catch (error) {
      setTaskError((c) => ({ ...c, [task.id]: error instanceof Error ? error.message : "任务更新失败，请重试。" }));
    } finally {
      setWorkingTask(null);
    }
  };

  return (
    <section className="growth-plan-page" aria-label="成长规划">
      <header className="lg-glass studio-header">
        <div>
          <span className="studio-eyebrow">DYNAMIC {planningDays} DAY PLAN · {planningWeeks} WEEKS</span>
          <h1>成长规划与证据打卡</h1>
        </div>

        <div className="growth-target-controls studio-header-actions">
          <label className="ui-input-shell" style={{ minHeight: 34, width: "auto" }}>
            <CalendarDays size={14} />
            <input
              type="date"
              aria-label="目标日期"
              value={plan.targetDate}
              min={growthDateAfterDays(7)}
              max={growthDateAfterDays(365)}
              disabled={workingDate || !isTargetCurrent}
              onChange={async (e) => {
                setWorkingDate(true);
                setDateError("");
                try {
                  await onUpdateTargetDate(e.target.value);
                } catch (err) {
                  setDateError(err instanceof Error ? err.message : "目标日期更新失败");
                } finally {
                  setWorkingDate(false);
                }
              }}
            />
          </label>
          <GlassButton size="sm" icon={<RefreshCw size={14} />} onClick={() => void onRegenerate()} disabled={status === "saving"}>
            按当前画像重排
          </GlassButton>
          <GlassButton
            tone="primary"
            size="sm"
            busy={status === "saving"}
            icon={<TrendingUp size={14} />}
            disabled={!isTargetCurrent}
            onClick={async () => {
              setReassessError("");
              try {
                await onReassess();
              } catch (err) {
                setReassessError(err instanceof Error ? err.message : "复测失败");
              }
            }}
          >
            重新计算实证分
          </GlassButton>
        </div>
      </header>

      {dateError || reassessError || !isTargetCurrent ? (
        <div className="growth-warning">
          {dateError || reassessError || `当前岗位已切换，本页展示「${plan.targetJobTitle}」历史计划，可点击「按当前画像重排」。`}
        </div>
      ) : null}

      <section className="growth-summary-grid">
        <article className="lg-glass">
          <Target size={16} />
          <span>目标岗位</span>
          <strong>{plan.targetJobTitle}</strong>
          <small>{plan.targetJobTrack}</small>
        </article>
        <article className="lg-glass">
          <Flag size={16} />
          <span>实证匹配度</span>
          <strong className="tabular">{plan.verifiedMatchScore} 分</strong>
          <small>初始 {plan.baseMatchScore} 分 · 最近复测</small>
        </article>
        <article className="lg-glass projected">
          <TrendingUp size={16} />
          <span>证据预测分</span>
          <strong className="tabular">{plan.projectedMatchScore} 分</strong>
          <small>随已完成任务变化</small>
        </article>
        <article className="lg-glass">
          <CheckCircle2 size={16} />
          <span>证据打卡进度</span>
          <strong className="tabular">{progress.percentage}%</strong>
          <small>{progress.completed}/{progress.total} 项已验证{revisionTaskCount ? ` · ${revisionTaskCount} 项待补` : ""}</small>
        </article>
      </section>

      <div className="growth-stage-tabs" role="tablist" aria-label="成长计划阶段">
        {plan.stages.map((stage, idx) => {
          const doneCount = plan.tasks.filter((t) => t.stageDays === stage.days && t.completed && t.evidenceStatus === "verified").length;
          const totalCount = plan.tasks.filter((t) => t.stageDays === stage.days).length;
          return (
            <button
              key={stage.days}
              type="button"
              className={`lg-glass ${resolvedActiveStage === stage.days ? "active" : ""}`}
              onClick={() => setActiveStage(stage.days)}
            >
              {stage.unlocked ? <CircleDashed size={15} /> : <LockKeyhole size={15} />}
              <span>{stageLabel(plan, idx)}</span>
              <small className="tabular">{doneCount}/{totalCount}</small>
            </button>
          );
        })}
      </div>

      <GlassCard className={`glass-panel-pad growth-stage-overview ${activeStageInfo.unlocked ? "" : "locked"}`}>
        <div className="glass-card-head">
          <div>
            <span className="studio-eyebrow">{stageLabel(plan, activeStageIndex)} · 截止 {activeStageInfo.endDate || plan.targetDate}</span>
            <h2 style={{ margin: "2px 0", fontSize: 16 }}>{activeStageInfo.title}</h2>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>{activeStageInfo.outcome}</p>
          </div>
          <StatusBadge tone="info">已完成 {stageCompleted}/{stageTasks.length}</StatusBadge>
        </div>
        <small style={{ color: status === "error" ? "var(--accent-rose)" : "var(--ink-tertiary)" }}>{message}</small>
      </GlassCard>

      <div className="growth-task-list">
        {stageTasks.map((task) => {
          const draft = drafts[task.id] ?? { text: "", url: "" };
          return (
            <GlassCard key={task.id} className={`glass-panel-pad growth-task-card evidence-${task.evidenceStatus} ${task.completed ? "completed" : ""}`}>
              <div className="glass-card-head">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="growth-task-icon">{taskIcon(task)}</span>
                  <div>
                    <small style={{ color: "var(--ink-tertiary)", fontSize: 11.5 }}>
                      第 {task.week} 周 · 约 {task.estimatedHours} 小时{task.dueDate ? ` · ${task.dueDate} 前` : ""}
                    </small>
                    <h3 style={{ margin: 0, fontSize: 14.5 }}>{task.title}</h3>
                  </div>
                </div>
                <StatusBadge tone={task.completed ? "success" : task.evidenceStatus === "needs_revision" ? "warning" : "neutral"}>
                  {task.completed ? "证据已验证" : task.priority === "high" ? "优先" : task.priority === "medium" ? "重要" : "常规"}
                </StatusBadge>
              </div>

              <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.55 }}>{task.description}</p>
              <div className="growth-task-evidence-rule">
                <FileCheck2 size={14} />
                <span>验收要求：{task.evidenceRequirement}</span>
              </div>

              {task.completed ? (
                <div className="growth-completed-evidence">
                  <strong><CheckCircle2 size={14} /> 证据审核通过 · {task.evidenceReview?.score ?? 0} 分</strong>
                  <p>{task.evidenceText || "已通过链接完成验证。"}</p>
                  {task.evidenceUrl ? (
                    <a href={task.evidenceUrl} target="_blank" rel="noreferrer">
                      打开证据链接 <ExternalLink size={12} />
                    </a>
                  ) : null}
                  <div>
                    <GlassButton size="sm" onClick={() => void submitTask(task, false)} disabled={workingTask === task.id}>
                      撤回证据
                    </GlassButton>
                  </div>
                </div>
              ) : (
                <div className="growth-evidence-form">
                  {task.evidenceStatus === "needs_revision" && task.evidenceReview ? (
                    <div className="growth-evidence-review needs-revision">
                      <strong>证据需补充 · {task.evidenceReview.score} 分</strong>
                      <p>{task.evidenceReview.summary}</p>
                    </div>
                  ) : null}
                  <div className="ui-input-shell is-textarea">
                    <textarea
                      aria-label={`${task.title}证据说明（第${task.week}周）`}
                      rows={2}
                      value={draft.text}
                      placeholder="填写完成动作、可核验产物与量化结果…"
                      onChange={(e) => setDrafts((c) => ({ ...c, [task.id]: { ...draft, text: e.target.value } }))}
                      disabled={!activeStageInfo.unlocked}
                    />
                  </div>
                  <div className="ui-input-shell">
                    <input
                      aria-label={`${task.title}证据链接（第${task.week}周）`}
                      value={draft.url}
                      placeholder="证据链接（可选）：GitHub / 文档 / 作品链接"
                      onChange={(e) => setDrafts((c) => ({ ...c, [task.id]: { ...draft, url: e.target.value } }))}
                      disabled={!activeStageInfo.unlocked}
                    />
                  </div>
                  <button
                    type="button"
                    className="ui-btn ui-btn--primary ui-btn--sm"
                    onClick={() => void submitTask(task, true)}
                    disabled={!activeStageInfo.unlocked || workingTask === task.id || status === "saving"}
                  >
                    <CheckCircle2 size={14} />
                    <span>{workingTask === task.id ? "审核中…" : task.evidenceStatus === "needs_revision" ? "重新提交证据审核" : "提交证据审核"}</span>
                  </button>
                  {taskError[task.id] ? <small style={{ color: "var(--accent-rose)" }}>{taskError[task.id]}</small> : null}
                </div>
              )}
            </GlassCard>
          );
        })}
      </div>
    </section>
  );
}
