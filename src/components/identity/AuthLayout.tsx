import { useSyncExternalStore, type ReactNode } from "react";
import ProductAvatar from "../brand/ProductAvatar";
import AuthCoordinationGraphic from "./AuthCoordinationGraphic";

const compactQuery = typeof window !== "undefined"
  ? window.matchMedia("(orientation: portrait), (max-width: 860px)")
  : null;

function subscribeCompact(notify: () => void) {
  if (!compactQuery) return () => undefined;
  compactQuery.addEventListener("change", notify);
  return () => compactQuery.removeEventListener("change", notify);
}

/** 50/50 split Porcelain auth shell matching pythc/agent-hub. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const compact = useSyncExternalStore(
    subscribeCompact,
    () => compactQuery?.matches ?? false,
    () => false,
  );

  return (
    <main className="auth-page auth-shell">
      {!compact ? (
        <section className="auth-showcase" aria-label="产品协同能力">
          <a className="auth-brand" href="/" aria-label="孔明职配">
            <ProductAvatar />
            <div className="auth-brand-text">
              <strong>孔明职配</strong>
              <span>Kongming Career Workspace</span>
            </div>
          </a>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div className="auth-hero-copy">
              <h1>面向高校求职的点对点智能工作台</h1>
              <p>从原件校对与 LaTeX 工程编译，到真实岗位 RAG 适配诊断与语音模拟面试，让每次投递都有清晰依据。</p>
            </div>
            <AuthCoordinationGraphic />
          </div>

          <p style={{ margin: 0, fontSize: 12, color: "var(--lg-ink-muted)" }}>
            Light Solid Porcelain Workspace · 支持访客免注册体验
          </p>
        </section>
      ) : null}

      <section className="auth-form-pane">
        <div className="auth-form-wrap">
          {compact ? (
            <div className="portrait-brand">
              <ProductAvatar compact />
              <div>
                <strong>孔明职配</strong>
                <small>学生求职智能工作台</small>
              </div>
            </div>
          ) : null}
          {children}
        </div>
      </section>
    </main>
  );
}
