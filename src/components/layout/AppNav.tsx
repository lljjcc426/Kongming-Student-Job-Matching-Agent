import type { ReactNode } from "react";
import {
  Bot,
  BriefcaseBusiness,
  ChevronRight,
  FilePenLine,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Sprout,
  UserRound,
  Video,
} from "lucide-react";
import type { ActivePage } from "../../app/types";
import type { AppIdentity } from "../../features/identity/identityClient";
import ProductAvatar from "../brand/ProductAvatar";

const NAV_ITEMS: Array<{ id: ActivePage; label: string; icon: ReactNode }> = [
  { id: "assistant", label: "AI 助手", icon: <Bot size={17} /> },
  { id: "resume", label: "简历工作台", icon: <FilePenLine size={17} /> },
  { id: "jobs", label: "岗位推荐", icon: <BriefcaseBusiness size={17} /> },
  { id: "interview", label: "模拟面试", icon: <Video size={17} /> },
  { id: "growth", label: "成长规划", icon: <Sprout size={17} /> },
];

type WorkspaceSaveState = {
  status: "saved" | "saving" | "error";
  error?: string;
  onRetry: () => void;
};

type AppNavProps = {
  activePage: ActivePage;
  identity: AppIdentity;
  saveState?: WorkspaceSaveState;
  expanded?: boolean;
  onToggleExpand?: () => void;
  onNavigateDone?: () => void;
  onChange: (page: ActivePage) => void;
  onOpenIdentity: () => void;
  onOpenConsole: () => void;
};

/**
 * Primary navigation rail defaulting to pythc/agent-hub's 64px icon-first layout
 * while keeping accessible labels in DOM for screen readers and Playwright matchers.
 */
export default function AppNav({
  activePage,
  identity,
  saveState,
  expanded = false,
  onToggleExpand,
  onNavigateDone,
  onChange,
  onOpenIdentity,
  onOpenConsole,
}: AppNavProps) {
  return (
    <nav className="app-nav" aria-label="页面导航">
      <div className="nav-top-row">
        <button
          type="button"
          className="nav-brand"
          aria-label="孔明职配"
          data-tooltip="孔明职配"
          onClick={() => {
            onChange("assistant");
            onNavigateDone?.();
          }}
        >
          <ProductAvatar compact />
          <span className="brand-meta">
            <span className="brand-name">孔明职配</span>
            <small>学生求职智能工作台</small>
          </span>
        </button>

        {onToggleExpand ? (
          <button
            type="button"
            className="nav-rail-toggle"
            aria-label={expanded ? "收起导航栏" : "展开导航栏"}
            title={expanded ? "收起导航栏" : "展开导航栏"}
            onClick={onToggleExpand}
          >
            {expanded ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
        ) : null}
      </div>

      <div className="nav-list">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activePage === item.id ? "active" : ""}
            aria-label={item.label}
            data-tooltip={item.label}
            onClick={() => {
              onChange(item.id);
              onNavigateDone?.();
            }}
          >
            {item.icon}
            <span className="nav-item-label">{item.label}</span>
            <ChevronRight size={14} className="nav-chevron" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="nav-footer">
        {identity.role === "admin" ? (
          <button
            type="button"
            className="nav-console"
            aria-label="服务控制台"
            data-tooltip="服务控制台"
            onClick={() => {
              onOpenConsole();
              onNavigateDone?.();
            }}
          >
            <LayoutDashboard size={16} />
            <span className="nav-console-label">服务控制台</span>
          </button>
        ) : null}

        <button
          type="button"
          className="nav-identity"
          aria-label={identity.registered ? identity.nickname : "访客体验"}
          data-tooltip={identity.registered ? identity.nickname : "访客体验"}
          onClick={() => {
            onOpenIdentity();
            onNavigateDone?.();
          }}
        >
          <span className="nav-identity-avatar">
            <UserRound size={15} />
          </span>
          <span className="nav-identity-text">
            <strong>{identity.registered ? identity.nickname : "访客体验"}</strong>
            <small>{identity.role === "admin" ? "管理员" : identity.accountKind === "demo" ? "访客空间" : "普通用户"}</small>
          </span>
        </button>

        {saveState ? (
          <aside
            className="workspace-save-state"
            data-status={saveState.status}
            role={saveState.status === "error" ? "alert" : "status"}
            title={
              saveState.status === "error"
                ? saveState.error || "工作区保存失败"
                : saveState.status === "saving"
                  ? "正在保存…"
                  : identity.accountKind === "demo"
                    ? "临时工作区"
                    : "工作区已保存"
            }
          >
            <i className="save-dot" aria-hidden="true" />
            {saveState.status === "error" ? (
              <>
                <span className="save-text-detail">{saveState.error || "工作区保存失败"}</span>
                <button type="button" onClick={saveState.onRetry}>重试保存</button>
              </>
            ) : saveState.status === "saving" ? (
              <span className="save-text-detail">正在保存…</span>
            ) : (
              <span className="save-text-detail">{identity.accountKind === "demo" ? "临时工作区" : "工作区已保存"}</span>
            )}
          </aside>
        ) : null}
      </div>
    </nav>
  );
}
