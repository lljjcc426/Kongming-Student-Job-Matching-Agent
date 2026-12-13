import { useMemo, useState } from "react";
import type { AsyncStatus, JdPipelineStep } from "../../app/types";
import { callArkAgent } from "../../arkClient";
import type { Job, StudentProfile } from "../../data";
import { parseCustomJob } from "../../jobParser";
import { analyzeMatch } from "../../matchEngine";
import {
  parseJdAnalysis,
  parseStructuredResume,
  type StructuredResume,
} from "../../modelParsers";
import { EMPTY_JOB } from "./recommendationSupervisor";
import type { WorkspaceSnapshot } from "../workspace/workspaceClient";
import { useAgentRuntimeActions } from "../runtime/useAgentRuntimeTimeline";

type UseJobWorkspaceOptions = {
  resumeText: string;
  resumeProfile: StructuredResume | null;
  onResumeProfileChange: (resume: StructuredResume) => void;
  modelJobs: Job[];
  profile: StudentProfile;
  initial?: WorkspaceSnapshot["jobs"];
};

export function useJobWorkspace({
  resumeText,
  resumeProfile,
  onResumeProfileChange,
  modelJobs,
  profile,
  initial,
}: UseJobWorkspaceOptions) {
  const [selectedJobId, setSelectedJobId] = useState(initial?.selectedJobId ?? "");
  const [customTitle, setCustomTitle] = useState(initial?.customTitle ?? "");
  const [customJdText, setCustomJdText] = useState(initial?.customJdText ?? "");
  const [customJobs, setCustomJobs] = useState<Job[]>(initial?.customJobs ?? []);
  const [jdStatus, setJdStatus] = useState<AsyncStatus>(initial?.customJobs.length ? "ready" : "idle");
  const [jdStep, setJdStep] = useState<JdPipelineStep>(initial?.customJobs.length ? "done" : "idle");
  const [jdMessage, setJdMessage] = useState(initial?.customJobs.length ? "已恢复意向岗位分析" : "");
  const runtime = useAgentRuntimeActions();

  const availableJobs = useMemo(() => {
    if (!resumeText.trim() && !customJobs.length) return [];
    return [...customJobs, ...modelJobs];
  }, [customJobs, modelJobs, resumeText]);

  const rankedJobs = useMemo(
    () =>
      [...availableJobs].sort(
        (left, right) =>
          analyzeMatch(profile, right, resumeText, resumeProfile).total - analyzeMatch(profile, left, resumeText, resumeProfile).total,
      ),
    [availableJobs, profile, resumeProfile, resumeText],
  );

  const selectedJob =
    rankedJobs.find((job) => job.id === selectedJobId) ??
    rankedJobs[0] ??
    EMPTY_JOB;
  const hasAnalysis = rankedJobs.length > 0;
  const matchResult = useMemo(
    () => analyzeMatch(profile, selectedJob, resumeText, resumeProfile),
    [profile, resumeProfile, resumeText, selectedJob],
  );

  const analyzeCustomJob = async () => {
    if (!resumeText.trim()) {
      setJdStatus("error");
      setJdStep("error");
      setJdMessage("请先上传或粘贴简历，再分析意向岗位。");
      return;
    }
    const draftJob = parseCustomJob(customTitle, customJdText);
    if (!draftJob) {
      setJdStatus("error");
      setJdStep("error");
      setJdMessage("请填写岗位名称或目标岗位 JD。");
      return;
    }
    const timelineRunId = runtime.startRun({
      scope: "matching",
      title: `意向岗位评估 · ${customTitle.trim() || draftJob.title}`,
      steps: [
        ...(!resumeProfile
          ? [{
              id: "structure",
              action: "简历画像补全",
              target: "resume-structure",
              status: "running" as const,
              source: "client" as const,
            }]
          : []),
        {
          id: "jd-analysis",
          action: "JD 匹配评估",
          target: "jd-analysis",
          status: resumeProfile ? "running" : "pending",
          source: "client",
        },
      ],
    });
    setJdStatus("loading");
    setJdStep("parse");
    setJdMessage("正在解析意向岗位 JD");

    let activeResumeProfile = resumeProfile;
    if (!activeResumeProfile) {
      const structureResponse = await callArkAgent({
        task: "resume-structure",
        resumeText,
      });
      if (structureResponse.toolTrace?.length) {
        runtime.appendBackendToolTrace(timelineRunId, structureResponse.toolTrace);
      }
      if (!structureResponse.ok || !structureResponse.content) {
        runtime.upsertStep(timelineRunId, {
          id: "structure",
          status: "error",
          detail: structureResponse.error || "简历画像解析失败",
        });
        runtime.finishRun(timelineRunId, "error");
        setJdStatus("error");
        setJdStep("error");
        setJdMessage(structureResponse.error || "简历画像解析失败，无法评估意向岗位。");
        return;
      }
      try {
        activeResumeProfile = parseStructuredResume(structureResponse.content, resumeText);
        onResumeProfileChange(activeResumeProfile);
        runtime.upsertStep(timelineRunId, {
          id: "structure",
          status: "done",
          detail: `抽取技能 ${activeResumeProfile.skills.length} 项`,
        });
      } catch {
        runtime.upsertStep(timelineRunId, {
          id: "structure",
          status: "error",
          detail: "简历画像格式无法解析",
        });
        runtime.finishRun(timelineRunId, "error");
        setJdStatus("error");
        setJdStep("error");
        setJdMessage("简历画像格式无法解析，无法评估意向岗位。");
        return;
      }
    }

    runtime.upsertStep(timelineRunId, {
      id: "jd-analysis",
      status: "running",
    });
    setJdStep("evaluate");
    setJdMessage("正在评估岗位匹配优先级");
    const response = await callArkAgent(
      {
        task: "jd-analysis",
        resumeText,
        resumeProfile: activeResumeProfile,
        jobTitle: customTitle,
        jdText: customJdText,
      },
      { timeoutMs: 45000 },
    );
    if (response.toolTrace?.length) {
      runtime.appendBackendToolTrace(timelineRunId, response.toolTrace);
    }
    if (!response.ok || !response.content) {
      runtime.upsertStep(timelineRunId, {
        id: "jd-analysis",
        status: "error",
        detail: response.error || "意向岗位分析失败",
      });
      runtime.finishRun(timelineRunId, "error");
      setJdStatus("error");
      setJdStep("error");
      setJdMessage(response.error || "意向岗位分析失败。");
      return;
    }

    try {
      const analysis = parseJdAnalysis(response.content);
      setJdStep("links");
      const nextJob: Job = {
        ...draftJob,
        id: `custom-${Date.now()}`,
        title: analysis.title || draftJob.title,
        track: analysis.track || draftJob.track,
        city: analysis.city || draftJob.city,
        level: analysis.level || draftJob.level,
        summary: analysis.summary || draftJob.summary,
        responsibilities: analysis.responsibilities.length
          ? analysis.responsibilities
          : draftJob.responsibilities,
        requirements: analysis.requirements.length
          ? analysis.requirements
          : draftJob.requirements,
        bonus: analysis.bonus.length ? analysis.bonus : draftJob.bonus,
        keywords: analysis.keywords.length ? analysis.keywords : draftJob.keywords,
        priority: analysis.priority,
        applicationLinks: analysis.applicationLinks,
        jdAnalysis: {
          conclusion: analysis.conclusion,
          strengths: analysis.strengths,
          risks: analysis.risks,
          actions: analysis.actions,
        },
      };
      runtime.upsertStep(timelineRunId, {
        id: "jd-analysis",
        status: "done",
        detail: `匹配优先级：${analysis.priority || "已生成评估结论"}`,
      });
      runtime.finishRun(timelineRunId, "done");
      setCustomJobs((current) => [nextJob, ...current]);
      setSelectedJobId(nextJob.id);
      setJdStatus("ready");
      setJdStep("done");
      setJdMessage("意向岗位分析已完成");
    } catch (error) {
      runtime.upsertStep(timelineRunId, {
        id: "jd-analysis",
        status: "error",
        detail: error instanceof Error ? error.message : "结果解析失败",
      });
      runtime.finishRun(timelineRunId, "error");
      setJdStatus("error");
      setJdStep("error");
      setJdMessage(
        error instanceof Error
          ? `意向岗位结果解析失败：${error.message}`
          : "意向岗位结果解析失败。",
      );
    }
  };

  const deleteCustomJob = (jobId: string) => {
    setCustomJobs((current) => current.filter((item) => item.id !== jobId));
    setSelectedJobId((current) => (current === jobId ? "" : current));
  };

  return {
    selectedJob,
    selectedJobId,
    hasAnalysis,
    matchResult,
    rankedJobs,
    customTitle,
    setCustomTitle,
    customJdText,
    setCustomJdText,
    customJobs,
    jdStatus,
    jdStep,
    jdMessage,
    selectJob: setSelectedJobId,
    deleteCustomJob,
    analyzeCustomJob,
  };
}
