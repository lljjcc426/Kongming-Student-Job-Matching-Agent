import { useSyncExternalStore, type ReactNode } from "react";
import ProductAvatar from "../brand/ProductAvatar";
import CardSwapShowcase from "../home/CardSwapShowcase";

const compactQuery = typeof window !== "undefined"
  ? window.matchMedia("(orientation: portrait), (max-width: 860px)")
  : null;

function subscribeCompact(notify: () => void) {
  if (!compactQuery) return () => undefined;
  compactQuery.addEventListener("change", notify);
  return () => compactQuery.removeEventListener("change", notify);
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const compact = useSyncExternalStore(
    subscribeCompact,
    () => compactQuery?.matches ?? false,
    () => false,
  );

  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb--1" aria-hidden="true" />
      <div className="auth-orb auth-orb--2" aria-hidden="true" />
      {!compact ? (
        <header className="auth-header">
          <a className="auth-brand" href="/" aria-label="孔明职配">
            <ProductAvatar />
            <div className="auth-brand-text">
              <strong>孔明职配</strong>
              <span>Kongming Career Workspace</span>
            </div>
          </a>
        </header>
      ) : null}

      <div className={`auth-content ${compact ? "is-compact" : ""}`}>
        {!compact ? (
          <section className="auth-showcase" aria-label="产品核心能力">
            <div className="auth-hero-copy">
              <span className="auth-eyebrow">STUDENT JOB MATCHING AGENT</span>
              <h1>让学生求职决策有证据、能落地。</h1>
              <p>整合简历解析、Overleaf LaTeX 工程编排、真实 RAG 岗位检索与语音模拟面试的一站式智能工作台。</p>
            </div>
            <div className="auth-card-stage">
              <CardSwapShowcase />
            </div>
          </section>
        ) : null}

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
      </div>
    </main>
  );
}
