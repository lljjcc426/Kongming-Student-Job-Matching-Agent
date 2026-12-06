import { useEffect, useRef } from "react";
import type { AvatarSpeechState } from "../../types/interview";

const motion = {
  idle: [0.6, 0.14],
  speaking: [2.8, 0.72],
  listening: [1.1, 0.28],
  thinking: [3.6, 0.48],
  error: [0.35, 0.1],
};

/** Compact horizontal harmonic dot waveform indicator replacing the tall 3D sphere. */
export default function InterviewDots({
  state,
  answer,
  label,
  hideLabel = false,
}: {
  state: AvatarSpeechState;
  answer: string;
  label: string;
  hideLabel?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(state);
  const lastInput = useRef(-Infinity);

  useEffect(() => { target.current = state; }, [state]);
  useEffect(() => { if (answer) lastInput.current = performance.now(); }, [answer]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;

    const cols = 14;
    const rows = 3;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let phase = 0;
    let speed = 0.6;
    let amplitude = 0.14;
    let previous = performance.now();
    let frame = 0;

    function draw(now: number) {
      if (!ctx) return;
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const blend = 1 - Math.exp(-dt * 6);
      const [rate, strength] = motion[target.current];
      const pulse = target.current === "listening" ? Math.exp(-(now - lastInput.current) / 420) : 0;
      speed += (rate - speed) * blend;
      amplitude += (strength + pulse * 0.45 - amplitude) * blend;

      if (!reduced.matches) {
        phase += dt * speed * 2.2;
      }

      ctx.clearRect(0, 0, 112, 36);
      for (let c = 0; c < cols; c += 1) {
        const wave = Math.sin(phase + c * 0.52) * amplitude;
        for (let r = 0; r < rows; r += 1) {
          const x = 10 + c * 7.2;
          const baseY = 10 + r * 8;
          const yOffset = (r - 1) * wave * 7.5;
          ctx.globalAlpha = r === 1 ? 0.92 : 0.46;
          ctx.fillStyle = target.current === "error" ? "#e11d48" : c % 5 === 0 ? "#111827" : "#007aff";
          ctx.beginPath();
          ctx.arc(x, baseY + yOffset, r === 1 ? 1.85 : 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }

    function refreshMotion() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }

    refreshMotion();
    reduced.addEventListener("change", refreshMotion);
    return () => {
      reduced.removeEventListener("change", refreshMotion);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="interview-dots">
      <canvas ref={canvas} width={112} height={36} aria-hidden="true" />
      {!hideLabel ? <span role="status">{label}</span> : null}
    </div>
  );
}
