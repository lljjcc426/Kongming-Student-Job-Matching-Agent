import type { ReactNode } from "react";
import {
  Bot,
  BriefcaseBusiness,
  ChevronRight,
  FilePenLine,
  LayoutDashboard,
  Sprout,
  UserRound,
  Video,
} from "lucide-react";
import type { ActivePage } from "../../app/types";
import type { AppIdentity } from "../../features/identity/identityClient";
import ProductAvatar from "../brand/ProductAvatar";

const NAV_ITEMS: Array<{ id: ActivePage; label: string; icon: ReactNode }> = [
  { id: "resume", label: "简历工作台", icon: <FilePenLine size={16} /> },
  { id: "jobs", label: "岗位推荐", icon: <BriefcaseBusiness size={16} /> },
  { id: "interview", label: "模拟面试", icon: <Video size={16} /> },
  { id: "growth", label: "成长规划", icon: <Sprout size={16} /> },
  { id: "assistant", label: "AI 助手", icon: <Bot size={16} /> },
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
  onChange: (page: ActivePage) => void;
  onOpenIdentity: () => void;
  onOpenConsole: () => void;
};

export default function AppNav({
  activePage,
  identity,
  saveState,
  onChange,
  onOpenIdentity,
  onOpenConsole,
}: AppNavProps) {
  return (
    <nav className="lg-glass app-nav" aria-label="页面导航">
      <button type="button" className="nav-brand" onClick={() => onChange("resume")}>
        <ProductAvatar compact />
        <span className="brand-name">孔明职配</span>
        <small>学生求职智能工作台</small>
      </button>

      <div className="nav-list">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activePage === item.id ? "active" : ""}
            onClick={() => onChange(item.id)}
          >
            {item.icon}
            <span className="nav-item-label">{item.label}</span>
            <ChevronRight size={14} className="nav-chevron" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="nav-footer">
        {identity.role === "admin" ? (
          <button type="button" className="nav-console" onClick={onOpenConsole}>
            <LayoutDashboard size={15} />
            <span>服务控制台</span>
          </button>
        ) : null}

        <button type="button" className="nav-identity" onClick={onOpenIdentity}>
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
          >
            <i className="save-dot" aria-hidden="true" />
            {saveState.status === "error" ? (
              <>
                <span>{saveState.error || "工作区保存失败"}</span>
                <button type="button" onClick={saveState.onRetry}>重试保存</button>
              </>
            ) : saveState.status === "saving" ? (
              <span>正在保存…</span>
            ) : (
              <span>{identity.accountKind === "demo" ? "临时工作区" : "工作区已保存"}</span>
            )}
          </aside>
        ) : null}
      </div>
    </nav>
  );
}
