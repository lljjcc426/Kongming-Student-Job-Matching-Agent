import { useSyncExternalStore, type ReactNode } from "react";
import ProductAvatar from "../brand/ProductAvatar";
import CardSwapShowcase from "../home/CardSwapShowcase";
import TechBackground from "../home/TechBackground";

const compactLayout = window.matchMedia("(orientation: portrait), (max-width: 700px), (max-width: 950px) and (max-height: 520px)");
function subscribeLayout(notify: () => void) {
  compactLayout.addEventListener("change", notify);
  return () => compactLayout.removeEventListener("change", notify);
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const compact = useSyncExternalStore(subscribeLayout, () => compactLayout.matches);
  return (
    <main className="auth-page">
      <div className="auth-atmosphere" aria-hidden="true" />
      {!compact && <TechBackground />}
      <header className="auth-header">
        <a className="auth-brand" href="/" aria-label="孔明职配">
          <ProductAvatar compact />
          <div>
            <strong>孔明职配</strong>
          </div>
        </a>
      </header>
      <div className="auth-content">
        {!compact && <section className="auth-showcase" aria-label="产品核心能力">
          <div className="auth-card-stage">
            <CardSwapShowcase />
          </div>
        </section>}
        <div className="auth-form-wrap">
          <div className="portrait-brand"><ProductAvatar compact /><strong>孔明职配</strong></div>
          {children}
        </div>
      </div>
    </main>
  );
}
