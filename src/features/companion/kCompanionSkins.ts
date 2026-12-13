import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isGuestId } from "../identity/identityClient";

export type KSkinId =
  | "obsidian"
  | "cobalt"
  | "lagoon"
  | "sage"
  | "berry"
  | "citrus"
  | "iris"
  | "prism";

export type KGestureId =
  | "wave"
  | "bounce"
  | "spin"
  | "wink"
  | "heart"
  | "bow"
  | "peek"
  | "dance";

export type KSkinSpec = {
  id: KSkinId;
  label: string;
  tagline: string;
  gradStart: string;
  gradEnd: string;
  gemColor: string;
  eyeColor: string;
  armBg: string;
  glowRgba: string;
  strokeRim: string;
  isGlass?: boolean;
};

export const K_SKINS: readonly KSkinSpec[] = [
  {
    id: "obsidian",
    label: "经典墨瓷",
    tagline: "深邃釉黑",
    gradStart: "#2b3240",
    gradEnd: "#11151d",
    gemColor: "#0a84ff",
    eyeColor: "#f6f4ec",
    armBg: "radial-gradient(circle at 35% 30%, #485266, #181d27)",
    glowRgba: "rgba(10, 132, 255, 0.28)",
    strokeRim: "rgba(255, 255, 255, 0.24)",
  },
  {
    id: "cobalt",
    label: "晴空钴蓝",
    tagline: "清透科技",
    gradStart: "#3b82f6",
    gradEnd: "#1d4ed8",
    gemColor: "#67e8f9",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #60a5fa, #1e40af)",
    glowRgba: "rgba(59, 130, 246, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.38)",
  },
  {
    id: "lagoon",
    label: "青瓷湖水",
    tagline: "温润碧玉",
    gradStart: "#14b8a6",
    gradEnd: "#0f766e",
    gemColor: "#fef08a",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #2dd4bf, #115e59)",
    glowRgba: "rgba(20, 184, 166, 0.32)",
    strokeRim: "rgba(255, 255, 255, 0.35)",
  },
  {
    id: "sage",
    label: "竹影松石",
    tagline: "静谧书卷",
    gradStart: "#6b8f78",
    gradEnd: "#3d5a49",
    gemColor: "#fde68a",
    eyeColor: "#fafaf5",
    armBg: "radial-gradient(circle at 35% 30%, #86ac94, #3d5a49)",
    glowRgba: "rgba(107, 143, 120, 0.3)",
    strokeRim: "rgba(255, 255, 255, 0.3)",
  },
  {
    id: "berry",
    label: "丹霞莓果",
    tagline: "热烈明快",
    gradStart: "#f43f5e",
    gradEnd: "#be123c",
    gemColor: "#fde047",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #fb7185, #9f1239)",
    glowRgba: "rgba(244, 63, 94, 0.32)",
    strokeRim: "rgba(255, 255, 255, 0.36)",
  },
  {
    id: "citrus",
    label: "琥珀蜜橙",
    tagline: "暖阳活力",
    gradStart: "#fb923c",
    gradEnd: "#c2410c",
    gemColor: "#fef08a",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #fdba74, #c2410c)",
    glowRgba: "rgba(249, 115, 22, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.38)",
  },
  {
    id: "iris",
    label: "紫微星辰",
    tagline: "灵动灵感",
    gradStart: "#8b5cf6",
    gradEnd: "#5b21b6",
    gemColor: "#67e8f9",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #a78bfa, #5b21b6)",
    glowRgba: "rgba(139, 92, 246, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.36)",
  },
  {
    id: "prism",
    label: "琉璃光棱",
    tagline: "液态玻璃",
    gradStart: "#93c5fd",
    gradEnd: "#a78bfa",
    gemColor: "#ffffff",
    eyeColor: "#14223b",
    armBg: "radial-gradient(circle at 35% 30%, #bfdbfe, #818cf8)",
    glowRgba: "rgba(129, 140, 248, 0.42)",
    strokeRim: "rgba(255, 255, 255, 0.85)",
    isGlass: true,
  },
];

export const K_SKIN_MAP: Record<KSkinId, KSkinSpec> = Object.fromEntries(
  K_SKINS.map((item) => [item.id, item]),
) as Record<KSkinId, KSkinSpec>;

export const K_GESTURE_DURATION: Record<KGestureId, number> = {
  wave: 1.18,
  bounce: 0.88,
  spin: 1.04,
  wink: 0.92,
  heart: 1.4,
  bow: 1.1,
  peek: 1.48,
  dance: 1.6,
};

export const K_GESTURES: Array<{ id: KGestureId; label: string }> = [
  { id: "wave", label: "挥手" },
  { id: "bounce", label: "弹跳" },
  { id: "spin", label: "转圈" },
  { id: "wink", label: "眨眼" },
  { id: "heart", label: "比心" },
  { id: "bow", label: "鞠躬" },
  { id: "peek", label: "探头" },
  { id: "dance", label: "热舞" },
];

export type KGesturePose = {
  weight: number;
  x: number;
  y: number;
  rotate: number;
  spinDeg: number;
  scaleX: number;
  scaleY: number;
  waveDeg: number;
  waveOpacity: number;
  handsOpacity: number;
  handsPinch: number;
  wink: number;
  happy: boolean;
  accentKind: "none" | "heart" | "spark";
  accentOpacity: number;
  accentRise: number;
};

const smooth01 = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Computes physical pose offsets (percentage / degrees) for expressive K gestures. */
export function computeKGesturePose(kind: KGestureId, elapsedSeconds: number): KGesturePose {
  const duration = K_GESTURE_DURATION[kind];
  const t = Math.max(0, Math.min(1, elapsedSeconds / duration));
  const ramp = (a: number, b: number) => smooth01((t - a) / (b - a));
  const hold = (a: number, b: number, c: number, d: number) => ramp(a, b) - ramp(c, d);
  const weight = hold(0, 0.19, 0.76, 1);

  const pose: KGesturePose = {
    weight,
    x: 0,
    y: 0,
    rotate: 0,
    spinDeg: 0,
    scaleX: 1,
    scaleY: 1,
    waveDeg: 12,
    waveOpacity: 0,
    handsOpacity: 0,
    handsPinch: 0,
    wink: 0,
    happy: false,
    accentKind: "none",
    accentOpacity: 0,
    accentRise: 0,
  };

  let stretch = 0;

  switch (kind) {
    case "wave":
      pose.happy = weight > 0.35;
      pose.rotate = -7 * weight;
      pose.y = -2.5 * weight;
      pose.waveDeg = -32 + 20 * Math.sin(t * Math.PI * 5.5) * weight;
      pose.waveOpacity = weight;
      break;
    case "bounce": {
      const flight = (start: number, end: number) => {
        const u = (t - start) / (end - start);
        return Math.max(0, 4 * u * (1 - u));
      };
      pose.y = -15 * flight(0.16, 0.56) - 6 * flight(0.66, 0.89);
      stretch =
        -0.14 * hold(0, 0.11, 0.11, 0.22) +
        0.07 * hold(0.16, 0.22, 0.26, 0.38) -
        0.12 * hold(0.52, 0.62, 0.62, 0.73) -
        0.05 * hold(0.85, 0.91, 0.91, 1);
      pose.happy = t > 0.18 && t < 0.72;
      break;
    }
    case "spin":
      pose.spinDeg = -18 * ramp(0, 0.16) + 388 * ramp(0.16, 0.82) - 10 * ramp(0.82, 1);
      pose.y = -8 * Math.sin(ramp(0.16, 0.81) * Math.PI);
      stretch = -0.07 * hold(0.74, 0.84, 0.84, 1);
      pose.happy = t > 0.68 && t < 0.95;
      break;
    case "wink":
      pose.rotate = -11 * weight;
      pose.wink = hold(0.12, 0.28, 0.6, 0.78);
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.18, 0.36, 0.58, 0.9);
      pose.accentRise = hold(0.18, 0.9, 0.9, 1);
      break;
    case "heart":
      pose.happy = weight > 0.42;
      pose.rotate = -4 * weight;
      pose.handsOpacity = weight;
      pose.handsPinch = weight;
      pose.accentKind = "heart";
      pose.accentOpacity = hold(0.16, 0.32, 0.72, 0.92);
      pose.accentRise = hold(0.32, 0.95, 0.95, 1);
      break;
    case "bow": {
      const dip = hold(0.08, 0.38, 0.56, 0.88);
      pose.y = 6 * dip;
      stretch = -0.15 * dip + 0.04 * hold(0.76, 0.9, 0.9, 1);
      pose.handsOpacity = weight;
      pose.handsPinch = 0.5 * dip;
      pose.happy = dip > 0.55;
      break;
    }
    case "peek": {
      const sway = Math.sin(t * Math.PI * 2.5);
      pose.x = 7 * sway * weight;
      pose.y = 7 * hold(0.34, 0.48, 0.58, 0.74);
      pose.rotate = 6 * sway * weight;
      pose.happy = t > 0.68;
      break;
    }
    case "dance": {
      const beat = Math.sin(t * Math.PI * 6);
      const bounceBeat = Math.abs(Math.sin(t * Math.PI * 3));
      pose.x = 6 * beat * weight;
      pose.y = -7 * bounceBeat * weight;
      pose.rotate = 8 * beat * weight;
      stretch = 0.06 * (bounceBeat - 0.35) * weight;
      pose.happy = weight > 0.3;
      pose.waveDeg = -28 + 26 * beat;
      pose.waveOpacity = weight;
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.15, 0.32, 0.75, 0.95);
      pose.accentRise = hold(0.15, 0.95, 0.95, 1);
      break;
    }
  }

  pose.scaleY = Math.max(0.75, 1 + stretch);
  pose.scaleX = Math.max(0.75, 1 - stretch * 0.65);
  return pose;
}

const storageKeyOf = (userId: string) => `kongming-k-skin:${userId}`;

function readSavedSkin(userId: string): KSkinId {
  if (!userId || isGuestId(userId) || typeof window === "undefined") return "obsidian";
  try {
    const raw = window.localStorage.getItem(storageKeyOf(userId));
    if (raw && raw in K_SKIN_MAP) return raw as KSkinId;
  } catch {
    // ignore storage read failure
  }
  return "obsidian";
}

type KCompanionContextValue = {
  skin: KSkinId;
  setSkin: (skin: KSkinId) => void;
  activeGesture: KGestureId | null;
  gestureSeq: number;
  triggerGesture: (gesture: KGestureId) => void;
  clearGesture: () => void;
};

const DEFAULT_CONTEXT: KCompanionContextValue = {
  skin: "obsidian",
  setSkin: () => {},
  activeGesture: null,
  gestureSeq: 0,
  triggerGesture: () => {},
  clearGesture: () => {},
};

const KCompanionContext = createContext<KCompanionContextValue>(DEFAULT_CONTEXT);

/**
 * Provides workspace-wide K-Character skin preference (strictly non-persisted for guests)
 * and synchronizes live gesture previews across companion instances.
 */
export function KCompanionProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [skin, setSkinState] = useState<KSkinId>(() => readSavedSkin(userId));
  const [activeGesture, setActiveGesture] = useState<KGestureId | null>(null);
  const [gestureSeq, setGestureSeq] = useState(0);

  useEffect(() => {
    setSkinState(readSavedSkin(userId));
  }, [userId]);

  const setSkin = useCallback(
    (next: KSkinId) => {
      setSkinState(next);
      if (!userId || isGuestId(userId) || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(storageKeyOf(userId), next);
      } catch {
        // ignore quota limits
      }
    },
    [userId],
  );

  const triggerGesture = useCallback((gesture: KGestureId) => {
    setActiveGesture(gesture);
    setGestureSeq((n) => n + 1);
  }, []);

  const clearGesture = useCallback(() => {
    setActiveGesture(null);
    setGestureSeq(0);
  }, []);

  const value = useMemo<KCompanionContextValue>(
    () => ({ skin, setSkin, activeGesture, gestureSeq, triggerGesture, clearGesture }),
    [skin, setSkin, activeGesture, gestureSeq, triggerGesture, clearGesture],
  );

  return createElement(KCompanionContext.Provider, { value }, children);
}

export function useKCompanionAppearance() {
  return useContext(KCompanionContext);
}
