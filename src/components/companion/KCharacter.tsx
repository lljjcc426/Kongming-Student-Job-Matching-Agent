import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CompanionPhase } from "../../features/companion/companionState";

type KCharacterProps = {
  phase: CompanionPhase;
  paused?: boolean;
  activeAudio?: boolean;
  greeting?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  trackPointer?: boolean;
  interactive?: boolean;
};

const SPIRAL_EYE_PATH = Array.from({ length: 65 }, (_, i) => {
  const angle = (i / 64) * Math.PI * 3.5;
  const radius = 0.4 + (i / 64) * 8.6;
  return `${i ? "L" : "M"}${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(" ");

function getMotionPreference(): MediaQueryList {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

/**
 * Original Kongming "K" character companion adapted from pythc/agent-hub's layered
 * pose + WAAPI matrix-bridge pattern for Light Solid Porcelain and reduced-motion accessibility.
 */
export default function KCharacter({
  phase,
  paused = false,
  activeAudio = false,
  greeting,
  size = "md",
  className = "",
  trackPointer,
  interactive,
}: KCharacterProps) {
  const gradId = useId();
  const [visualPhase, setVisualPhase] = useState<CompanionPhase>(phase);
  const [docHidden, setDocHidden] = useState(() => (typeof document !== "undefined" ? document.hidden : false));
  const [localGreeting, setLocalGreeting] = useState(0);
  const effectivePaused = paused || docHidden;
  const shouldTrackPointer = trackPointer ?? size === "lg";
  const isInteractive = interactive ?? (size === "lg" || greeting !== undefined);
  const combinedGreeting = (greeting ?? 0) + localGreeting;

  const characterRef = useRef<HTMLSpanElement | null>(null);
  const poseRef = useRef<HTMLSpanElement | null>(null);
  const bodyRef = useRef<HTMLSpanElement | null>(null);
  const eyesRef = useRef<HTMLSpanElement | null>(null);
  const waveArmRef = useRef<HTMLSpanElement | null>(null);
  const previousPoseRef = useRef<string | null>(null);
  const bridgeRef = useRef<Animation | null>(null);
  const greetingAnimsRef = useRef<Animation[]>([]);

  const stopGreeting = useCallback(() => {
    for (const anim of greetingAnimsRef.current) anim.cancel();
    greetingAnimsRef.current = [];
    if (characterRef.current) delete characterRef.current.dataset.greeting;
  }, []);

  useEffect(() => {
    const onVisibility = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useLayoutEffect(() => {
    const character = characterRef.current;
    const pose = poseRef.current;
    const arm = waveArmRef.current;
    if (!combinedGreeting || !character || !pose || !arm || getMotionPreference().matches) return;

    const liftFrom = getComputedStyle(pose).transform;
    const armStyle = getComputedStyle(arm);
    const armFrom = { transform: armStyle.transform, opacity: Number(armStyle.opacity) };
    stopGreeting();
    character.dataset.greeting = "true";

    const duration = 1120;
    const lift = pose.animate(
      [
        { transform: liftFrom, offset: 0 },
        { transform: "translateY(-2.5px)", offset: 0.2 },
        { transform: "translateY(-2.5px)", offset: 0.75 },
        { transform: "none", offset: 1 },
      ],
      { duration, easing: "ease-in-out" },
    );
    const wave = arm.animate(
      [
        { ...armFrom, offset: 0, easing: "ease-out" },
        { transform: "rotate(-28deg)", opacity: 1, offset: 0.2, easing: "ease-in-out" },
        { transform: "rotate(-48deg)", opacity: 1, offset: 0.4, easing: "ease-in-out" },
        { transform: "rotate(-22deg)", opacity: 1, offset: 0.6, easing: "ease-in-out" },
        { transform: "rotate(-44deg)", opacity: 1, offset: 0.78, easing: "ease-in-out" },
        { transform: "rotate(12deg)", opacity: 0, offset: 1 },
      ],
      { duration },
    );
    greetingAnimsRef.current = [lift, wave];
    wave.onfinish = () => {
      if (!greetingAnimsRef.current.includes(wave)) return;
      greetingAnimsRef.current = [];
      delete character.dataset.greeting;
    };
  }, [combinedGreeting, stopGreeting]);

  // Capture intermediate transform matrix before switching CSS keyframes so rapid phase changes stay continuous
  useLayoutEffect(() => {
    if (phase === visualPhase) return;
    previousPoseRef.current = bodyRef.current && !effectivePaused && !getMotionPreference().matches
      ? getComputedStyle(bodyRef.current).transform
      : null;
    bridgeRef.current?.cancel();
    bridgeRef.current = null;
    setVisualPhase(phase);
  }, [phase, visualPhase, effectivePaused]);

  useLayoutEffect(() => {
    const el = bodyRef.current;
    const from = previousPoseRef.current;
    previousPoseRef.current = null;
    if (!el || !from) return;

    const next = new DOMMatrix(getComputedStyle(el).transform);
    const offset = next.inverse().multiply(new DOMMatrix(from));
    const anim = el.animate(
      [{ transform: offset.toString() }, { transform: "matrix(1,0,0,1,0,0)" }],
      { duration: 250, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", composite: "add" },
    );
    bridgeRef.current = anim;
    anim.onfinish = () => {
      if (bridgeRef.current === anim) bridgeRef.current = null;
    };
  }, [visualPhase]);

  useLayoutEffect(() => {
    if (effectivePaused) bridgeRef.current?.pause();
    else if (bridgeRef.current?.playState === "paused") bridgeRef.current.play();
  }, [effectivePaused]);

  useEffect(() => {
    const reduced = getMotionPreference();
    const onMotionChange = () => {
      if (reduced.matches) {
        bridgeRef.current?.cancel();
        bridgeRef.current = null;
        stopGreeting();
      }
    };
    reduced.addEventListener("change", onMotionChange);
    return () => {
      reduced.removeEventListener("change", onMotionChange);
      bridgeRef.current?.cancel();
      stopGreeting();
    };
  }, [stopGreeting]);

  useEffect(() => {
    const eyes = eyesRef.current;
    if (!eyes) return;
    const resetEyes = () => {
      eyes.style.removeProperty("--k-eye-x");
      eyes.style.removeProperty("--k-eye-y");
    };
    if (
      !shouldTrackPointer
      || effectivePaused
      || visualPhase === "thinking"
      || typeof window === "undefined"
      || !window.matchMedia("(pointer: fine)").matches
      || getMotionPreference().matches
    ) {
      resetEyes();
      return;
    }

    let rafId = 0;
    const onPointerMove = (event: PointerEvent) => {
      const host = characterRef.current;
      if (!host) return;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const rect = host.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = (event.clientX - (rect.left + rect.width * 0.5)) / 180;
        const dy = (event.clientY - (rect.top + rect.height * 0.4)) / 180;
        const clampedX = Math.max(-1.8, Math.min(1.8, dx * 1.8));
        const clampedY = Math.max(-1.2, Math.min(1.2, dy * 1.2));
        eyes.style.setProperty("--k-eye-x", `${clampedX.toFixed(2)}px`);
        eyes.style.setProperty("--k-eye-y", `${clampedY.toFixed(2)}px`);
      });
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", resetEyes);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", resetEyes);
      resetEyes();
    };
  }, [shouldTrackPointer, effectivePaused, visualPhase]);

  return (
    <span
      ref={characterRef}
      className={`k-character k-character--${size} ${isInteractive ? "k-character--interactive" : ""} ${className}`.trim()}
      data-phase={visualPhase}
      data-audio={activeAudio ? "true" : undefined}
      data-paused={effectivePaused ? "true" : undefined}
      onClick={isInteractive ? () => setLocalGreeting((n) => n + 1) : undefined}
      aria-hidden="true"
    >
      <span className="k-pose" ref={poseRef}>
        <span className="k-body" ref={bodyRef}>
          {/* Original geometric rounded-letterform "K" silhouette */}
          <svg className="k-svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id={gradId} x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#262c38" />
                <stop offset="100%" stopColor="#11151d" />
              </linearGradient>
            </defs>
            {/* Subtle porcelain ground shadow */}
            <ellipse cx="30" cy="57" rx="17" ry="3.2" fill="rgba(17, 24, 39, 0.08)" />
            {/* Left vertical rounded torso + cute K dome head */}
            <rect x="11" y="9" width="21" height="45" rx="10.5" fill={`url(#${gradId})`} />
            {/* Upper diagonal K arm (pointing cheerily upward-right) */}
            <path
              d="M 27 32 L 45 14"
              stroke={`url(#${gradId})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Lower diagonal K leg (steady outward stride) */}
            <path
              d="M 27 34 L 46 50"
              stroke={`url(#${gradId})`}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Top specular rim bevel matching Porcelain buttons */}
            <path
              d="M 14.5 16.5 C 14.5 13, 17.5 10.5, 21.5 10.5 C 25.5 10.5, 28.5 13, 28.5 16.5"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Subtle accent badge dot at K hub junction */}
            <circle cx="31" cy="33" r="2.2" fill="#007aff" opacity="0.92" />
          </svg>

          {/* Animated Eyes Layer positioned in K's rounded crown */}
          <span className="k-eyes" ref={eyesRef}>
            <span className="k-eye-layer k-eyes-open">
              <i />
              <i />
            </span>
            <span className="k-eye-layer k-eyes-happy">
              {[0, 1].map((eye) => (
                <svg key={eye} viewBox="0 0 24 24">
                  <path d="M3 14 Q12 3 21 14" />
                </svg>
              ))}
            </span>
            <span className="k-eye-layer k-eyes-spiral">
              {[0, 1].map((eye) => (
                <svg key={eye} className="k-spiral" viewBox="0 0 24 24">
                  <path d={SPIRAL_EYE_PATH} />
                </svg>
              ))}
            </span>
          </span>
        </span>

        {/* Transient greeting wave hand attached to K's upper arm */}
        {isInteractive ? <span className="k-greeting-arm" ref={waveArmRef} /> : null}
      </span>

      {/* Phase-reactive lightweight auxiliary glyphs */}
      <span className="k-think-dots">
        <i />
        <i />
        <i />
      </span>

      <span className="k-listen-arcs">
        <i />
        <i />
      </span>

      <span className="k-speak-bars">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
