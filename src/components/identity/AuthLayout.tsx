import { BarChart3, FileCheck2, Target } from "lucide-react";
import type { ReactNode } from "react";
import ProductAvatar from "../brand/ProductAvatar";
import BorderGlow from "../home/BorderGlow";
import CardSwapShowcase from "../home/CardSwapShowcase";
import KongmingTitle from "../home/KongmingTitle";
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
            <small>学生求职智能工作台</small>
          </div>
        </a>
        <span className="auth-header-pill">AI 匹配 · 模拟面试 · 成长规划</span>
      </header>
      <div className="auth-content">
        <section className="auth-showcase" aria-label="产品核心能力">
          <div className="auth-hero">
            <span className="auth-hero-kicker">学生求职匹配智能体</span>
            <KongmingTitle />
            <p className="auth-hero-subtitle">Kongming · Student Job Matching Agent</p>
            <div className="auth-hero-rule" aria-hidden="true" />
            <BorderGlow
              className="auth-hero-copy"
              edgeSensitivity={28}
              glowColor="195 96 70"
              backgroundColor="rgba(255, 255, 255, 0.78)"
              borderRadius={18}
              glowRadius={30}
              glowIntensity={0.75}
              coneSpread={24}
              animated
              colors={["#60a5fa", "#38bdf8", "#22d3ee"]}
              fillOpacity={0.2}
            >
              <p>
                面向学生求职场景的 AI 智能工作台，将简历解析、岗位证据匹配、模拟面试追问与成长复测整合于同一闭环，助力高效发现高匹配岗位机会。
              </p>
            </BorderGlow>
            <ul className="auth-feature-pills" aria-label="核心功能模块">
              <li>
                <span><Target size={15} /></span>
                <strong>岗位智能匹配</strong>
              </li>
              <li>
                <span><FileCheck2 size={15} /></span>
                <strong>简历优化建议</strong>
              </li>
              <li>
                <span><BarChart3 size={15} /></span>
                <strong>求职能力分析</strong>
              </li>
            </ul>
          </div>
          <div className="auth-card-stage">
            <CardSwapShowcase />
          </div>
        </section>
        <div className="auth-form-wrap">{children}</div>
      </div>
    </main>
  );
}
