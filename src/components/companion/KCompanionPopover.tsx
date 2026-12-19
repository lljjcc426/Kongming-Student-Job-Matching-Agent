import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import {
  K_GESTURES,
  K_SKINS,
  useKCompanionAppearance,
  type KGestureId,
  type KSkinId,
} from "../../features/companion/kCompanionSkins";
import type { CompanionPhase } from "../../features/companion/companionState";
import KCharacter from "./KCharacter";
import { GlassIconButton } from "../lumina/GlassPrimitives";

type KCompanionPopoverProps = {
  open: boolean;
  onClose: () => void;
  phase: CompanionPhase;
  previewPhase: CompanionPhase | null;
  onPreviewPhaseChange: (next: CompanionPhase | null) => void;
  anchorClassName?: string;
};

const PREVIEW_STATES: Array<{ id: CompanionPhase | null; label: string }> = [
  { id: null, label: "跟随真实" },
  { id: "listening", label: "收听" },
  { id: "thinking", label: "思考" },
  { id: "speaking", label: "播报" },
  { id: "completed", label: "开心" },
  { id: "error", label: "晕眩" },
];

/**
 * Floating Liquid Glass customization card allowing users to switch among 8 K-Character skins,
 * trigger 12 physical spring gestures, and audition live companion states without leaving the view.
 */
export default function KCompanionPopover({
  open,
  onClose,
  phase,
  previewPhase,
  onPreviewPhaseChange,
  anchorClassName = "",
}: KCompanionPopoverProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const { skin, setSkin, activeGesture, gestureSeq, triggerGesture, clearGesture } = useKCompanionAppearance();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (cardRef.current?.contains(target)) return;
      if (target.closest("[data-k-popover-trigger]")) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const activeSkinMeta = K_SKINS.find((item) => item.id === skin) ?? K_SKINS[0];
  const shownPhase = previewPhase ?? phase;

  return (
    <>
      <div className="k-customizer-backdrop" aria-hidden="true" onClick={onClose} />
      <div
        ref={cardRef}
        role="dialog"
        aria-label="K 小人外观与动效工坊"
        className={`k-customizer-popover ${anchorClassName}`.trim()}
        data-testid="k-companion-popover"
      >
        <div className="k-customizer-head">
          <div>
            <strong>K 形象与动效</strong>
            <small>{activeSkinMeta.label} · {activeSkinMeta.tagline}</small>
          </div>
          <GlassIconButton tone="quiet" label="关闭形象工坊" onClick={onClose}>
            <X size={15} />
          </GlassIconButton>
        </div>

        <div className="k-customizer-stage">
          <KCharacter
            phase={shownPhase}
            skin={skin}
            gesture={activeGesture ?? undefined}
            gestureTrigger={gestureSeq}
            activeAudio={shownPhase === "listening" || shownPhase === "speaking"}
            size="lg"
            trackPointer
            interactive
          />
        </div>

        <div className="k-customizer-section">
          <span className="k-customizer-label">配色材质（{K_SKINS.length} 款）</span>
          <div className="k-customizer-swatches" role="group" aria-label="选择 K 小人配色">
            {K_SKINS.map((item) => {
              const selected = item.id === skin;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`k-skin-swatch ${selected ? "is-selected" : ""}`}
                  aria-label={`${item.label}（${item.tagline}）`}
                  title={`${item.label} · ${item.tagline}`}
                  aria-pressed={selected}
                  onClick={() => setSkin(item.id as KSkinId)}
                >
                  <KCharacter
                    phase="idle"
                    skin={item.id}
                    size="sm"
                    interactive={false}
                    trackPointer={false}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="k-customizer-section">
          <span className="k-customizer-label">动作与表情</span>
          <div className="k-customizer-actions" role="group" aria-label="触发 K 小人动作">
            {K_GESTURES.map((g) => (
              <button
                key={g.id}
                type="button"
                className="k-action-chip"
                onClick={() => triggerGesture(g.id as KGestureId)}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="k-customizer-section">
          <span className="k-customizer-label">状态试看</span>
          <div className="k-customizer-states" role="group" aria-label="试看 K 小人状态">
            {PREVIEW_STATES.map((item) => {
              const active = previewPhase === item.id;
              return (
                <button
                  key={item.label}
                  type="button"
                  className={`k-state-chip ${active ? "is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    clearGesture();
                    onPreviewPhaseChange(item.id);
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
