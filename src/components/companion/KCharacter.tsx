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

const SPIRAL_EYE_PATH = Array.from({ length: 65 }, (_, i) => {
  const angle = (i / 64) * Math.PI * 3.5;
  const radius = 0.4 + (i / 64) * 8.6;
  return `${i ? "L" : "M"}${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(" ");

const POKE_GESTURE_CYCLE: readonly KGestureId[] = [
  "wave",
  "bounce",
  "wink",
  "heart",
  "dance",
  "spin",
];

function getMotionPreference(): MediaQueryList {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

/**
 * Original geometric rounded-letterform "K" companion with multi-skin vector finishes,
 * WAAPI phase bridging, fine pointer eye-tracking, and 8 physical gesture animations.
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
  const rimId = useId();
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
  const eyesRef = useRef<HTMLSpanElement | null>(null);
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
    const arm = waveArmRef.current;
    const hands = handsRef.current;
    const accent = accentRef.current;
    if (character) {
      delete character.dataset.gestureHappy;
      delete character.dataset.gestureWink;
      delete character.dataset.accentKind;
    }
    if (pose) pose.style.transform = "";
    if (arm) {
      arm.style.opacity = "";
      arm.style.transform = "";
    }
    if (hands) {
      hands.style.opacity = "";
      hands.style.removeProperty("--k-pinch");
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
      const arm = waveArmRef.current;
      const hands = handsRef.current;
      const accent = accentRef.current;

      if (character) {
        if (g.happy) character.dataset.gestureHappy = "true";
        else delete character.dataset.gestureHappy;
        if (g.wink > 0.35) character.dataset.gestureWink = "true";
        else delete character.dataset.gestureWink;
        if (g.accentKind !== "none" && g.accentOpacity > 0.05) {
          character.dataset.accentKind = g.accentKind;
        } else {
          delete character.dataset.accentKind;
        }
      }

      if (pose) {
        const spinPart = g.spinDeg ? ` perspective(220px) rotateY(${g.spinDeg.toFixed(1)}deg)` : "";
        pose.style.transform = `translate3d(${g.x.toFixed(2)}%, ${g.y.toFixed(2)}%, 0) rotate(${g.rotate.toFixed(2)}deg) scale(${g.scaleX.toFixed(3)}, ${g.scaleY.toFixed(3)})${spinPart}`;
      }

      if (arm) {
        arm.style.opacity = g.waveOpacity > 0.02 ? g.waveOpacity.toFixed(2) : "";
        arm.style.transform = g.waveOpacity > 0.02 ? `rotate(${g.waveDeg.toFixed(1)}deg)` : "";
      }

      if (hands) {
        hands.style.opacity = g.handsOpacity > 0.02 ? g.handsOpacity.toFixed(2) : "";
        hands.style.setProperty("--k-pinch", g.handsPinch.toFixed(3));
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
      <span className="k-pose" ref={poseRef}>
        <span className="k-body" ref={bodyRef}>
          {/* Original geometric rounded-letterform "K" silhouette */}
          <svg className="k-svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id={gradId} x1="14" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={skinOverride ? skinSpec.gradStart : `var(--light, ${skinSpec.gradStart})`} />
                <stop offset="100%" stopColor={skinOverride ? skinSpec.gradEnd : `var(--dark, ${skinSpec.gradEnd})`} />
              </linearGradient>
              <linearGradient id={rimId} x1="14" y1="8" x2="36" y2="38" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>
            {/* Subtle porcelain ground shadow */}
            <ellipse cx="30" cy="57" rx="17" ry="3.2" fill="rgba(17, 24, 39, 0.1)" />
            {/* Left vertical rounded torso + cute K dome head */}
            <rect
              x="11"
              y="9"
              width="21"
              height="45"
              rx="10.5"
              fill={`url(#${gradId})`}
              fillOpacity={skinSpec.isGlass ? 0.82 : 1}
              stroke={skinSpec.isGlass ? "rgba(255,255,255,0.85)" : undefined}
              strokeWidth={skinSpec.isGlass ? "1.1" : undefined}
            />
            {/* Upper diagonal K arm (kept first path for auth ensemble selector) */}
            <path
              d="M 27 32 L 45 14"
              stroke={`url(#${gradId})`}
              strokeOpacity={skinSpec.isGlass ? 0.86 : 1}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Lower diagonal K leg (steady outward stride) */}
            <path
              d="M 27 34 L 46 50"
              stroke={`url(#${gradId})`}
              strokeOpacity={skinSpec.isGlass ? 0.86 : 1}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Top specular rim bevel */}
            <path
              d="M 14.5 16.5 C 14.5 13, 17.5 10.5, 21.5 10.5 C 25.5 10.5, 28.5 13, 28.5 16.5"
              fill="none"
              stroke={skinSpec.isGlass ? `url(#${rimId})` : skinSpec.strokeRim}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Signature K hub gem */}
            <circle cx="31" cy="33" r="2.4" fill={skinSpec.gemColor} opacity="0.95" />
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
