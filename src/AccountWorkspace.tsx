import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import AppNav from "./components/layout/AppNav";
import WorkbenchShell from "./components/layout/WorkbenchShell";
import PageLoadingFallback from "./components/shared/PageLoadingFallback";
import type { ActivePage } from "./app/types";
import { useCareerChat } from "./features/assistant/useCareerChat";
import { useJobWorkspace } from "./features/jobs/useJobWorkspace";
import { useMatchInsights } from "./features/matching/useMatchInsights";
import { useResumeProcessing } from "./features/resume/useResumeProcessing";
import { useGrowthPlan } from "./features/growth/useGrowthPlan";
import type { AppIdentity } from "./features/identity/identityClient";
import { loadWorkspace, type WorkspaceSnapshot } from "./features/workspace/workspaceClient";
import { useWorkspacePersistence } from "./features/workspace/useWorkspacePersistence";
import ResumeStudioPage from "./pages/ResumeStudioPage";
import { AgentRuntimeProvider } from "./features/runtime/useAgentRuntimeTimeline";
import { KCompanionProvider } from "./features/companion/kCompanionSkins";
import { GlassButton } from "./components/lumina/GlassPrimitives";

const AIAssistantPage = lazy(() => import("./pages/AIAssistantPage"));
const InterviewPage = lazy(() => import("./pages/InterviewPage"));
const MatchingWorkspacePage = lazy(() => import("./pages/MatchingWorkspacePage"));
const GrowthPlanPage = lazy(() => import("./pages/GrowthPlanPage"));

type WorkspaceProps = {
  identity: AppIdentity;
  onOpenIdentity: () => void;
  onOpenConsole: () => void;
  onRegisterFlush: (flush: (() => Promise<boolean>) | null) => void;
};

export default function AccountWorkspace(props: WorkspaceProps) {
  const [loaded, setLoaded] = useState<{ snapshot: WorkspaceSnapshot | null } | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [revision, setRevision] = useState(0);
  const [entryPage, setEntryPage] = useState<ActivePage>("assistant");

  useEffect(() => {
    let active = true;
    setError("");
    void loadWorkspace(props.identity.userId)
      .then((snapshot) => {
        if (active) setLoaded({ snapshot });
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "工作区读取失败。");
      });
    return () => {
      active = false;
    };
  }, [props.identity.userId, retry]);

  if (error) {
    return (
      <main className="console-denied">
        <h1>工作区暂时无法读取</h1>
        <p>{error}</p>
        <GlassButton tone="primary" size="md" onClick={() => setRetry((value) => value + 1)}>
          重新读取
        </GlassButton>
      </main>
    );
  }
  if (!loaded) return <PageLoadingFallback />;

  return (
    <KCompanionProvider userId={props.identity.userId}>
      <AgentRuntimeProvider key={`${props.identity.userId}-${revision}`}>
        <Workspace
          {...props}
          key={revision}
          initialWorkspace={loaded.snapshot}
          initialPage={entryPage}
          onClearWorkspace={(page) => {
            setLoaded({ snapshot: null });
            setEntryPage(page);
            setRevision((value) => value + 1);
          }}
        />
      </AgentRuntimeProvider>
    </KCompanionProvider>
  );
}

function Workspace({
  identity,
  onOpenIdentity,
  onOpenConsole,
  onRegisterFlush,
  initialWorkspace,
  initialPage,
  onClearWorkspace,
}: WorkspaceProps & {
  initialWorkspace: WorkspaceSnapshot | null;
  initialPage: ActivePage;
  onClearWorkspace: (page: ActivePage) => void;
}) {
  const [activePage, setActivePage] = useState<ActivePage>(initialPage);
  const {
    resumeText,
    originalResumeText,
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
    hasResume,
    uploadResume,
    submitPastedResume,
    replaceResumeText,
    generateRecommendations,
    runMatchAnalysis,
  } = useResumeProcessing(initialWorkspace?.resume);

  const {
    selectedJob,
    selectedJobId,
    hasAnalysis,
    matchResult: result,
    rankedJobs,
    customTitle,
    setCustomTitle,
    customJdText,
    setCustomJdText,
    customJobs,
    jdStatus,
    jdStep,
    jdMessage,
    selectJob,
    deleteCustomJob,
    analyzeCustomJob,
  } = useJobWorkspace({
    resumeText,
    resumeProfile: structuredResume,
    onResumeProfileChange: setStructuredResume,
    modelJobs,
    profile: activeProfile,
    initial: initialWorkspace?.jobs,
  });

  const snapshot = useMemo<WorkspaceSnapshot>(() => ({
    version: 1,
    resume: {
      text: resumeText,
      originalText: originalResumeText,
      structured: structuredResume,
      modelJobs,
      insight: modelInsight,
      source: resumeSource,
      original: { kind: originalResumePreview.kind, name: originalResumePreview.name },
    },
    jobs: { customTitle, customJdText, customJobs, selectedJobId },
  }), [
    resumeText,
    originalResumeText,
    structuredResume,
    modelJobs,
    modelInsight,
    resumeSource,
    originalResumePreview.kind,
    originalResumePreview.name,
    customTitle,
    customJdText,
    customJobs,
    selectedJobId,
  ]);

  const persistence = useWorkspacePersistence(identity.userId, snapshot);
  useEffect(() => {
    onRegisterFlush(persistence.flush);
    return () => onRegisterFlush(null);
  }, [onRegisterFlush, persistence.flush]);

  const {
    optimizedDraft,
    careerOpsEvaluation,
    copyStatus,
    downloadReport,
    copyOptimizedDraft,
  } = useMatchInsights({
    profile: activeProfile,
    selectedJob,
    matchResult: result,
    resumeText,
  });

  const {
    messages: chatMessages,
    input: chatInput,
    setInput: setChatInput,
    status: chatStatus,
    statusMessage: chatMessage,
    speaking: chatSpeaking,
    voiceOutputEnabled: chatVoiceOutputEnabled,
    toggleVoiceOutput: handleToggleChatVoiceOutput,
    bodyRef: chatBodyRef,
    memoryStatus,
    memoryCount,
    memoryUpdatedAt,
    feedback: chatFeedback,
    startVoiceInput: handleChatSpeechInput,
    send: handleSendChat,
    clearMemory: handleClearChatMemory,
    submitFeedback: handleChatFeedback,
  } = useCareerChat({
    userId: identity.userId,
    resumeText,
    resumeProfile: structuredResume,
    selectedJob,
    matchResult: result,
    hasAnalysis,
  });

  const growth = useGrowthPlan({
    userId: identity.userId,
    profile: activeProfile,
    job: selectedJob,
    matchResult: result,
    hasAnalysis,
  });

  const applySummaryDraft = () => {
    if (!structuredResume) return;
    const basicInfo = structuredResume.basicInfo.filter((item) => !/^(个人简介|个人总结|自我评价|简介)\s*[:：]/.test(item));
    updateResumeFields({
      ...structuredResume,
      summary: optimizedDraft.summary,
      basicInfo: [...basicInfo, `个人总结：${optimizedDraft.summary}`],
    });
  };

  const pageTitles: Record<ActivePage, { title: string; subtitle?: string }> = {
    resume: { title: "简历工作台", subtitle: hasAnalysis ? selectedJob.title : undefined },
    jobs: { title: "岗位推荐", subtitle: hasAnalysis ? selectedJob.title : undefined },
    interview: { title: "模拟面试", subtitle: hasAnalysis ? selectedJob.title : undefined },
    growth: { title: "成长规划", subtitle: growth.plan ? growth.plan.targetJobTitle : undefined },
    assistant: { title: "AI 助手" },
  };
  const currentHeader = pageTitles[activePage];

  return (
    <WorkbenchShell
      nav={({ expanded, toggleExpanded, closeMobileNav }) => (
        <AppNav
          activePage={activePage}
          identity={identity}
          saveState={{ status: persistence.status, error: persistence.error, onRetry: persistence.retry }}
          expanded={expanded}
          onToggleExpand={toggleExpanded}
          onNavigateDone={closeMobileNav}
          onChange={setActivePage}
          onOpenIdentity={onOpenIdentity}
          onOpenConsole={onOpenConsole}
        />
      )}
      header={{
        rootLabel: "孔明职配",
        title: currentHeader.title,
        subtitle: currentHeader.subtitle,
      }}
    >
      <div className="workspace-main-viewport" style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Suspense fallback={<PageLoadingFallback />}>
          {activePage === "resume" ? (
            <ResumeStudioPage
              userId={identity.userId}
              original={originalResumePreview}
              originalText={originalResumeText}
              ocrDocument={resumeOcrDocument}
              resume={structuredResume}
              resumeText={resumeText}
              hasResume={hasResume}
              resumeSource={resumeSource}
              modelStatus={modelStatus}
              modelMessage={modelMessage}
              pipelineStep={pipelineStep}
              uploadMessage={uploadMessage}
              isUploading={documentStatus === "loading"}
              isGenerating={modelStatus === "loading"}
              rankedJobs={rankedJobs}
              selectedJob={selectedJob}
              matchResult={result}
              optimizedDraft={optimizedDraft}
              copyStatus={copyStatus}
              onChange={updateResumeFields}
              onUpload={(file) => uploadResume(file, { jdText: customJdText })}
              onGenerateRecommendations={() => void generateRecommendations({ jdText: customJdText })}
              onSelectJob={selectJob}
              onCopyDraft={() => void copyOptimizedDraft()}
              onApplySummary={applySummaryDraft}
              onDownloadReport={downloadReport}
              onOpenJobs={() => setActivePage("jobs")}
            />
          ) : null}

          {activePage === "jobs" ? (
            <MatchingWorkspacePage
              resume={{
                hasResume,
                source: resumeSource,
                status: modelStatus,
                step: pipelineStep,
                text: resumeText,
                structured: structuredResume,
              }}
              jd={{
                title: customTitle,
                text: customJdText,
                status: jdStatus,
                step: jdStep,
                message: jdMessage,
                customJobs,
                onTitleChange: setCustomTitle,
                onTextChange: setCustomJdText,
                onAnalyze: () => void analyzeCustomJob(),
                onSelect: selectJob,
                onDelete: deleteCustomJob,
              }}
              match={{
                hasAnalysis,
                profile: activeProfile,
                rankedJobs,
                selectedJob,
                result,
                careerOps: careerOpsEvaluation,
                optimizedDraft,
              }}
              insight={{
                modelStatus,
                modelMessage,
                modelInsight,
                copyStatus,
                onDownloadReport: downloadReport,
                onRunModelAnalysis: () => void runMatchAnalysis({ selectedJob, matchResult: result, hasAnalysis }),
                onCopyDraft: () => void copyOptimizedDraft(),
                onApplySummary: applySummaryDraft,
              }}
              onBackToResume={() => setActivePage("resume")}
            />
          ) : null}

          {activePage === "assistant" ? (
            <section className="assistant-panel">
              <AIAssistantPage
                userId={identity.userId}
                messages={chatMessages}
                input={chatInput}
                status={chatStatus}
                statusMessage={chatStatus === "loading" ? "正在生成回复" : chatStatus === "listening" ? "正在收听" : chatMessage}
                speaking={chatSpeaking}
                voiceOutputEnabled={chatVoiceOutputEnabled}
                onToggleVoiceOutput={handleToggleChatVoiceOutput}
                bodyRef={chatBodyRef}
                memoryStatus={memoryStatus}
                memoryCount={memoryCount}
                memoryUpdatedAt={memoryUpdatedAt}
                feedback={chatFeedback}
                resumeText={resumeText}
                structuredResume={structuredResume}
                resumeSourceName={originalResumePreview.name || (hasResume ? resumeSource : "")}
                documentStatus={documentStatus}
                uploadMessage={uploadMessage}
                defaultJobTitle={hasAnalysis ? selectedJob.title : customTitle}
                onUploadResume={(file) => uploadResume(file, { jdText: customJdText })}
                onPasteResume={(text) => submitPastedResume(text, { jdText: customJdText })}
                onReplaceResumeText={(text) => replaceResumeText(text)}
                onInputChange={setChatInput}
                onSend={() => void handleSendChat()}
                onVoiceInput={handleChatSpeechInput}
                onClearMemory={() => {
                  void persistence.flush();
                  void persistence.suspend().then(handleClearChatMemory).then((cleared) => {
                    if (cleared) onClearWorkspace(activePage);
                    else persistence.resume();
                  });
                }}
                onFeedback={handleChatFeedback}
              />
            </section>
          ) : null}

          {activePage === "interview" ? (
            <InterviewPage
              userId={identity.userId}
              job={selectedJob}
              profile={activeProfile}
              resumeText={resumeText}
              hasAnalysis={hasAnalysis}
              onComplete={growth.completeInterview}
              onOpenGrowthPlan={() => setActivePage("growth")}
            />
          ) : null}

          {activePage === "growth" ? (
            <GrowthPlanPage
              plan={growth.plan}
              status={growth.status}
              message={growth.message}
              progress={growth.progress}
              isTargetCurrent={growth.isTargetCurrent}
              onOpenInterview={() => setActivePage("interview")}
              onUpdateTask={growth.updateTask}
              onUpdateTargetDate={growth.updateTargetDate}
              onRegenerate={growth.regenerate}
              onReassess={growth.reassess}
            />
          ) : null}
        </Suspense>
      </div>
    </WorkbenchShell>
  );
}
