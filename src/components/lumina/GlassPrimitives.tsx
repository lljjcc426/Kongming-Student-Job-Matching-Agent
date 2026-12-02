import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Loader2, UploadCloud, X } from "lucide-react";
import { useSpotlight } from "./useMotion";

export function GlassCard({
  spotlight = false,
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { spotlight?: boolean }) {
  const spot = useSpotlight();
  return (
    <div
      {...props}
      onPointerMove={spotlight ? (e) => { spot.onPointerMove(e); props.onPointerMove?.(e); } : props.onPointerMove}
      onPointerLeave={spotlight ? (e) => { spot.onPointerLeave(e); props.onPointerLeave?.(e); } : props.onPointerLeave}
      className={`lg-glass ${spotlight ? "lg-spotlight" : ""} ${className}`.trim()}
    >
      {children}
    </div>
  );
}

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: "primary" | "secondary" | "quiet" | "danger";
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  icon?: ReactNode;
}

export function GlassButton({
  tone = "secondary",
  size = "md",
  busy = false,
  disabled,
  icon,
  className = "",
  children,
  ...props
}: GlassButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`ui-btn ui-btn--${tone} ui-btn--${size} ${className}`.trim()}
    >
      {busy ? <Loader2 size={14} className="spin-icon" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export function GlassIconButton({
  label,
  tone = "secondary",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: "primary" | "secondary" | "quiet" | "danger";
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={`ui-btn ui-btn--${tone} ui-icon-btn ${className}`.trim()}
    >
      {children}
    </button>
  );
}

export interface GlassInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
}

export function GlassInput({ label, hint, error, icon, trailing, className = "", ...props }: GlassInputProps) {
  return (
    <div className={`ui-field ${className}`.trim()}>
      {label ? (
        <label className="ui-field-label">
          <span>{label}</span>
          {hint ? <small>{hint}</small> : null}
        </label>
      ) : null}
      <div className={`ui-input-shell ${error ? "is-error" : ""}`}>
        {icon ? <span style={{ display: "inline-flex", flexShrink: 0 }}>{icon}</span> : null}
        <input {...props} />
        {trailing}
      </div>
      {error ? <span className="ui-field-hint is-error">{error}</span> : null}
    </div>
  );
}

export interface GlassTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function GlassTextarea({ label, hint, error, className = "", ...props }: GlassTextareaProps) {
  return (
    <div className={`ui-field ${className}`.trim()}>
      {label ? (
        <label className="ui-field-label">
          <span>{label}</span>
          {hint ? <small>{hint}</small> : null}
        </label>
      ) : null}
      <div className={`ui-input-shell is-textarea ${error ? "is-error" : ""}`}>
        <textarea {...props} />
      </div>
      {error ? <span className="ui-field-hint is-error">{error}</span> : null}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="ui-seg-track" role="tablist" aria-label={ariaLabel}>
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

export function StatusBadge({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`ui-badge ui-badge--${tone}`}>
      {dot ? <span className="ui-badge-dot" aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}

export function FileDropzone({
  accept,
  title,
  hint,
  disabled,
  className = "",
  onFile,
}: {
  accept?: string;
  title: string;
  hint: string;
  disabled?: boolean;
  className?: string;
  onFile: (file: File) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        disabled={disabled}
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) onFile(picked);
          event.currentTarget.value = "";
        }}
      />
      <div
        className={`ui-dropzone ${dragOver ? "is-dragover" : ""}`}
        role="button"
        tabIndex={0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(event) => {
          if (!disabled && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const dropped = event.dataTransfer.files?.[0];
          if (!disabled && dropped) onFile(dropped);
        }}
      >
        <UploadCloud size={22} style={{ color: dragOver ? "var(--accent-blue)" : "var(--ink-secondary)" }} />
        <strong style={{ fontSize: 13 }}>{title}</strong>
        <span style={{ fontSize: 11.5, color: "var(--ink-tertiary)" }}>{hint}</span>
      </div>
    </div>
  );
}

export function GlassModal({
  open,
  title,
  ariaLabel,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  ariaLabel?: string;
  onClose: () => void;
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
    <div className="ui-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="lg-glass ui-modal" role="dialog" aria-modal="true" aria-label={ariaLabel || title}>
        <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <strong style={{ fontSize: 16, letterSpacing: "-0.02em" }}>{title}</strong>
          <GlassIconButton label="关闭" tone="quiet" onClick={onClose}>
            <X size={16} />
          </GlassIconButton>
        </div>
        <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", gap: 12 }}>
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}
