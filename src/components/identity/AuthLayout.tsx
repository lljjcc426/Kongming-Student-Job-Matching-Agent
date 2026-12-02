import type { ReactNode } from "react";
import ProductAvatar from "../brand/ProductAvatar";
import CardSwapShowcase from "../home/CardSwapShowcase";
import TechBackground from "../home/TechBackground";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-atmosphere" aria-hidden="true" />
      <TechBackground />
      <header className="auth-header">
        <a className="auth-brand" href="/" aria-label="孔明职配">
          <ProductAvatar compact />
          <div>
            <strong>孔明职配</strong>
          </div>
        </a>
      </header>
      <div className="auth-content">
        <section className="auth-showcase" aria-label="产品核心能力">
          <div className="auth-card-stage">
            <CardSwapShowcase />
          </div>
        </section>
        <div className="auth-form-wrap">{children}</div>
      </div>
    </main>
  );
}
