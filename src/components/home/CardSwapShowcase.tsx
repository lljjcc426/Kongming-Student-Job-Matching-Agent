import { useEffect, useState } from "react";
import { BriefcaseBusiness, CheckCircle2, FileCode2, FileSearch, Mic, Sparkles } from "lucide-react";
import { useMotionCard } from "../lumina/useMotion";
import { StatusBadge } from "../lumina/GlassPrimitives";

type ShowcaseSlide = {
  id: string;
  tag: string;
  title: string;
  score: string;
  subtitle: string;
  highlights: string[];
  tags: string[];
};

const SLIDES: ShowcaseSlide[] = [
  {
    id: "match",
    tag: "RAG 岗位精匹配",
    title: "字节跳动 · 前端开发实习生",
    score: "88%",
    subtitle: "基于真实招聘 JD 与简历实证逐项核验匹配证据",
    highlights: ["专业技能命中 React / TypeScript", "项目成果包含性能耗时量化指标", "待补强词一键写入简历技能栏"],
    tags: ["React", "TypeScript", "性能优化"],
  },
  {
    id: "studio",
    tag: "双模简历工作台",
    title: "普通解析与 Overleaf LaTeX 无缝切换",
    score: "XeLaTeX",
    subtitle: "支持 Word/PDF/OCR 原件对照，也支持上传整套 .tex 工程编译导出",
    highlights: ["保留 PDF 原件区域坐标双向定位", "服务端 XeLaTeX 沙箱输出高清 PDF", "一键导出 .zip 源码或推送 Overleaf"],
    tags: ["PDF / Word", "OCR 对照", "多文件 .tex"],
  },
  {
    id: "interview",
    tag: "语音模拟面试",
    title: "AI 语音追问 + 历史复测对比",
    score: "6 维",
    subtitle: "支持语音作答与 AI 播报，自动沉淀复测基线联动成长计划",
    highlights: ["结构化考察 6 项核心胜任力", "历史问答可随时回看复盘", "薄弱项一键转为阶段提升任务"],
    tags: ["语音对话", "能力雷达", "记忆闭环"],
  },
];

export default function CardSwapShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const motion = useMotionCard(2.6);

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const active = SLIDES[activeIndex];

  const iconFor = (id: string) => {
    if (id === "match") return <BriefcaseBusiness size={16} />;
    if (id === "studio") return <FileCode2 size={16} />;
    return <Mic size={16} />;
  };

  return (
    <section
      className="card-swap-showcase"
      aria-label="孔明职配核心能力展示"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="showcase-stack">
        <div className="showcase-ghost-back" aria-hidden="true" />
        <div className="showcase-ghost-mid" aria-hidden="true" />

        <article
          key={active.id}
          className="lg-glass lg-spotlight lg-motion-card showcase-active-card"
          onPointerMove={motion.onPointerMove}
          onPointerLeave={motion.onPointerLeave}
        >
          <span className="lg-irid-ring" aria-hidden="true" />
          <div className="showcase-card-body">
            <div className="showcase-top-row">
              <StatusBadge tone="info" dot>{active.tag}</StatusBadge>
              <span className="showcase-score-pill tabular">
                <Sparkles size={13} />
                {active.score}
              </span>
            </div>

            <div className="showcase-title-block">
              <h2>{active.title}</h2>
              <p>{active.subtitle}</p>
            </div>

            <div className="showcase-meter" aria-hidden="true">
              <i style={{ width: activeIndex === 0 ? "88%" : activeIndex === 1 ? "94%" : "82%" }} />
            </div>

            <ul className="showcase-points">
              {active.highlights.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={15} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="showcase-tags">
              {active.tags.map((tag) => (
                <span key={tag} className="ui-tag">{tag}</span>
              ))}
            </div>
          </div>
        </article>
      </div>

      <div className="showcase-switcher" role="tablist" aria-label="切换展示场景">
        {SLIDES.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            className={`lg-glass showcase-tab-btn ${idx === activeIndex ? "is-active" : ""}`}
            onClick={() => setActiveIndex(idx)}
          >
            {iconFor(slide.id)}
            <span>{slide.tag}</span>
          </button>
        ))}
      </div>

      <div className="showcase-footnote">
        <FileSearch size={13} />
        <span>悬停可暂停轮播并预览光学玻璃动态微倾细节</span>
      </div>
    </section>
  );
}
