import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { PorcelainModal, PorcelainSegmentedControl } from "./PorcelainPrimitives";

/** Porcelain container card preserving legacy `.lg-glass` hooks cleanly without frosted blur. */
export function GlassCard({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { spotlight?: boolean }) {
  return (
    <div {...props} className={`lg-glass ${className}`.trim()}>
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
  variant = "pill",
}: {
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  variant?: "pill" | "underline";
}) {
  return (
    <PorcelainSegmentedControl
      options={options}
      value={value}
      onChange={onChange}
      ariaLabel={ariaLabel}
      variant={variant}
    />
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
        <UploadCloud size={22} style={{ color: dragOver ? "var(--lg-accent)" : "var(--lg-ink-secondary)" }} />
        <strong style={{ fontSize: 13 }}>{title}</strong>
        <span style={{ fontSize: 11.5, color: "var(--lg-ink-muted)" }}>{hint}</span>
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
  return (
    <PorcelainModal open={open} title={title} ariaLabel={ariaLabel} onClose={onClose}>
      {children}
    </PorcelainModal>
  );
}
