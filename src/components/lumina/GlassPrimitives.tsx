import { GlassButton as LiquidGlassButton } from "@/components/liquid-glass/glass-button";
import { GlassInput as LiquidGlassInput } from "@/components/liquid-glass/glass-input";
import { GlassLens } from "@/components/liquid-glass/glass-lens";
import type { GlassOptics } from "@/components/liquid-glass/glass-layer";
import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type ComponentProps,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { PorcelainModal, PorcelainSegmentedControl } from "./PorcelainPrimitives";

export { GlassLens };

/** Readable Liquid Glass surface container; reserve WebGL GlassCard for small floating focal cards over colour. */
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

export interface GlassButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  tone?: "primary" | "secondary" | "quiet" | "danger";
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  icon?: ReactNode;
  iconPosition?: "start" | "end";
}

export function GlassButton({
  tone = "secondary",
  size = "md",
  busy = false,
  disabled,
  icon,
  iconPosition = "start",
  className = "",
  children,
  type = "button",
  ...props
}: GlassButtonProps) {
  if (tone === "quiet") {
    return (
      <button
        type={type}
        {...props}
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        className={`ui-btn ui-btn--quiet ui-btn--${size} ${className}`.trim()}
      >
        {busy ? <Loader2 size={14} className="spin-icon" aria-hidden="true" /> : iconPosition === "start" ? icon : null}
        {children}
        {!busy && iconPosition === "end" ? icon : null}
      </button>
    );
  }

  const toneClasses =
    tone === "primary"
      ? "bg-gradient-to-b from-[#238cff] to-[#0a6fe8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_4px_14px_-4px_rgba(10,111,232,0.38)] hover:brightness-105 disabled:opacity-55"
      : tone === "danger"
        ? "bg-[#ffeef2] text-[#be123c] border border-[#fecdd8] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_8px_-3px_rgba(225,29,72,0.2)]"
        : "";

  const material = tone === "secondary" ? "clear" : "tinted";

  return (
    <LiquidGlassButton
      type={type}
      material={material}
      tint={tone === "primary" ? 0.78 : undefined}
      size={size}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      icon={busy ? <Loader2 size={14} className="spin-icon" aria-hidden="true" /> : icon}
      iconPosition={iconPosition}
      className={`${toneClasses} ${className}`.trim()}
      {...(props as Omit<ComponentProps<typeof LiquidGlassButton>, "children" | "className" | "size" | "material" | "icon" | "iconPosition" | "type">)}
    >
      {children}
    </LiquidGlassButton>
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
  if (tone === "quiet") {
    return (
      <button
        type="button"
        title={label}
        aria-label={label}
        {...props}
        className={`ui-btn ui-btn--quiet ui-icon-btn ${className}`.trim()}
      >
        {children}
      </button>
    );
  }

  return (
    <LiquidGlassButton
      type="button"
      material={tone === "secondary" ? "clear" : "tinted"}
      size="sm"
      title={label}
      aria-label={label}
      className={`w-8 !px-0 ${tone === "primary" ? "bg-[#0a6fe8] text-white" : ""} ${className}`.trim()}
      {...(props as Omit<ComponentProps<typeof LiquidGlassButton>, "children" | "className" | "size" | "material" | "type">)}
    >
      {children}
    </LiquidGlassButton>
  );
}

export interface GlassInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  size?: "sm" | "md" | "lg";
  clearable?: boolean;
  clearLabel?: string;
  material?: "clear" | "tinted";
  optics?: GlassOptics;
  onValueChange?: (value: string) => void;
}

export function GlassInput({
  label,
  hint,
  error,
  icon,
  trailing,
  size = "md",
  clearable = true,
  clearLabel = "清空",
  material = "clear",
  optics,
  onValueChange,
  onChange,
  className = "",
  ...props
}: GlassInputProps) {
  return (
    <div className={`ui-field ${className}`.trim()}>
      {label ? (
        <label className="ui-field-label">
          <span>{label}</span>
          {hint ? <small>{hint}</small> : null}
        </label>
      ) : null}
      <LiquidGlassInput
        size={size}
        material={material}
        optics={optics}
        start={icon}
        end={trailing}
        clearable={clearable}
        clearLabel={clearLabel}
        className={`w-full ${error ? "ring-2 ring-rose-500/60" : ""}`}
        aria-invalid={props["aria-invalid"] ?? (error ? true : undefined)}
        onChange={onChange}
        onValueChange={(next, details) => {
          onValueChange?.(next);
          if (details.reason === "clear-press" && onChange) {
            onChange({
              target: { value: next },
              currentTarget: { value: next },
            } as unknown as ChangeEvent<HTMLInputElement>);
          }
        }}
        {...(props as Omit<
          ComponentProps<typeof LiquidGlassInput>,
          "size" | "material" | "optics" | "start" | "end" | "clearable" | "clearLabel" | "className" | "onValueChange" | "onChange"
        >)}
      />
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
      <span className="whitespace-nowrap">{children}</span>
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
