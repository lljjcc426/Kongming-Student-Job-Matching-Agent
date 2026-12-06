import { useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * Vector routing graphic inspired by pythc/agent-hub's coordination showcase:
 * left-hand student profile / JD inputs dispatch animated beams through Kongming Hub
 * to four specialized job-matching endpoints.
 */
export default function AuthCoordinationGraphic() {
  const [paused, setPaused] = useState(false);

  return (
    <div className={`auth-coordination-stage ${paused ? "is-paused" : ""}`}>
      <div className="auth-coordination-head">
        <span>KONGMING COORDINATION · MULTI-AGENT FLOW</span>
        <button
          type="button"
          className="ui-btn ui-btn--quiet ui-btn--sm"
          aria-label={paused ? "恢复路由动画" : "暂停路由动画"}
          onClick={() => setPaused((v) => !v)}
          style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
        >
          {paused ? <Play size={12} /> : <Pause size={12} />}
          <span>{paused ? "继续" : "暂停"}</span>
        </button>
      </div>

      <svg
        viewBox="0 14 460 252"
        role="img"
        aria-label="孔明职配多智能体协同路由示意图"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Static guide paths */}
        <g fill="none" stroke="#e2e6ef" strokeWidth="1.5">
          <path d="M 102 140 C 142 140, 146 140, 174 140" />
          <path d="M 274 140 C 310 140, 314 50, 344 50" />
          <path d="M 274 140 C 310 140, 314 110, 344 110" />
          <path d="M 274 140 C 310 140, 314 170, 344 170" />
          <path d="M 274 140 C 310 140, 314 230, 344 230" />
        </g>

        {/* Animated signal beams */}
        <g fill="none" stroke="#007aff" strokeWidth="2" strokeLinecap="round" opacity="0.72">
          <path className="auth-beam-line" d="M 102 140 C 142 140, 146 140, 174 140" />
          <path className="auth-beam-line" d="M 274 140 C 310 140, 314 50, 344 50" />
          <path className="auth-beam-line" d="M 274 140 C 310 140, 314 110, 344 110" />
          <path className="auth-beam-line" d="M 274 140 C 310 140, 314 170, 344 170" />
          <path className="auth-beam-line" d="M 274 140 C 310 140, 314 230, 344 230" />
        </g>

        {/* Input node */}
        <g>
          <rect x="12" y="106" width="90" height="68" rx="12" fill="#ffffff" stroke="#e2e6ef" strokeWidth="1.2" />
          <text x="57" y="135" textAnchor="middle" fontSize="12" fontWeight="650" fill="#111827">学生简历</text>
          <text x="57" y="154" textAnchor="middle" fontSize="10.5" fill="#64748b">PDF / DOCX / JD</text>
        </g>

        {/* Central Hub node */}
        <g>
          <rect x="174" y="102" width="100" height="76" rx="14" fill="#11141a" />
          <text x="224" y="134" textAnchor="middle" fontSize="12.5" fontWeight="650" fill="#ffffff">Kongming</text>
          <text x="224" y="153" textAnchor="middle" fontSize="10.5" fill="#cbd5e1">智能路由核心</text>
        </g>

        {/* 4 Specialized Agents */}
        {[
          { y: 28, title: "简历结构化", sub: "LaTeX · 原件校对" },
          { y: 88, title: "岗位匹配分析", sub: "RAG · 点对点建议" },
          { y: 148, title: "语音模拟面试", sub: "STT/TTS · 逐题追问" },
          { y: 208, title: "实证成长规划", sub: "任务打卡 · 长期记忆" },
        ].map((node) => (
          <g key={node.title}>
            <rect x="344" y={node.y} width="106" height="44" rx="10" fill="#ffffff" stroke="#e2e6ef" strokeWidth="1.2" />
            <text x="397" y={node.y + 19} textAnchor="middle" fontSize="11.5" fontWeight="620" fill="#111827">{node.title}</text>
            <text x="397" y={node.y + 34} textAnchor="middle" fontSize="10" fill="#64748b">{node.sub}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
