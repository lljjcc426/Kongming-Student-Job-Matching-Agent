import { useEffect, useRef } from "react";
import type { AvatarSpeechState } from "../../types/interview";

const motion = {
  idle: [0.07, 0.025],
  speaking: [0.45, 0.18],
  listening: [0.13, 0.045],
  thinking: [0.85, 0.09],
  error: [0.04, 0.02],
};

export default function InterviewDots({ state, answer, label }: { state: AvatarSpeechState; answer: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(state);
  const lastInput = useRef(-Infinity);
  useEffect(() => { target.current = state; }, [state]);
  useEffect(() => { if (answer) lastInput.current = performance.now(); }, [answer]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const points = Array.from({ length: 500 }, (_, index) => {
      const y = 1 - (index + 0.5) / 250;
      return { y, radius: Math.sqrt(1 - y * y), longitude: index * 2.399963, gold: index % 29 === 0 };
    });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rotation = 0, phase = 0, speed = 0.07, amplitude = 0.025;
    let previous = performance.now(), frame = 0;
    function draw(now: number) {
      if (!ctx) return;
      const dt = Math.min((now - previous) / 1000, 0.05);
      previous = now;
      const blend = 1 - Math.exp(-dt * 6);
      const [rate, strength] = motion[target.current];
      const pulse = target.current === "listening" ? Math.exp(-(now - lastInput.current) / 420) : 0;
      speed += (rate - speed) * blend;
      amplitude += (strength + pulse * 0.24 - amplitude) * blend;
      if (!reduced.matches) {
        rotation += dt * speed;
        phase += dt * (0.8 + speed * 5);
      }
      ctx.clearRect(0, 0, 240, 200);
      for (const point of points) {
        const angle = point.longitude + rotation;
        const depth = point.radius * Math.cos(angle);
        const swell = reduced.matches ? 1 : 1 + amplitude * (0.65 * Math.sin(phase + point.y * 4) + 0.35 * Math.sin(phase * 1.73 - angle));
        const x = point.radius * Math.sin(angle) * swell;
        ctx.globalAlpha = 0.48 + depth * 0.44;
        ctx.fillStyle = point.gold ? "#b48736" : depth > 0 ? "#21649b" : "#579fc6";
        ctx.beginPath();
        ctx.arc(120 + x * 72, 100 + point.y * 72 * swell, 1.8 + depth * 0.8, 0, Math.PI * 2);
        ctx.fill();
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
  return <div className="interview-dots"><canvas ref={canvas} width={240} height={200} aria-hidden="true" /><span role="status">{label}</span></div>;
}
