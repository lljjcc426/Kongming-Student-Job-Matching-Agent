import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Heart, Sparkles } from "lucide-react";
import type { CompanionPhase } from "../../features/companion/companionState";
import {
  computeKGesturePose,
  K_GESTURE_DURATION,
  K_SKIN_MAP,
  useKCompanionAppearance,
  type KGestureId,
  type KSkinId,
} from "../../features/companion/kCompanionSkins";

type KCharacterProps = {
  phase: CompanionPhase;
  skin?: KSkinId;
  paused?: boolean;
  activeAudio?: boolean;
  greeting?: number;
  gesture?: KGestureId;
  gestureTrigger?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  trackPointer?: boolean;
  interactive?: boolean;
  onClick?: () => void;
};

const K_FLUID_PATH = [
  "M 15 41",
  "C 15 21, 21.5 14, 32 14",
  "C 42 14, 46.5 20.5, 48.5 28",
  "C 49.5 32, 53 32, 56 27",
  "C 61.5 18.5, 68 14, 75.5 15.5",
  "C 84.5 17.5, 86.5 27, 81 36.5",
  "C 77 43.5, 70.5 47.5, 67.5 51.5",
  "C 65.5 54.5, 67 57.5, 72 62.5",
  "C 79.5 70, 85 75.5, 85 81.5",
  "C 85 85.6, 82.8 87, 78.2 87",
  "L 62.8 87",
  "C 58.6 87, 56.5 85.2, 54.6 80.5",
  "C 51.8 73.2, 49.5 68.2, 47.2 68.2",
  "C 45 68.2, 43.8 73.2, 42.6 80.5",
  "C 41.8 85.2, 39.8 87, 35.8 87",
  "L 21.5 87",
  "C 17.2 87, 15 84.8, 15 79.5",
  "Z",
].join(" ");

const SPIRAL_EYE_PATH = Array.from({ length: 65 }, (_, i) => {
  const angle = (i / 64) * Math.PI * 3.5;
  const radius = 0.4 + (i / 64) * 8.6;
  return `${i ? "L" : "M"}${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(" ");

const POKE_GESTURE_CYCLE: readonly KGestureId[] = [
  "wave",
  "jelly",
  "bounce",
  "wink",
  "heart",
  "peek",
  "nod",
  "float",
  "shy",
  "dance",
  "spin",
];

function getMotionPreference(): MediaQueryList {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

/**
 * Original sculpted fluid liquid-glass "K" companion with flat-grounded feet,
 * translucent refraction layers, WAAPI phase bridging, damped spring pointer gaze,
 * and 8 physical gesture animations.
 */
export default function KCharacter({
  phase,
  skin: skinOverride,
  paused = false,
  activeAudio = false,
  greeting,
  gesture,
  gestureTrigger,
  size = "md",
  className = "",
  trackPointer,
  interactive,
  onClick,
}: KCharacterProps) {
  const { skin: contextSkin } = useKCompanionAppearance();
  const resolvedSkinId = skinOverride ?? contextSkin;
  const skinSpec = K_SKIN_MAP[resolvedSkinId] ?? K_SKIN_MAP.obsidian;

  const gradId = useId();
  const litId = useId();
  const bounceLightId = useId();
  const sheenId = useId();
  const clipId = useId();
  const [visualPhase, setVisualPhase] = useState<CompanionPhase>(phase);
  const [docHidden, setDocHidden] = useState(() => (typeof document !== "undefined" ? document.hidden : false));
  const [localPoke, setLocalPoke] = useState<{ gesture: KGestureId; tick: number } | null>(null);
  const [greetCue, setGreetCue] = useState<number>(0);
  const seenGreetingRef = useRef<number | undefined>(undefined);

  const effectivePaused = paused || docHidden;
  const shouldTrackPointer = trackPointer ?? size === "lg";
  const isInteractive = interactive ?? (size === "lg" || greeting !== undefined || Boolean(onClick));

  useEffect(() => {
    if (greeting === undefined || seenGreetingRef.current === greeting) return;
    seenGreetingRef.current = greeting;
    if (!effectivePaused && !getMotionPreference().matches && phase === "idle") {
      setGreetCue((prev) => prev + 1);
    }
  }, [greeting, effectivePaused, phase]);

  useEffect(() => {
    if ((gestureTrigger && gesture) || localPoke || (phase !== "idle" && phase !== "completed")) {
      setGreetCue(0);
    }
  }, [gestureTrigger, gesture, localPoke, phase]);

  const activeAnim = useRef<{ gesture: KGestureId; key: string } | null>(null);
  const currentGestureKey =
    gestureTrigger && gesture
      ? `prop-${gesture}-${gestureTrigger}`
      : localPoke
        ? `poke-${localPoke.gesture}-${localPoke.tick}`
        : greetCue && !effectivePaused
          ? `greet-${greetCue}`
          : "";
  const currentGestureKind: KGestureId | null =
    gestureTrigger && gesture
      ? gesture
      : localPoke
        ? localPoke.gesture
        : greetCue
          ? "wave"
          : null;

  const characterRef = useRef<HTMLSpanElement | null>(null);
  const poseRef = useRef<HTMLSpanElement | null>(null);
  const bodyRef = useRef<HTMLSpanElement | null>(null);
  const shadowRef = useRef<HTMLSpanElement | null>(null);
  const eyesRef = useRef<HTMLSpanElement | null>(null);
  const blushRef = useRef<HTMLSpanElement | null>(null);
  const waveArmRef = useRef<HTMLSpanElement | null>(null);
  const handsRef = useRef<HTMLSpanElement | null>(null);
  const accentRef = useRef<HTMLSpanElement | null>(null);
  const previousPoseRef = useRef<string | null>(null);
  const bridgeRef = useRef<Animation | null>(null);
  const pokeIndexRef = useRef(0);

  useEffect(() => {
    const onVisibility = () => setDocHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const resetGestureDom = useCallback(() => {
    const character = characterRef.current;
    const pose = poseRef.current;
    const shadow = shadowRef.current;
    const blush = blushRef.current;
    const arm = waveArmRef.current;
    const hands = handsRef.current;
    const accent = accentRef.current;
    if (character) {
      delete character.dataset.gestureHappy;
      delete character.dataset.gestureWink;
      delete character.dataset.gestureSheen;
      delete character.dataset.accentKind;
    }
    if (pose) pose.style.transform = "";
    if (shadow) {
      shadow.style.transform = "";
      shadow.style.opacity = "";
    }
    if (blush) blush.style.opacity = "";
    if (arm) {
      arm.style.opacity = "";
      arm.style.transform = "";
    }
    if (hands) {
      hands.style.opacity = "";
      hands.style.removeProperty("--k-pinch");
      hands.style.removeProperty("--k-lh-x");
      hands.style.removeProperty("--k-lh-y");
      hands.style.removeProperty("--k-rh-x");
      hands.style.removeProperty("--k-rh-y");
    }
    if (accent) {
      accent.style.opacity = "";
      accent.style.transform = "";
    }
  }, []);

  // Physical gesture + bounce animator running at display refresh rate and stopping cleanly at rest
  useLayoutEffect(() => {
    if (!currentGestureKey || !currentGestureKind || effectivePaused || getMotionPreference().matches) {
      activeAnim.current = null;
      resetGestureDom();
      return;
    }
    if (activeAnim.current?.key === currentGestureKey) return;
    activeAnim.current = { gesture: currentGestureKind, key: currentGestureKey };

    let rafId = 0;
    const startedAt = performance.now();
    const durationMs = K_GESTURE_DURATION[currentGestureKind] * 1000;

    const frame = (now: number) => {
      const elapsedSec = (now - startedAt) / 1000;
      const g = computeKGesturePose(currentGestureKind, elapsedSec);

      const character = characterRef.current;
      const pose = poseRef.current;
      const blush = blushRef.current;
      const arm = waveArmRef.current;
      const hands = handsRef.current;
      const accent = accentRef.current;

      if (character) {
        if (g.happy) character.dataset.gestureHappy = "true";
        else delete character.dataset.gestureHappy;
        if (g.wink > 0.35) character.dataset.gestureWink = "true";
        else delete character.dataset.gestureWink;
        if (g.sheenBoost) character.dataset.gestureSheen = "true";
        else delete character.dataset.gestureSheen;
        if (g.accentKind !== "none" && g.accentOpacity > 0.05) {
          character.dataset.accentKind = g.accentKind;
        } else {
          delete character.dataset.accentKind;
        }
      }

      if (blush) {
        blush.style.opacity = g.blush > 0.02 ? g.blush.toFixed(2) : "";
      }

      if (pose) {
        const spinPart = g.spinDeg ? ` perspective(220px) rotateY(${g.spinDeg.toFixed(1)}deg)` : "";
        pose.style.transform = `translate3d(${g.x.toFixed(2)}%, ${g.y.toFixed(2)}%, 0) rotate(${g.rotate.toFixed(2)}deg) scale(${g.scaleX.toFixed(3)}, ${g.scaleY.toFixed(3)})${spinPart}`;
      }
      const shadow = shadowRef.current;
      if (shadow) {
        const shScale = Math.max(0.68, Math.min(1.12, 1 + g.y * 0.02));
        const shOpacity = Math.max(0.45, Math.min(1, 0.96 + g.y * 0.024));
        shadow.style.transform = `scale(${shScale.toFixed(3)}, 1)`;
        shadow.style.opacity = shOpacity.toFixed(2);
      }

      if (arm) {
        arm.style.opacity = g.waveOpacity > 0.02 ? g.waveOpacity.toFixed(2) : "";
        arm.style.transform = g.waveOpacity > 0.02 ? `rotate(${g.waveDeg.toFixed(1)}deg)` : "";
      }

      if (hands) {
        hands.style.opacity = g.handsOpacity > 0.02 ? g.handsOpacity.toFixed(2) : "";
        hands.style.setProperty("--k-pinch", g.handsPinch.toFixed(3));
        hands.style.setProperty("--k-lh-x", `${g.leftHandX.toFixed(1)}%`);
        hands.style.setProperty("--k-lh-y", `${g.leftHandY.toFixed(1)}%`);
        hands.style.setProperty("--k-rh-x", `${g.rightHandX.toFixed(1)}%`);
        hands.style.setProperty("--k-rh-y", `${g.rightHandY.toFixed(1)}%`);
      }

      if (accent) {
        accent.style.opacity = g.accentOpacity > 0.02 ? g.accentOpacity.toFixed(2) : "";
        accent.style.transform = `translate(-50%, ${(-g.accentRise * 9).toFixed(1)}px) scale(${(0.75 + 0.3 * g.accentOpacity).toFixed(2)})`;
      }

      if (now - startedAt < durationMs) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        resetGestureDom();
        if (!gestureTrigger && !localPoke) {
          setGreetCue(0);
        }
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      activeAnim.current = null;
      resetGestureDom();
    };
  }, [currentGestureKey, currentGestureKind, effectivePaused, resetGestureDom]);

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
        resetGestureDom();
      }
    };
    reduced.addEventListener("change", onMotionChange);
    return () => {
      reduced.removeEventListener("change", onMotionChange);
      bridgeRef.current?.cancel();
      resetGestureDom();
    };
  }, [resetGestureDom]);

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
    let lastTs = 0;
    const gx = { x: 0, v: 0, t: 0 };
    const gy = { x: 0, v: 0, t: 0 };
    const stepAxis = (s: { x: number; v: number; t: number }, dt: number) => {
      const omega = 15;
      const zeta = 0.8;
      s.v += (-2 * zeta * omega * s.v - omega * omega * (s.x - s.t)) * dt;
      s.x += s.v * dt;
    };
    const animateEyes = (now: number) => {
      const dt = lastTs ? Math.min(0.032, (now - lastTs) / 1000) : 1 / 60;
      lastTs = now;
      stepAxis(gx, dt);
      stepAxis(gy, dt);
      eyes.style.setProperty("--k-eye-x", `${gx.x.toFixed(2)}px`);
      eyes.style.setProperty("--k-eye-y", `${gy.x.toFixed(2)}px`);
      if (
        Math.abs(gx.x - gx.t) > 0.02 ||
        Math.abs(gy.x - gy.t) > 0.02 ||
        Math.abs(gx.v) > 0.05 ||
        Math.abs(gy.v) > 0.05
      ) {
        rafId = window.requestAnimationFrame(animateEyes);
      } else {
        rafId = 0;
        lastTs = 0;
        gx.x = gx.t;
        gy.x = gy.t;
        gx.v = 0;
        gy.v = 0;
        eyes.style.setProperty("--k-eye-x", `${gx.x.toFixed(2)}px`);
        eyes.style.setProperty("--k-eye-y", `${gy.x.toFixed(2)}px`);
      }
    };
    const wakeSpring = () => {
      if (!rafId) rafId = window.requestAnimationFrame(animateEyes);
    };
    const onPointerMove = (event: PointerEvent) => {
      const host = characterRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dx = (event.clientX - (rect.left + rect.width * 0.36)) / 180;
      const dy = (event.clientY - (rect.top + rect.height * 0.38)) / 180;
      gx.t = Math.max(-2.1, Math.min(2.1, dx * 2.1));
      gy.t = Math.max(-1.4, Math.min(1.4, dy * 1.4));
      wakeSpring();
    };
    const onPointerReset = () => {
      gx.t = 0;
      gy.t = 0;
      wakeSpring();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onPointerReset);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerReset);
      resetEyes();
    };
  }, [shouldTrackPointer, effectivePaused, visualPhase]);

  const handleCharacterClick = () => {
    if (isInteractive && !effectivePaused && !getMotionPreference().matches) {
      const nextGesture = POKE_GESTURE_CYCLE[pokeIndexRef.current % POKE_GESTURE_CYCLE.length];
      pokeIndexRef.current += 1;
      setLocalPoke((prev) => ({ gesture: nextGesture, tick: (prev?.tick ?? 0) + 1 }));
    }
    onClick?.();
  };

  const skinVars = {
    "--k-arm-bg": skinSpec.armBg,
    "--k-glow": skinSpec.glowRgba,
    "--k-eye-ink": skinSpec.eyeColor,
    "--k-accent-ink": skinSpec.gemColor,
  } as CSSProperties;

  return (
    <span
      ref={characterRef}
      style={skinVars}
      className={`k-character k-character--${size} ${skinSpec.isGlass ? "k-character--prism" : ""} ${isInteractive ? "k-character--interactive" : ""} ${className}`.trim()}
      data-phase={visualPhase}
      data-skin={resolvedSkinId}
      data-audio={activeAudio ? "true" : undefined}
      data-paused={effectivePaused ? "true" : undefined}
      onClick={isInteractive || onClick ? handleCharacterClick : undefined}
      aria-hidden="true"
    >
      <span className="k-ground-shadow" ref={shadowRef} />
      <span className="k-pose" ref={poseRef}>
        <span className="k-body" ref={bodyRef}>
          {/* Sculpted fluid liquid-glass "K" silhouette with flat-grounded feet */}
          <svg className="k-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <clipPath id={clipId}>
                <path d={K_FLUID_PATH} />
              </clipPath>
              <linearGradient id={gradId} x1="16" y1="12" x2="84" y2="88" gradientUnits="userSpaceOnUse">
                <stop
                  offset="0%"
                  stopColor={skinOverride ? skinSpec.gradStart : `var(--light, ${skinSpec.gradStart})`}
                  stopOpacity={skinSpec.isGlass ? 0.84 : 0.88}
                />
                <stop
                  offset="52%"
                  stopColor={skinSpec.gradMid}
                  stopOpacity={skinSpec.isGlass ? 0.8 : 0.86}
                />
                <stop
                  offset="100%"
                  stopColor={skinOverride ? skinSpec.gradEnd : `var(--dark, ${skinSpec.gradEnd})`}
                  stopOpacity={skinSpec.isGlass ? 0.92 : 0.95}
                />
              </linearGradient>
              <radialGradient id={litId} cx="28%" cy="17%" r="40%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.46)" />
                <stop offset="50%" stopColor="rgba(255,255,255,0.12)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </radialGradient>
              <radialGradient id={bounceLightId} cx="70%" cy="80%" r="42%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.4)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </radialGradient>
              <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                <stop offset="48%" stopColor="rgba(255,255,255,0.44)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <path d={K_FLUID_PATH} fill={`url(#${gradId})`} />
              <path d={K_FLUID_PATH} fill={`url(#${litId})`} />
              <rect x="0" y="0" width="100" height="100" fill={`url(#${bounceLightId})`} />
              {/* Subtle moving liquid-glass sheen ribbon */}
              <rect
                className="k-liquid-sheen"
                x="-46"
                y="-14"
                width="34"
                height="136"
                fill={`url(#${sheenId})`}
              />
              {/* Curved liquid-glass specular ribbons */}
              <path
                d="M 21 24 C 23 18.5, 30 15.5, 38 17.5"
                fill="none"
                stroke="rgba(255,255,255,0.78)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M 60 25 C 66 18, 74 17, 79 22"
                fill="none"
                stroke="rgba(255,255,255,0.62)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Soft inner refractive glass rim */}
              <path
                d={K_FLUID_PATH}
                fill="none"
                stroke="rgba(255,255,255,0.82)"
                strokeWidth="1.8"
              />
            </g>
            {/* Crisp outer specular lip */}
            <path
              d={K_FLUID_PATH}
              fill="none"
              stroke={skinSpec.strokeRim}
              strokeWidth="0.85"
            />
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
            <span className="k-eye-layer k-eyes-wink">
              <i />
              <svg viewBox="0 0 24 24">
                <path d="M3 14 Q12 4 21 14" />
              </svg>
            </span>
            <span className="k-eye-layer k-eyes-spiral">
              {[0, 1].map((eye) => (
                <svg key={eye} className="k-spiral" viewBox="0 0 24 24">
                  <path d={SPIRAL_EYE_PATH} />
                </svg>
              ))}
            </span>
          </span>
          <span className="k-blush" ref={blushRef} aria-hidden="true">
            <i />
            <i />
          </span>
        </span>

        {/* Gesture hands (for heart / bow) & wave hand */}
        {isInteractive || gesture ? (
          <>
            <span className="k-greeting-arm" ref={waveArmRef} />
            <span className="k-gesture-hands" ref={handsRef}>
              <i className="left" />
              <i className="right" />
            </span>
            <span className="k-floating-accent" ref={accentRef}>
              <Heart size={13} className="k-accent-heart" fill="currentColor" />
              <Sparkles size={13} className="k-accent-spark" />
            </span>
          </>
        ) : null}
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
