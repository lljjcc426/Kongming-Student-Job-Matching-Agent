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
  | "dance"
  | "jelly"
  | "float"
  | "nod"
  | "shy";

export type KSkinSpec = {
  id: KSkinId;
  label: string;
  tagline: string;
  gradStart: string;
  gradMid: string;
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
    tagline: "深邃琉璃",
    gradStart: "#4d5564",
    gradMid: "#2b3240",
    gradEnd: "#131822",
    gemColor: "#0a84ff",
    eyeColor: "#f6f4ec",
    armBg: "radial-gradient(circle at 35% 30%, #586275, #181d27)",
    glowRgba: "rgba(30, 41, 59, 0.28)",
    strokeRim: "rgba(255, 255, 255, 0.72)",
  },
  {
    id: "cobalt",
    label: "晴空钴蓝",
    tagline: "清透科技",
    gradStart: "#6ba4ff",
    gradMid: "#3b82f6",
    gradEnd: "#1d4ed8",
    gemColor: "#67e8f9",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #60a5fa, #1e40af)",
    glowRgba: "rgba(59, 130, 246, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.82)",
  },
  {
    id: "lagoon",
    label: "青瓷湖水",
    tagline: "温润碧玉",
    gradStart: "#4dd5c7",
    gradMid: "#14b8a6",
    gradEnd: "#0d6f68",
    gemColor: "#fef08a",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #2dd4bf, #115e59)",
    glowRgba: "rgba(20, 184, 166, 0.32)",
    strokeRim: "rgba(255, 255, 255, 0.8)",
  },
  {
    id: "sage",
    label: "竹影松石",
    tagline: "静谧书卷",
    gradStart: "#97b8a2",
    gradMid: "#6b8f78",
    gradEnd: "#3d5a49",
    gemColor: "#fde68a",
    eyeColor: "#fafaf5",
    armBg: "radial-gradient(circle at 35% 30%, #86ac94, #3d5a49)",
    glowRgba: "rgba(107, 143, 120, 0.3)",
    strokeRim: "rgba(255, 255, 255, 0.76)",
  },
  {
    id: "berry",
    label: "丹霞莓果",
    tagline: "热烈明快",
    gradStart: "#fb7185",
    gradMid: "#e13455",
    gradEnd: "#a81238",
    gemColor: "#fde047",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #fb7185, #9f1239)",
    glowRgba: "rgba(244, 63, 94, 0.32)",
    strokeRim: "rgba(255, 255, 255, 0.8)",
  },
  {
    id: "citrus",
    label: "琥珀蜜橙",
    tagline: "暖阳活力",
    gradStart: "#fdb06d",
    gradMid: "#f97316",
    gradEnd: "#bd410b",
    gemColor: "#fef08a",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #fdba74, #c2410c)",
    glowRgba: "rgba(249, 115, 22, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.82)",
  },
  {
    id: "iris",
    label: "紫微星辰",
    tagline: "灵动灵感",
    gradStart: "#b292fa",
    gradMid: "#8b5cf6",
    gradEnd: "#5b21b6",
    gemColor: "#67e8f9",
    eyeColor: "#ffffff",
    armBg: "radial-gradient(circle at 35% 30%, #a78bfa, #5b21b6)",
    glowRgba: "rgba(139, 92, 246, 0.34)",
    strokeRim: "rgba(255, 255, 255, 0.8)",
  },
  {
    id: "prism",
    label: "琉璃光棱",
    tagline: "液态玻璃",
    gradStart: "#c7e2ff",
    gradMid: "#93c5fd",
    gradEnd: "#9b8af8",
    gemColor: "#ffffff",
    eyeColor: "#14223b",
    armBg: "radial-gradient(circle at 35% 30%, #bfdbfe, #818cf8)",
    glowRgba: "rgba(129, 140, 248, 0.4)",
    strokeRim: "rgba(255, 255, 255, 0.92)",
    isGlass: true,
  },
];

export const K_SKIN_MAP: Record<KSkinId, KSkinSpec> = Object.fromEntries(
  K_SKINS.map((item) => [item.id, item]),
) as Record<KSkinId, KSkinSpec>;

export const K_GESTURE_DURATION: Record<KGestureId, number> = {
  wave: 1.22,
  bounce: 0.9,
  spin: 1.06,
  wink: 0.94,
  heart: 1.44,
  bow: 1.12,
  peek: 1.56,
  dance: 1.66,
  jelly: 1.18,
  float: 1.62,
  nod: 0.96,
  shy: 1.42,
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
  { id: "jelly", label: "果冻" },
  { id: "float", label: "悬浮" },
  { id: "nod", label: "点头" },
  { id: "shy", label: "害羞" },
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
  leftHandX: number;
  leftHandY: number;
  rightHandX: number;
  rightHandY: number;
  wink: number;
  happy: boolean;
  blush: number;
  sheenBoost: boolean;
  accentKind: "none" | "heart" | "spark";
  accentOpacity: number;
  accentRise: number;
};

const smooth01 = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Computes physical pose offsets (percentage / degrees) for expressive liquid-glass K gestures. */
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
    leftHandX: 0,
    leftHandY: 0,
    rightHandX: 0,
    rightHandY: 0,
    wink: 0,
    happy: false,
    blush: 0,
    sheenBoost: false,
    accentKind: "none",
    accentOpacity: 0,
    accentRise: 0,
  };

  let stretch = 0;

  switch (kind) {
    case "wave":
      pose.happy = weight > 0.35;
      pose.rotate = -7.5 * weight;
      pose.y = -2.5 * weight;
      pose.waveDeg = -36 + 24 * Math.sin(t * Math.PI * 5.8) * weight;
      pose.waveOpacity = weight;
      break;
    case "bounce": {
      const flight = (start: number, end: number) => {
        const u = (t - start) / (end - start);
        return Math.max(0, 4 * u * (1 - u));
      };
      pose.y = -15.5 * flight(0.16, 0.56) - 6.5 * flight(0.66, 0.89);
      stretch =
        -0.15 * hold(0, 0.11, 0.11, 0.22) +
        0.08 * hold(0.16, 0.22, 0.26, 0.38) -
        0.13 * hold(0.52, 0.62, 0.62, 0.73) -
        0.06 * hold(0.85, 0.91, 0.91, 1);
      pose.happy = t > 0.18 && t < 0.74;
      pose.sheenBoost = t > 0.15 && t < 0.62;
      break;
    }
    case "spin":
      pose.spinDeg = -18 * ramp(0, 0.16) + 388 * ramp(0.16, 0.82) - 10 * ramp(0.82, 1);
      pose.y = -8.5 * Math.sin(ramp(0.16, 0.81) * Math.PI);
      stretch = -0.08 * hold(0.74, 0.84, 0.84, 1);
      pose.happy = t > 0.68 && t < 0.95;
      pose.sheenBoost = true;
      break;
    case "wink":
      pose.rotate = -11 * weight;
      pose.wink = hold(0.12, 0.28, 0.6, 0.78);
      pose.blush = 0.55 * weight;
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.18, 0.36, 0.58, 0.9);
      pose.accentRise = hold(0.18, 0.9, 0.9, 1);
      break;
    case "heart":
      pose.happy = weight > 0.42;
      pose.rotate = -4 * weight;
      pose.handsOpacity = weight;
      pose.handsPinch = weight;
      pose.leftHandX = 112 * weight;
      pose.leftHandY = -44 * weight;
      pose.rightHandX = -102 * weight;
      pose.rightHandY = -44 * weight;
      pose.blush = 0.75 * weight;
      pose.accentKind = "heart";
      pose.accentOpacity = hold(0.16, 0.32, 0.72, 0.92);
      pose.accentRise = hold(0.32, 0.95, 0.95, 1);
      break;
    case "bow": {
      const dip = hold(0.08, 0.38, 0.56, 0.88);
      pose.y = 6 * dip;
      stretch = -0.15 * dip + 0.045 * hold(0.76, 0.9, 0.9, 1);
      pose.handsOpacity = weight;
      pose.handsPinch = 0.5 * dip;
      pose.leftHandX = 52 * dip;
      pose.leftHandY = 6 * dip;
      pose.rightHandX = -46 * dip;
      pose.rightHandY = 6 * dip;
      pose.happy = dip > 0.52;
      break;
    }
    case "peek": {
      // Roppo-inspired cover-eyes-and-peek gesture with independent hands
      const cover = hold(0.04, 0.22, 0.66, 0.84);
      const peekOne = hold(0.34, 0.46, 0.56, 0.68);
      pose.handsOpacity = weight;
      pose.leftHandX = 72 * cover;
      pose.leftHandY = -168 * cover;
      pose.rightHandX = -124 * cover;
      pose.rightHandY = -168 * cover + 118 * peekOne;
      pose.rotate = 9.5 * peekOne - 4.5 * cover;
      stretch = -0.07 * cover + 0.06 * hold(0.68, 0.81, 0.84, 1);
      pose.happy = t > 0.7 && t < 0.93;
      pose.blush = 0.45 * peekOne;
      break;
    }
    case "dance": {
      const beat = Math.sin(t * Math.PI * 5);
      const bounceBeat = Math.abs(Math.sin(t * Math.PI * 2.5));
      pose.x = 5.5 * beat * weight;
      pose.y = -7.5 * bounceBeat * weight;
      pose.rotate = 10 * beat * weight;
      stretch = 0.07 * (bounceBeat - 0.35) * weight;
      pose.happy = weight > 0.3;
      pose.handsOpacity = weight;
      pose.leftHandX = -22 * weight;
      pose.leftHandY = -98 * (0.65 * weight + 0.55 * beat * weight);
      pose.rightHandX = 18 * weight;
      pose.rightHandY = -98 * (0.65 * weight - 0.55 * beat * weight);
      pose.sheenBoost = true;
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.15, 0.32, 0.75, 0.95);
      pose.accentRise = hold(0.15, 0.95, 0.95, 1);
      break;
    }
    case "jelly": {
      // Damped liquid-glass squash/stretch wobble
      const env = Math.exp(-3.6 * t) * Math.min(1, t * 12);
      const osc = Math.sin(t * Math.PI * 8.5);
      stretch = 0.2 * env * osc;
      pose.rotate = 8.5 * env * Math.cos(t * Math.PI * 7.5);
      pose.y = -4 * env * Math.max(0, osc);
      pose.happy = t > 0.08 && t < 0.55;
      pose.sheenBoost = true;
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.12, 0.26, 0.58, 0.85);
      pose.accentRise = hold(0.12, 0.82, 0.82, 1);
      break;
    }
    case "float": {
      // Weightless hover drift tailored for translucent glass body
      const lift = hold(0, 0.26, 0.74, 1);
      const drift = Math.sin(t * Math.PI * 3);
      pose.y = -13 * lift + 2.8 * drift * lift;
      pose.x = 3.2 * Math.sin(t * Math.PI * 2) * lift;
      pose.rotate = 5.5 * drift * lift;
      stretch = 0.045 * lift;
      pose.happy = t > 0.25 && t < 0.78;
      pose.sheenBoost = true;
      pose.accentKind = "spark";
      pose.accentOpacity = hold(0.2, 0.38, 0.7, 0.92);
      pose.accentRise = hold(0.2, 0.92, 0.92, 1);
      break;
    }
    case "nod": {
      // Double crisp affirmative nod with happy bounce
      const n1 = hold(0.08, 0.22, 0.26, 0.4);
      const n2 = hold(0.46, 0.6, 0.64, 0.78);
      const dip = n1 + 0.85 * n2;
      pose.y = 5.5 * dip;
      stretch = -0.11 * dip;
      pose.rotate = 3 * dip;
      pose.happy = dip > 0.35;
      pose.blush = 0.45 * weight;
      break;
    }
    case "shy": {
      // Bashful crouch, side-to-side sway, hands tucked near cheeks, rosy blush
      const sway = Math.sin(t * Math.PI * 4) * weight;
      pose.y = 3.5 * weight;
      pose.x = 4 * sway;
      pose.rotate = 7 * sway - 3 * weight;
      stretch = -0.09 * weight;
      pose.handsOpacity = weight;
      pose.leftHandX = 48 * weight;
      pose.leftHandY = -102 * weight;
      pose.rightHandX = -68 * weight;
      pose.rightHandY = -102 * weight;
      pose.blush = 0.95 * weight;
      pose.happy = t > 0.2 && t < 0.82;
      pose.accentKind = "heart";
      pose.accentOpacity = hold(0.24, 0.4, 0.72, 0.92);
      pose.accentRise = hold(0.28, 0.94, 0.94, 1);
      break;
    }
  }

  pose.scaleY = Math.max(0.74, 1 + stretch);
  pose.scaleX = Math.max(0.74, 1 - stretch * 0.68);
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
