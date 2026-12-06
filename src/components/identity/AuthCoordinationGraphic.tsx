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
        viewBox="0 0 460 272"
        role="img"
        aria-label="孔明职配多智能体协同路由示意图"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Static guide paths — solid Porcelain rim tracks with flush contact */}
        <g fill="none" stroke="#cfd6e3" strokeWidth="1.6">
          <path d="M 108 136 L 168 136" />
          <path d="M 280 120 C 314 120, 310 39, 336 39" />
          <path d="M 280 131 C 314 131, 310 103, 336 103" />
          <path d="M 280 141 C 314 141, 310 167, 336 167" />
          <path d="M 280 152 C 314 152, 310 231, 336 231" />
        </g>

        {/* Subtle flowing signal pulse */}
        <g fill="none" stroke="#007aff" strokeWidth="1.75" strokeLinecap="round" opacity="0.68">
          <path className="auth-beam-line" d="M 108 136 L 168 136" />
          <path className="auth-beam-line" d="M 280 120 C 314 120, 310 39, 336 39" />
          <path className="auth-beam-line" d="M 280 131 C 314 131, 310 103, 336 103" />
          <path className="auth-beam-line" d="M 280 141 C 314 141, 310 167, 336 167" />
          <path className="auth-beam-line" d="M 280 152 C 314 152, 310 231, 336 231" />
        </g>

        {/* Junction port anchors */}
        <g fill="#ffffff" stroke="#94a3b8" strokeWidth="1.4">
          <circle cx="108" cy="136" r="2.6" />
          <circle cx="168" cy="136" r="2.6" />
          {[39, 103, 167, 231].map((py) => (
            <circle key={py} cx="336" cy={py} r="2.6" />
          ))}
        </g>

        {/* Input node */}
        <g>
          <rect x="12" y="104" width="96" height="64" rx="12" fill="#ffffff" stroke="#e2e6ef" strokeWidth="1.2" />
          <text x="60" y="131" textAnchor="middle" fontSize="12" fontWeight="650" fill="#111827">学生简历</text>
          <text x="60" y="150" textAnchor="middle" fontSize="10.5" fill="#64748b">PDF / DOCX / JD</text>
        </g>

        {/* Central Hub node */}
        <g>
          <rect x="168" y="102" width="112" height="68" rx="12" fill="#11141a" />
          <text x="224" y="131" textAnchor="middle" fontSize="12.5" fontWeight="650" fill="#ffffff">Kongming</text>
          <text x="224" y="150" textAnchor="middle" fontSize="10.5" fill="#cbd5e1">智能路由核心</text>
        </g>

        {/* 4 Specialized Agents — uniform 50px cards with 14px spacing */}
        {[
          { y: 14, title: "简历结构化", sub: "LaTeX · 原件校对" },
          { y: 78, title: "岗位匹配分析", sub: "RAG · 点对点建议" },
          { y: 142, title: "语音模拟面试", sub: "STT/TTS · 逐题追问" },
          { y: 206, title: "实证成长规划", sub: "任务打卡 · 长期记忆" },
        ].map((node) => (
          <g key={node.title}>
            <rect x="336" y={node.y} width="114" height="50" rx="12" fill="#ffffff" stroke="#e2e6ef" strokeWidth="1.2" />
            <text x="393" y={node.y + 22} textAnchor="middle" fontSize="12" fontWeight="620" fill="#111827">{node.title}</text>
            <text x="393" y={node.y + 38} textAnchor="middle" fontSize="10" fill="#64748b">{node.sub}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
