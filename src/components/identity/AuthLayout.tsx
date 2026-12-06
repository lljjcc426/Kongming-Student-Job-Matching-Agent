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
            </div>
          </a>

          <div className="auth-showcase-center">
            <div className="auth-hero-copy">
              <h1>高校求职智能工作台</h1>
            </div>
            <AuthCoordinationGraphic />
          </div>

          <span />
        </section>
      ) : null}

      <section className="auth-form-pane">
        <div className="auth-form-wrap">
          {compact ? (
            <div className="portrait-brand">
              <ProductAvatar compact />
              <div>
                <strong>孔明职配</strong>
              </div>
            </div>
          ) : null}
          {children}
        </div>
      </section>
    </main>
  );
}
