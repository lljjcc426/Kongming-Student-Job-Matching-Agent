import { useEffect, useMemo, useRef, useState } from "react";
import type { PipelineStep } from "../../app/types";
import { callArkAgent } from "../../arkClient";
import type { Job } from "../../data";
import { searchJobKnowledge } from "../../jobKnowledgeClient";
import type { MatchResult } from "../../matchEngine";
import {
  parseModelJobs,
  parseStructuredResume,
  profileFromStructuredResume,
  type StructuredResume,
} from "../../modelParsers";
import type { OcrDocument } from "../../ocrTypes";
import {
  buildJobDiscoveryAgents,
  superviseRecommendedJobs,
} from "../jobs/recommendationSupervisor";
import {
  buildJobKnowledgeQueries,
  jobsFromKnowledgeResponse,
} from "../jobs/jobKnowledgeAdapter";
import {
  processImageResume,
  processPdfResume,
  type ResumeDocumentProcessingResult,
} from "./documentProcessing";
import { MAX_RESUME_UPLOAD_BYTES } from "./fileProcessing";
import type { OriginalResumePreview } from "./types";
import type { WorkspaceSnapshot } from "../workspace/workspaceClient";
import { useAgentRuntimeActions } from "../runtime/useAgentRuntimeTimeline";

type RunMatchAnalysisOptions = {
  selectedJob: Job;
  matchResult: MatchResult;
  hasAnalysis: boolean;
};

type ResumeUploadContext = {
  jdText?: string;
};

const INITIAL_UPLOAD_MESSAGE = "支持 DOCX、PDF、图片及 TXT/Markdown，单个文件不超过 8MB；旧版 DOC 请先转换。";

const textFromResumeFields = (resume: StructuredResume) => {
  const hasSummaryInBasic = resume.basicInfo.some((line) => /^(个人简介|个人总结|自我评价|简介)\s*[:：]/.test(line));
  const summaryLines = resume.summary && !hasSummaryInBasic ? [resume.summary] : [];
  const sections: Array<[string, string[]]> = [
    ["基础信息", resume.basicInfo],
    ["个人总结", summaryLines],
    ["教育经历", resume.education],
    ["实习经历", resume.internships],
    ["项目经历", resume.projects],
    ["校园经历", resume.campus],
    ["竞赛", resume.competitions],
    ["证书", resume.certificates],
    ["语言能力", resume.languages],
    ["专业技能", resume.skills],
    ["荣誉", resume.honors],
    ["社交账号", resume.socialAccounts],
  ];
  return sections.filter(([, items]) => items.length)
    .map(([title, items]) => `${title}\n${items.join("\n")}`).join("\n\n");
};

export function useResumeProcessing(initial?: WorkspaceSnapshot["resume"]) {
  const [resumeText, setResumeText] = useState(initial?.text ?? "");
  const [originalResumeText, setOriginalResumeText] = useState(initial?.originalText ?? "");
  const [originalResumePreview, setOriginalResumePreview] = useState<OriginalResumePreview>(initial?.original ?? {
    kind: "text",
    name: "",
  });
  const [resumeOcrDocument, setResumeOcrDocument] = useState<OcrDocument | null>(null);
  const [structuredResume, setStructuredResume] = useState<StructuredResume | null>(initial?.structured ?? null);
  const [modelJobs, setModelJobs] = useState<Job[]>(initial?.modelJobs ?? []);
  const [modelInsight, setModelInsight] = useState(initial?.insight ?? "");
  const [modelStatus, setModelStatus] = useState<"idle" | "loading" | "ready" | "error">(initial?.structured ? "ready" : "idle");
  const [documentStatus, setDocumentStatus] = useState<"idle" | "loading" | "ready" | "error">(initial?.text ? "ready" : "idle");
  const [modelMessage, setModelMessage] = useState(initial?.text ? "已恢复上次工作区" : "");
  const [pipelineStep, setPipelineStep] = useState<PipelineStep>(initial?.modelJobs.length ? "done" : "idle");
  const [uploadMessage, setUploadMessage] = useState(initial?.text
    ? initial.original.kind !== "text" ? "已恢复简历文字；查看原文件预览需重新上传。" : "已恢复上次简历。"
    : INITIAL_UPLOAD_MESSAGE);
  const [resumeSource, setResumeSource] = useState(initial?.source ?? "等待上传");
  const pipelineRunRef = useRef(0);
  const timelineRunRef = useRef<Record<number, string>>({});
  const runtime = useAgentRuntimeActions();
  const activeProfile = useMemo(
    () => profileFromStructuredResume(structuredResume, resumeText),
    [resumeText, structuredResume],
  );

  useEffect(() => {
    return () => {
      if (originalResumePreview.url) {
        URL.revokeObjectURL(originalResumePreview.url);
      }
    };
  }, [originalResumePreview.url]);

  const rememberOriginalResume = (file: File) => {
    setResumeOcrDocument(null);
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (isPdf || file.type.startsWith("image/")) {
      setOriginalResumePreview({
        kind: isPdf ? "pdf" : "image",
        name: file.name,
        url: URL.createObjectURL(file),
      });
      return;
    }

    setOriginalResumePreview({ kind: "text", name: file.name });
  };

  const updateResumeFields = (resume: StructuredResume) => {
    pipelineRunRef.current += 1;
    const text = textFromResumeFields(resume);
    setStructuredResume(resume);
    setResumeText(text);
    setModelInsight("");
    setModelStatus(text && modelJobs.length ? "ready" : "idle");
    setPipelineStep(modelJobs.length ? "done" : "idle");
    setDocumentStatus(text ? "ready" : "idle");
    setModelMessage("简历字段已更新，可重新生成岗位推荐或分析意向岗位。");
    setUploadMessage("简历字段已更新，可重新生成岗位推荐或分析意向岗位。");
    if (!originalResumePreview.name) setResumeSource("手动填写");
  };

  const replaceResumeText = (rawText: string, options: { sourceLabel?: string } = {}) => {
    pipelineRunRef.current += 1;
    setResumeText(rawText);
    setOriginalResumeText(rawText);
    setModelInsight("");
    setDocumentStatus(rawText.trim() ? "ready" : "idle");
    if (options.sourceLabel) {
      setResumeSource(options.sourceLabel);
      setOriginalResumePreview({ kind: "text", name: options.sourceLabel });
    }
    setUploadMessage(rawText.trim() ? "简历原文已更新。" : INITIAL_UPLOAD_MESSAGE);
  };

  const ensureResumeRun = (runId: number, title: string) => {
    if (timelineRunRef.current[runId]) return timelineRunRef.current[runId];
    const timelineRunId = runtime.startRun({
      scope: "resume",
      title,
    });
    timelineRunRef.current[runId] = timelineRunId;
    return timelineRunId;
  };

  const submitPastedResume = (rawText: string, context: ResumeUploadContext & { sourceLabel?: string } = {}) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const runId = pipelineRunRef.current + 1;
    pipelineRunRef.current = runId;
    const timelineRunId = runtime.startRun({
      scope: "resume",
      title: `粘贴简历分析 · ${context.sourceLabel || "直接粘贴"}`,
      steps: [
        {
          id: "intake",
          action: "文本载入",
          target: `${trimmed.length} 字`,
          status: "done",
          source: "client",
          detail: "已载入简历原文，启动画像与岗位推荐",
        },
      ],
    });
    timelineRunRef.current[runId] = timelineRunId;
    setResumeOcrDocument(null);
    setOriginalResumePreview({ kind: "text", name: context.sourceLabel || "粘贴简历文本" });
    setResumeText(trimmed);
    setOriginalResumeText(trimmed);
    setDocumentStatus("ready");
    setResumeSource(context.sourceLabel || "粘贴简历原文");
    setUploadMessage(`已载入粘贴简历，共 ${trimmed.length} 字。正在生成画像与岗位推荐。`);
    void runModelPipeline(trimmed, context.jdText ?? "", runId);
  };

  const runJobRecommendations = async (
    nextResumeText: string,
    nextResume: StructuredResume,
    recommendationJdText: string,
    runId: number,
  ) => {
    if (runId !== pipelineRunRef.current) return;
    const timelineRunId = ensureResumeRun(runId, "岗位知识库检索与推荐");
    runtime.upsertStep(timelineRunId, {
      id: "knowledge",
      action: "知识库检索",
      target: "studentOnly · topK=30",
      status: "running",
      source: "client",
    });
    setPipelineStep("jobs");
    setModelMessage("正在从职业知识库检索真实岗位");
    const knowledgeQueries = buildJobKnowledgeQueries(
      nextResume,
      nextResumeText,
      recommendationJdText,
    );
    const knowledgeResponse = await searchJobKnowledge(
      knowledgeQueries[0] || nextResumeText,
      {
        topK: 30,
        queries: knowledgeQueries.slice(1),
        filters: { studentOnly: true },
        timeoutMs: 180_000,
      },
    );
    if (runId !== pipelineRunRef.current) return;
    const recommendationProfile = profileFromStructuredResume(
      nextResume,
      nextResumeText,
    );
    const knowledgeJobs = superviseRecommendedJobs(
      jobsFromKnowledgeResponse(knowledgeResponse, 30),
      {
        profile: recommendationProfile,
        resumeText: nextResumeText,
        limit: 6,
      },
    );
    if (knowledgeJobs.length) {
      runtime.upsertStep(timelineRunId, {
        id: "knowledge",
        status: "done",
        detail: `筛选 ${knowledgeJobs.length} 个真实岗位`,
      });
      runtime.finishRun(timelineRunId, "done");
      setModelJobs(knowledgeJobs);
      setModelStatus("ready");
      setPipelineStep("done");
      setModelMessage(
        `已从职业知识库检索并筛选 ${knowledgeJobs.length} 个真实岗位，岗位详情来自官方招聘页面`,
      );
      setUploadMessage(`简历文档已就绪，画像和 ${knowledgeJobs.length} 个岗位推荐已更新。`);
      return;
    }

    runtime.upsertStep(timelineRunId, {
      id: "knowledge",
      status: "done",
      detail: "知识库暂无直达结果，回退模型多方向推荐",
    });
    setModelMessage("职业知识库暂不可用，正在回退到模型岗位方向推荐");
    const agents = buildJobDiscoveryAgents(nextResume);
    for (const [idx, agent] of agents.entries()) {
      runtime.upsertStep(timelineRunId, {
        id: `job-agent-${idx}`,
        action: "模型岗位发现",
        target: agent.focus,
        status: "running",
        source: "client",
        parallelGroup: "job-agents",
      });
    }
    const responses = await Promise.allSettled(
      agents.map(async (agent, idx) => {
        const res = await callArkAgent(
          {
            task: "job-recommendations",
            resumeText: nextResumeText,
            resumeProfile: nextResume,
            jdText: recommendationJdText,
            agentFocus: agent.focus,
            jobCount: agent.jobCount,
          },
          { timeoutMs: 38000 },
        );
        if (runId === pipelineRunRef.current) {
          if (res.toolTrace?.length) runtime.appendBackendToolTrace(timelineRunId, res.toolTrace);
          runtime.upsertStep(timelineRunId, {
            id: `job-agent-${idx}`,
            status: res.ok && res.content ? "done" : "error",
            detail: res.ok ? `返回 ${agent.focus} 候选方向` : res.error || "子任务失败",
          });
        }
        return res;
      }),
    );
    if (runId !== pipelineRunRef.current) return;
    const parsedJobs = superviseRecommendedJobs(
      responses.flatMap((response) => {
        if (response.status !== "fulfilled" || !response.value.ok || !response.value.content) return [];
        try {
          return parseModelJobs(response.value.content);
        } catch {
          return [];
        }
      }),
      {
        profile: recommendationProfile,
        resumeText: nextResumeText,
        limit: 6,
      },
    );

    if (!parsedJobs.length) {
      runtime.finishRun(timelineRunId, "error");
      setModelStatus("error");
      setPipelineStep("error");
      setModelMessage("岗位推荐子任务均未返回有效结果，请补充简历信息后重试。");
      return;
    }

    runtime.finishRun(timelineRunId, "done");
    setModelJobs(parsedJobs);
    setModelStatus("ready");
    setPipelineStep("done");
    setModelMessage(`已生成 ${parsedJobs.length} 个岗位方向建议；当前结果未连接职业知识库`);
    setUploadMessage(`简历文档已就绪，画像和 ${parsedJobs.length} 个岗位方向已更新。`);
  };

  const runModelPipeline = async (nextResumeText: string, recommendationJdText: string, runId: number) => {
    if (!nextResumeText.trim()) return;
    if (runId !== pipelineRunRef.current) return;
    const timelineRunId = ensureResumeRun(runId, "简历画像抽取与岗位推荐");
    runtime.upsertStep(timelineRunId, {
      id: "structure",
      action: "结构化抽取",
      target: "resume-structure",
      status: "running",
      source: "client",
    });
    setModelStatus("loading");
    setPipelineStep("structure");
    setModelMessage("正在调用模型解析简历并生成岗位推荐");
    setStructuredResume(null);
    setModelJobs([]);

    const structureResponse = await callArkAgent({ task: "resume-structure", resumeText: nextResumeText });
    if (runId !== pipelineRunRef.current) return;
    if (structureResponse.toolTrace?.length) {
      runtime.appendBackendToolTrace(timelineRunId, structureResponse.toolTrace);
    }
    if (!structureResponse.ok || !structureResponse.content) {
      runtime.upsertStep(timelineRunId, {
        id: "structure",
        status: "error",
        detail: structureResponse.error || "模型简历解析失败",
      });
      runtime.finishRun(timelineRunId, "error");
      setModelStatus("error");
      setPipelineStep("error");
      setModelMessage(structureResponse.error || "模型简历解析失败。");
      setUploadMessage("简历文档已可查看，但画像解析未完成，可稍后重新上传或重试。");
      return;
    }

    try {
      const parsedResume = parseStructuredResume(structureResponse.content, nextResumeText);
      runtime.upsertStep(timelineRunId, {
        id: "structure",
        status: "done",
        detail: `抽取技能 ${parsedResume.skills.length} 项 · 经历 ${parsedResume.internships.length + parsedResume.projects.length} 段`,
      });
      setStructuredResume(parsedResume);
      await runJobRecommendations(nextResumeText, parsedResume, recommendationJdText, runId);
    } catch (error) {
      if (runId !== pipelineRunRef.current) return;
      runtime.upsertStep(timelineRunId, {
        id: "structure",
        status: "error",
        detail: error instanceof Error ? error.message : "结构化格式解析失败",
      });
      runtime.finishRun(timelineRunId, "error");
      setModelStatus("error");
      setPipelineStep("error");
      setModelMessage(error instanceof Error ? `模型返回格式无法解析：${error.message}` : "模型返回格式无法解析。");
      setUploadMessage("简历文档已可查看，但结构化画像格式异常，可稍后重试。");
    }
  };

  const applyDocumentResult = async (
    result: ResumeDocumentProcessingResult,
    recommendationJdText: string,
    runId: number,
  ) => {
    if (runId !== pipelineRunRef.current) return;
    if (result.ocrDocument) setResumeOcrDocument(result.ocrDocument);
    setModelMessage(result.modelMessage);
    setUploadMessage(result.uploadMessage);
    if (result.source) setResumeSource(result.source);

    const timelineRunId = timelineRunRef.current[runId];
    if (!result.ok) {
      if (timelineRunId) {
        runtime.upsertStep(timelineRunId, {
          id: "intake",
          status: "error",
          detail: result.modelMessage || result.uploadMessage,
        });
        runtime.finishRun(timelineRunId, "error");
      }
      setDocumentStatus("error");
      setModelStatus("error");
      setPipelineStep("error");
      return;
    }

    if (timelineRunId) {
      runtime.upsertStep(timelineRunId, {
        id: "intake",
        status: "done",
        detail: `提取 ${result.text.length} 字`,
      });
    }
    setResumeText(result.text);
    setOriginalResumeText(result.text);
    if (result.insight) setModelInsight(result.insight);
    setDocumentStatus("ready");
    setUploadMessage(`${result.uploadMessage} 文档已可查看，正在后台生成画像和岗位推荐。`);
    void runModelPipeline(result.text, recommendationJdText, runId);
  };

  const handleImageUpload = async (file: File, recommendationJdText: string, runId: number) => {
    setModelStatus("loading");
    setDocumentStatus("loading");
    setPipelineStep("intake");
    setModelMessage("正在使用本地 OCR 识别图片简历");
    const result = await processImageResume(file, setModelMessage);
    await applyDocumentResult(result, recommendationJdText, runId);
  };

  const handlePdfUpload = async (file: File, recommendationJdText: string, runId: number) => {
    setModelStatus("loading");
    setDocumentStatus("loading");
    setPipelineStep("intake");
    setModelMessage("正在解析 PDF 简历");
    const result = await processPdfResume(file, setModelMessage);
    await applyDocumentResult(result, recommendationJdText, runId);
  };

  const uploadResume = async (file?: File, context: ResumeUploadContext = {}) => {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isDocx = file.name.toLowerCase().endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const isText = file.type.startsWith("text/") || /\.(txt|md|text)$/i.test(file.name);
    if (file.name.toLowerCase().endsWith(".doc") || (!isImage && !isPdf && !isText && !isDocx)) {
      const message = "暂不支持此文件格式；旧版 DOC 请另存为 DOCX、PDF 或 TXT 后上传。";
      setModelStatus("error");
      setPipelineStep("error");
      setModelMessage(message);
      setUploadMessage(message);
      return;
    }
    const runId = pipelineRunRef.current + 1;
    pipelineRunRef.current = runId;
    if (file.size > MAX_RESUME_UPLOAD_BYTES) {
      setDocumentStatus("error");
      setModelStatus("error");
      setPipelineStep("error");
      setModelMessage("文件超过 8MB，请压缩或精简后再上传。");
      setUploadMessage("文件超过 8MB，请压缩后重新上传。");
      return;
    }
    timelineRunRef.current[runId] = runtime.startRun({
      scope: "resume",
      title: `简历上传与解析 · ${file.name}`,
      steps: [
        {
          id: "intake",
          action: isImage ? "图片 OCR 识别" : isPdf ? "PDF 文本解析" : isDocx ? "DOCX 读取" : "文本读取",
          target: file.name,
          status: "running",
          source: "client",
        },
      ],
    });
    setUploadMessage(`正在读取 ${file.name}…`);
    setDocumentStatus("loading");
    rememberOriginalResume(file);
    const recommendationJdText = context.jdText ?? "";

    if (isImage) {
      await handleImageUpload(file, recommendationJdText, runId);
      return;
    }
    if (isPdf) {
      await handlePdfUpload(file, recommendationJdText, runId);
      return;
    }

    try {
      let text: string;
      if (isDocx) {
        const { default: mammoth } = await import("mammoth");
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value.trim();
      } else {
        text = await file.text();
      }
      if (runId !== pipelineRunRef.current) return;
      if (!text.trim()) throw new Error("文档中没有可读取的文字，请检查内容或转换为 PDF 后上传。");
      runtime.upsertStep(timelineRunRef.current[runId], {
        id: "intake",
        status: "done",
        detail: `提取 ${text.trim().length} 字`,
      });
      setResumeText(text);
      setOriginalResumeText(text);
      setDocumentStatus("ready");
      setUploadMessage(`已读取 ${file.name}，共 ${text.trim().length} 字。文档已可查看，正在后台生成画像和岗位推荐。`);
      setResumeSource(isDocx ? "DOCX 文本提取" : "文本文件读取");
      void runModelPipeline(text, recommendationJdText, runId);
    } catch (error) {
      if (runId !== pipelineRunRef.current) return;
      setDocumentStatus("error");
      setModelStatus("error");
      setPipelineStep("error");
      const message = isDocx
        ? `未能读取 ${file.name}，请确认文件是有效的 DOCX 文档，并包含文字。`
        : error instanceof Error ? error.message : `未能读取 ${file.name}，请检查文件格式后重试。`;
      runtime.upsertStep(timelineRunRef.current[runId], {
        id: "intake",
        status: "error",
        detail: message,
      });
      runtime.finishRun(timelineRunRef.current[runId], "error");
      setModelMessage(message);
      setUploadMessage(message);
    }
  };

  const generateRecommendations = async (context: ResumeUploadContext = {}) => {
    if (!resumeText.trim()) return;
    const runId = ++pipelineRunRef.current;
    setModelStatus("loading");
    setModelJobs([]);
    setModelInsight("");
    if (structuredResume) {
      await runJobRecommendations(resumeText, structuredResume, context.jdText ?? "", runId);
    } else {
      await runModelPipeline(resumeText, context.jdText ?? "", runId);
    }
  };

  const runMatchAnalysis = async ({
    selectedJob,
    matchResult,
    hasAnalysis,
  }: RunMatchAnalysisOptions) => {
    if (!resumeText.trim() || !hasAnalysis) {
      setModelStatus("error");
      setModelMessage("请先完成模型简历解析和岗位推荐，再进行模型增强分析。");
      return;
    }
    const runId = ++pipelineRunRef.current;
    const matchTimelineRun = runtime.startRun({
      scope: "matching",
      title: `模型增强分析 · ${selectedJob.title}`,
      steps: [
        {
          id: "match-analysis",
          action: "深度人岗评估",
          target: "match-analysis",
          status: "running",
          source: "client",
        },
      ],
    });
    setModelStatus("loading");
    setPipelineStep("analysis");
    setModelMessage("正在调用模型生成增强分析");
    const response = await callArkAgent({
      task: "match-analysis",
      resumeText,
      selectedJob,
      matchResult,
    });
    if (runId !== pipelineRunRef.current) return;
    if (response.toolTrace?.length) {
      runtime.appendBackendToolTrace(matchTimelineRun, response.toolTrace);
    }

    if (response.ok && response.content) {
      runtime.upsertStep(matchTimelineRun, {
        id: "match-analysis",
        status: "done",
        detail: "已完成深度岗位适配建议",
      });
      runtime.finishRun(matchTimelineRun, "done");
      setModelInsight(response.content);
      setModelStatus("ready");
      setPipelineStep("done");
      setModelMessage("已完成增强分析");
      return;
    }

    runtime.upsertStep(matchTimelineRun, {
      id: "match-analysis",
      status: "error",
      detail: response.error || "模型增强分析失败",
    });
    runtime.finishRun(matchTimelineRun, "error");
    setModelStatus("error");
    setPipelineStep("error");
    setModelMessage(response.error || "模型增强分析失败，请检查运行环境。");
  };

  return {
    resumeText,
    originalResumeText: originalResumeText || resumeText,
    originalResumePreview,
    resumeOcrDocument,
    structuredResume,
    setStructuredResume,
    updateResumeFields,
    activeProfile,
    modelJobs,
    modelInsight,
    modelStatus,
    documentStatus,
    modelMessage,
    pipelineStep,
    uploadMessage,
    resumeSource,
    hasResume: resumeText.trim().length > 0,
    uploadResume,
    submitPastedResume,
    replaceResumeText,
    generateRecommendations,
    runMatchAnalysis,
  };
}
