"use client";

import * as React from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, Info, Star, X, XCircle } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// 1. StarRating — Interactive 5-Star Rating with Hover Preview
// ============================================================================
const RATING_LABELS = ["", "Poor", "Fair", "Good", "Great", "Exceptional"];

export interface StarRatingProps {
  value?: number;
  defaultValue?: number;
  max?: number;
  onChange?: (rating: number) => void;
  showLabel?: boolean;
  className?: string;
}

export function StarRating({
  value,
  defaultValue = 4,
  max = 5,
  onChange,
  showLabel = true,
  className,
}: StarRatingProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const [hovered, setHovered] = React.useState<number | null>(null);
  const current = value !== undefined ? value : internal;
  const display = hovered ?? current;

  const pick = (n: number) => {
    if (value === undefined) setInternal(n);
    onChange?.(n);
  };

  return (
    <div className={cn("inline-flex flex-col items-center gap-2.5", className)}>
      <div
        role="radiogroup"
        aria-label="Rating"
        onMouseLeave={() => setHovered(null)}
        className="inline-flex items-center gap-1 rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-3 py-2"
      >
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
          const filled = n <= display;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={current === n}
              aria-label={`Rate ${n} out of ${max}`}
              onMouseEnter={() => setHovered(n)}
              onClick={() => pick(n)}
              className="p-0.5 transition-transform hover:scale-115 active:scale-95 cursor-pointer"
            >
              <Star
                className={cn(
                  "h-5 w-5 transition-colors",
                  filled
                    ? "fill-[var(--jude-warning)] text-[var(--jude-warning)]"
                    : "text-[var(--jude-fg-muted)]/50"
                )}
              />
            </button>
          );
        })}
      </div>
      {showLabel ? (
        <span className="font-mono text-[11px] text-[var(--jude-fg-muted)]">
          <span className="text-[var(--jude-fg)]">{display}/{max}</span> · {RATING_LABELS[display] ?? "Rated"}
        </span>
      ) : null}
    </div>
  );
}

// ============================================================================
// 2. OtpInput — 6-Digit Verification Code Input with Auto-Advance & Paste
// ============================================================================
export interface OtpInputProps {
  length?: number;
  defaultValue?: string;
  onComplete?: (code: string) => void;
  className?: string;
}

export function OtpInput({ length = 6, defaultValue = "482", onComplete, className }: OtpInputProps) {
  const [digits, setDigits] = React.useState<string[]>(() =>
    Array.from({ length }, (_, i) => defaultValue[i] ?? "")
  );
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);
  const isComplete = digits.every((d) => d.length === 1);

  const setDigit = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      setDigits(next);
      return;
    }
    const next = [...digits];
    for (let i = 0; i < clean.length && idx + i < length; i++) {
      next[idx + i] = clean[i]!;
    }
    setDigits(next);
    const focusIdx = Math.min(length - 1, idx + clean.length);
    refs.current[focusIdx]?.focus();
    if (next.every((d) => d.length === 1)) {
      onComplete?.(next.join(""));
    }
  };

  return (
    <div className={cn("inline-flex flex-col items-center gap-2.5", className)}>
      <div className="flex items-center gap-1.5">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={length}
            aria-label={`Digit ${i + 1}`}
            value={d}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) {
                refs.current[i - 1]?.focus();
              }
            }}
            className={cn(
              "h-11 w-10 rounded-xl border bg-[var(--jude-bg-elevated)] text-center font-mono text-sm font-semibold text-[var(--jude-fg)] outline-none transition-colors",
              d
                ? "border-[var(--jude-border-strong)]"
                : "border-[var(--jude-border)]",
              "focus:border-[var(--jude-fg)]"
            )}
          />
        ))}
      </div>
      <span className="font-mono text-[11px] text-[var(--jude-fg-muted)]">
        {isComplete ? (
          <span className="text-[var(--jude-success)]">● Code ready ({digits.join("")})</span>
        ) : (
          "Enter 6-digit verification code"
        )}
      </span>
    </div>
  );
}

// ============================================================================
// 3. CopySnippet — Inset-Tray Command / Code Copy Pill
// ============================================================================
export interface CopySnippetProps {
  command?: string;
  prefix?: string;
  className?: string;
}

const SNIPPET_RUNNERS = new Set(["npx", "pnpm", "npm", "yarn", "bun", "git", "curl", "node"]);
const SNIPPET_SUBCMDS = new Set(["init", "add", "login", "logout", "list", "update", "whoami", "install", "run"]);

function colorizeSnippetCommand(command: string): React.ReactNode {
  return command.split(/(\s+)/).map((part, idx) => {
    if (!part || /^\s+$/.test(part)) return <React.Fragment key={idx}>{part}</React.Fragment>;
    let cls = "text-[var(--jude-fg)]";
    if (part.startsWith("--") || (part.startsWith("-") && part.length > 1)) {
      cls = "text-violet-600 dark:text-violet-400";
    } else if (part.startsWith("<") && part.endsWith(">")) {
      cls = "text-rose-600 dark:text-rose-400";
    } else if (SNIPPET_RUNNERS.has(part)) {
      cls = "text-emerald-600 dark:text-emerald-400 font-medium";
    } else if (part === "jude-ui" || part.startsWith("@jude")) {
      cls = "text-sky-600 dark:text-sky-400 font-medium";
    } else if (SNIPPET_SUBCMDS.has(part)) {
      cls = "text-amber-600 dark:text-amber-300 font-medium";
    }
    return (
      <span key={idx} className={cls}>
        {part}
      </span>
    );
  });
}

export function CopySnippet({
  command = "npx @judeui/cli add button dialog",
  prefix = "$",
  className,
}: CopySnippetProps) {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      // clipboard unavailable
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-3 rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] py-1.5 pl-4 pr-1.5",
        className
      )}
    >
      <code className="truncate font-mono text-xs text-[var(--jude-fg)]">
        <span className="mr-2 select-none text-[var(--jude-fg-muted)]">{prefix}</span>
        {colorizeSnippetCommand(command)}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label="Copy command"
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-[var(--jude-bg)] border border-[var(--jude-border)] px-3 text-[11px] font-medium text-[var(--jude-fg)] hover:border-[var(--jude-border-strong)] transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-[var(--jude-success)]" /> Copied
          </>
        ) : (
          <>
            <Copy className="h-3 w-3 text-[var(--jude-fg-muted)]" /> Copy
          </>
        )}
      </button>
    </div>
  );
}

// ============================================================================
// 4. SegmentedControl — Pill Mode / Billing Switcher
// ============================================================================
export interface SegmentedOption {
  value: string;
  label: string;
  badge?: string;
}

export interface SegmentedControlProps {
  options: SegmentedOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  className?: string;
}

export function SegmentedControl({
  options,
  value,
  defaultValue,
  onChange,
  className,
}: SegmentedControlProps) {
  const [internal, setInternal] = React.useState(defaultValue ?? options[0]?.value ?? "");
  const current = value !== undefined ? value : internal;

  const select = (next: string) => {
    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  return (
    <div
      role="radiogroup"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-1",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === current;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => select(opt.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              active
                ? "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
                : "text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
            )}
          >
            <span>{opt.label}</span>
            {opt.badge ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.25 font-mono text-[9px]",
                  active
                    ? "bg-[var(--jude-primary-fg)]/15 text-[var(--jude-primary-fg)]"
                    : "bg-[var(--jude-bg)] text-[var(--jude-fg-muted)]"
                )}
              >
                {opt.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// 5. TagInput — Interactive Chip / Tag Builder
// ============================================================================
export interface TagInputProps {
  defaultTags?: string[];
  placeholder?: string;
  onChange?: (tags: string[]) => void;
  className?: string;
}

export function TagInput({
  defaultTags = ["react", "typescript", "tailwind-v4"],
  placeholder = "Add tag and press Enter...",
  onChange,
  className,
}: TagInputProps) {
  const [tags, setTags] = React.useState<string[]>(defaultTags);
  const [draft, setDraft] = React.useState("");

  const addTag = (raw: string) => {
    const clean = raw.trim().toLowerCase();
    if (!clean || tags.includes(clean)) return;
    const next = [...tags, clean];
    setTags(next);
    onChange?.(next);
    setDraft("");
  };

  const removeTag = (tag: string) => {
    const next = tags.filter((t) => t !== tag);
    setTags(next);
    onChange?.(next);
  };

  return (
    <div
      className={cn(
        "flex w-full max-w-md flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-2",
        className
      )}
    >
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--jude-fg)]"
        >
          <span>{tag}</span>
          <button
            type="button"
            aria-label={`Remove ${tag}`}
            onClick={() => removeTag(tag)}
            className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTag(draft);
          } else if (e.key === "Backspace" && !draft && tags.length > 0) {
            removeTag(tags[tags.length - 1]!);
          }
        }}
        placeholder={placeholder}
        className="min-w-[140px] flex-1 bg-transparent px-2 py-1 text-xs text-[var(--jude-fg)] outline-none placeholder:text-[var(--jude-fg-muted)]"
      />
    </div>
  );
}

// ============================================================================
// 6. Stepper — Interactive Multi-Step Progress Indicator
// ============================================================================
export interface StepperProps {
  steps?: string[];
  defaultStep?: number;
  className?: string;
}

export function Stepper({
  steps = ["Account", "Workspace", "Billing", "Launch"],
  defaultStep = 1,
  className,
}: StepperProps) {
  const [active, setActive] = React.useState(defaultStep);

  return (
    <div className={cn("w-full max-w-lg space-y-4", className)}>
      <ol className="flex items-center justify-between gap-2">
        {steps.map((label, i) => {
          const done = i < active;
          const current = i === active;
          return (
            <li key={label} className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={() => setActive(i)}
                className="flex items-center gap-2 text-left cursor-pointer"
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-medium transition-colors",
                    done
                      ? "border-[var(--jude-success)] bg-[var(--jude-success-soft)] text-[var(--jude-success)]"
                      : current
                        ? "border-[var(--jude-primary)] bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
                        : "border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] text-[var(--jude-fg-muted)]"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span
                  className={cn(
                    "hidden text-xs font-medium sm:inline",
                    current ? "text-[var(--jude-fg)]" : "text-[var(--jude-fg-muted)]"
                  )}
                >
                  {label}
                </span>
              </button>
              {i < steps.length - 1 ? (
                <div
                  className={cn(
                    "h-px flex-1 transition-colors",
                    done ? "bg-[var(--jude-success)]" : "bg-[var(--jude-border-strong)]"
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ============================================================================
// 7. AlertBanner — Studio Inline Callout with Dismiss
// ============================================================================
export interface AlertBannerProps {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  description?: string;
  dismissible?: boolean;
  className?: string;
}

export function AlertBanner({
  tone = "info",
  title = "Registry synced cleanly",
  description = "All 18 JudeUI Free & Pro manifests verified with zero breaking changes.",
  dismissible = true,
  className,
}: AlertBannerProps) {
  const [visible, setVisible] = React.useState(true);

  if (!visible) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        className="rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--jude-fg)] cursor-pointer"
      >
        Restore alert
      </button>
    );
  }

  const meta = {
    info: { icon: Info, accent: "text-[var(--jude-info)]" },
    success: { icon: CheckCircle2, accent: "text-[var(--jude-success)]" },
    warning: { icon: AlertTriangle, accent: "text-[var(--jude-warning)]" },
    danger: { icon: XCircle, accent: "text-[var(--jude-danger)]" },
  }[tone];
  const Icon = meta.icon;

  return (
    <div
      role="status"
      className={cn(
        "flex w-full max-w-md items-start gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-4",
        className
      )}
    >
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.accent)} />
      <div className="flex-1 space-y-0.5">
        <div className="text-xs font-semibold text-[var(--jude-fg)]">{title}</div>
        <div className="text-xs leading-relaxed text-[var(--jude-fg-muted)]">{description}</div>
      </div>
      {dismissible ? (
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss alert"
          className="rounded-full p-1 text-[var(--jude-fg-muted)] hover:bg-[var(--jude-bg)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

// ============================================================================
// 8. AvatarGroup — Overlapping Studio Avatar Stack
// ============================================================================
export interface AvatarGroupMember {
  name: string;
  initials: string;
  status?: "online" | "busy" | "offline";
}

export function AvatarGroup({
  members = [
    { name: "Alex Rivera", initials: "AR", status: "online" },
    { name: "Maya Chen", initials: "MC", status: "online" },
    { name: "Sam Patel", initials: "SP", status: "busy" },
    { name: "Jordan Kim", initials: "JK", status: "offline" },
  ],
  extraCount = 12,
  className,
}: {
  members?: AvatarGroupMember[];
  extraCount?: number;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center", className)}>
      <div className="flex -space-x-2.5">
        {members.map((m) => (
          <div
            key={m.name}
            title={m.name}
            className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--jude-bg)] bg-[var(--jude-bg-elevated)] font-mono text-xs font-semibold text-[var(--jude-fg)] transition-transform hover:z-10 hover:-translate-y-0.5"
          >
            <span>{m.initials}</span>
            {m.status ? (
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--jude-bg)]",
                  m.status === "online" && "bg-[var(--jude-success)]",
                  m.status === "busy" && "bg-[var(--jude-warning)]",
                  m.status === "offline" && "bg-[var(--jude-fg-muted)]"
                )}
              />
            ) : null}
          </div>
        ))}
        {extraCount > 0 ? (
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--jude-bg)] bg-[var(--jude-bg-muted)] font-mono text-[11px] font-medium text-[var(--jude-fg-secondary)]">
            +{extraCount}
          </div>
        ) : null}
      </div>
    </div>
  );
}
