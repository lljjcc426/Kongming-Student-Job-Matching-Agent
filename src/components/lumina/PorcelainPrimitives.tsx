import { GlassLens } from "@/components/liquid-glass/glass-lens";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { PanelRightClose, X } from "lucide-react";

type IndicatorRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
};

/**
 * Tracks the currently active tab/button inside a container and positions a
 * spring-animated selection indicator behind or beneath it.
 */
export function SelectionIndicator({
  containerRef,
  selectionKey,
  selector = '[aria-selected="true"], [data-active="true"]',
  variant = "pill",
}: {
  containerRef: RefObject<HTMLElement | null>;
  selectionKey: string | number;
  selector?: string;
  variant?: "pill" | "underline";
}) {
  const [rect, setRect] = useState<IndicatorRect>({ x: 0, y: 0, width: 0, height: 0, visible: false });

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(selector);
    if (!active) {
      setRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    if (aRect.width === 0 || aRect.height === 0) return;

    setRect({
      x: aRect.left - cRect.left + container.scrollLeft,
      y: aRect.top - cRect.top + container.scrollTop,
      width: aRect.width,
      height: aRect.height,
      visible: true,
    });
  }, [containerRef, selector]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return undefined;

    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    Array.from(container.children).forEach((child) => ro.observe(child));
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, selectionKey, containerRef]);

  return (
    <span
      aria-hidden="true"
      className={`ah-selection-indicator ah-selection-indicator--${variant}`}
      style={{
        opacity: rect.visible ? 1 : 0,
        width: `${rect.width}px`,
        height: variant === "underline" ? undefined : `${rect.height}px`,
        transform: `translate3d(${rect.x}px, ${variant === "underline" ? 0 : rect.y}px, 0)`,
      }}
    />
  );
}

/** Smooth CSS-grid accordion (0fr -> 1fr) adapted from pythc/agent-hub. */
export function FoldSection({
  open,
  className = "",
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`ah-fold ${className}`.trim()} data-open={open ? "true" : "false"} aria-hidden={!open}>
      <div className="ah-fold-inner">{children}</div>
    </div>
  );
}

export type StarterActionOption = {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
};

/** Empty thread starter greeting + single unified action pills. */
export function StarterActionsBar({
  greeting,
  subtitle,
  actions,
  items,
  onSelect,
}: {
  greeting: string;
  subtitle?: string;
  actions?: readonly string[];
  items?: readonly StarterActionOption[];
  onSelect?: (prompt: string) => void;
}) {
  const resolvedItems: StarterActionOption[] = items?.length
    ? [...items]
    : (actions ?? []).map((prompt) => ({
        label: prompt,
        onSelect: () => onSelect?.(prompt),
      }));

  return (
    <div className="ah-empty-wrap">
      <div className="ah-empty-head">
        <h2 className="ah-empty-greeting">{greeting}</h2>
        {subtitle ? <p className="ah-empty-sub">{subtitle}</p> : null}
      </div>
      <div className="ah-starter-row assistant-quick-row">
        {resolvedItems.map((item) => (
          <button
            key={item.label}
            type="button"
            className="ah-starter-btn"
            onClick={item.onSelect}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Segmented control backed by real bilalgursen/liquid-glass traveling GlassLens (pill) or underline track, preserving role="tab". */
export function PorcelainSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  variant = "pill",
  className = "",
}: {
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "pill" | "underline";
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  if (variant === "underline") {
    return (
      <div
        ref={trackRef}
        className={`ui-seg-track ah-seg-animated is-underline ${className}`.trim()}
        role="tablist"
        aria-label={ariaLabel}
      >
        <SelectionIndicator containerRef={trackRef} selectionKey={value} variant="underline" />
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={opt.value === value}
            className="ui-seg-item"
            onClick={() => onChange(opt.value)}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      data-glass-host=""
      className={`relative isolate inline-flex items-center gap-1.5 rounded-full bg-black/[0.055] p-1.5 ${className}`.trim()}
      role="tablist"
      aria-label={ariaLabel}
    >
      <GlassLens value={value} orientation="horizontal" />
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(opt.value)}
            className={`relative inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors duration-200 outline-none select-none [[data-glass-moving]_&]:transition-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${
              selected
                ? "text-neutral-900 [[data-glass-traveling]_&]:text-neutral-500"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            {selected ? (
              <span
                aria-hidden
                data-glass-highlight=""
                className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08)] [[data-glass-moving]_&]:opacity-0"
              />
            ) : null}
            {opt.icon ? <span className="relative z-20 flex">{opt.icon}</span> : null}
            <span className="relative z-20">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Docked / slide-over Porcelain inspector workbench drawer (.ah-workbench). */
export function WorkbenchDrawer({
  open,
  title,
  ariaLabel,
  onClose,
  headerExtra,
  className = "",
  children,
}: {
  open: boolean;
  title?: string;
  ariaLabel?: string;
  onClose?: () => void;
  headerExtra?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  if (!open) return null;

  return (
    <aside className={`ah-workbench ${className}`.trim()} aria-label={ariaLabel || title || "检查面板"}>
      <header className="ah-bench-header">
        <div className="ah-bench-header-main">
          {title ? <strong className="ah-bench-title">{title}</strong> : null}
          {headerExtra}
        </div>
        {onClose ? (
          <button
            type="button"
            className="ah-bench-close"
            onClick={onClose}
            aria-label="收起检查面板"
            title="收起检查面板"
          >
            <PanelRightClose size={15} />
          </button>
        ) : null}
      </header>
      <div className="ah-bench-body">{children}</div>
    </aside>
  );
}

/** Accessible Porcelain modal portal with Escape and backdrop dismissal. */
export function PorcelainModal({
  open,
  title,
  ariaLabel,
  onClose,
  className = "",
  children,
}: {
  open: boolean;
  title: string;
  ariaLabel?: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="ui-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className={`ui-modal ${className}`.trim()} role="dialog" aria-modal="true" aria-label={ariaLabel || title}>
        <div className="ui-modal-head">
          <strong>{title}</strong>
          <button type="button" className="ui-btn ui-btn--quiet ui-icon-btn" aria-label="关闭" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="ui-modal-body">{children}</div>
      </section>
    </div>,
    document.body,
  );
}
