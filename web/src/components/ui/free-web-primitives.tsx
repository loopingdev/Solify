"use client";

import * as React from "react";
import { ArrowRight, Check, Command, X } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// 1. AnnouncementBanner — Dismissible Release / Changelog Bar
// ============================================================================
export function AnnouncementBanner({
  badge = "NEW",
  message = "JudeUI 2.4 is live — 140 SVG icons, 36 Web Audio sounds & Pro Button Effects.",
  ctaLabel = "Explore",
  color = "#e4e4e7",
  className,
}: {
  badge?: string;
  message?: string;
  ctaLabel?: string;
  color?: string;
  className?: string;
}) {
  const [dismissed, setDismissed] = React.useState(false);

  if (dismissed) {
    return (
      <button
        type="button"
        onClick={() => setDismissed(false)}
        className="rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-4 py-1.5 font-mono text-xs text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
      >
        Show Announcement Banner
      </button>
    );
  }

  return (
    <div
      className={cn(
        "flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-4 py-2.5 text-xs",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          style={{ backgroundColor: color, color: "#111111" }}
          className="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider"
        >
          {badge}
        </span>
        <span className="truncate text-[var(--jude-fg)]">{message}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 font-medium text-[var(--jude-fg)]">
          {ctaLabel} <ArrowRight className="h-3 w-3" />
        </span>
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={() => setDismissed(true)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--jude-fg-muted)] hover:bg-[var(--jude-bg)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 2. OtpVerificationInput — 6-Digit 2FA / Email OTP Code Input
// ============================================================================
export function OtpVerificationInput({
  length = 6,
  color = "#e4e4e7",
  className,
}: {
  length?: number;
  color?: string;
  className?: string;
}) {
  const [digits, setDigits] = React.useState<string[]>(Array.from({ length }, () => ""));
  const refs = React.useRef<Array<HTMLInputElement | null>>([]);
  const code = digits.join("");
  const complete = code.length === length;

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => prev.map((d, i) => (i === index ? "" : d)));
      return;
    }
    const chars = clean.slice(0, length - index).split("");
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((ch, offset) => {
        next[index + offset] = ch;
      });
      return next;
    });
    const nextFocus = Math.min(length - 1, index + chars.length);
    refs.current[nextFocus]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="flex items-center gap-2">
        {digits.map((val, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={length}
            aria-label={`Digit ${idx + 1}`}
            value={val}
            onChange={(e) => updateDigit(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            style={val ? { borderColor: color } : undefined}
            className="h-12 w-10 rounded-xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] text-center font-mono text-base font-semibold text-[var(--jude-fg)] outline-none focus:ring-2 focus:ring-[var(--jude-ring)] transition-colors"
          />
        ))}
      </div>
      <div className="flex items-center gap-2 font-mono text-[11px]">
        {complete ? (
          <span className="inline-flex items-center gap-1 text-[#34d399]">
            <Check className="h-3.5 w-3.5" /> Code {code} verified
          </span>
        ) : (
          <span className="text-[var(--jude-fg-muted)]">Enter or paste 6-digit verification code</span>
        )}
        {code.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setDigits(Array.from({ length }, () => ""));
              refs.current[0]?.focus();
            }}
            className="text-[var(--jude-fg-muted)] underline hover:text-[var(--jude-fg)] cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 3. TagInputField — Interactive Multi-Tag Chip Input
// ============================================================================
export function TagInputField({
  initialTags = ["Next.js", "TypeScript", "Tailwind v4"],
  color = "#e4e4e7",
  className,
}: {
  initialTags?: string[];
  color?: string;
  className?: string;
}) {
  const [tags, setTags] = React.useState<string[]>(initialTags);
  const [draft, setDraft] = React.useState("");

  const addTag = (raw: string) => {
    const val = raw.trim().replace(/,$/, "");
    if (!val || tags.includes(val)) {
      setDraft("");
      return;
    }
    setTags((prev) => [...prev, val]);
    setDraft("");
  };

  return (
    <div
      className={cn(
        "w-full max-w-md rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag}
            style={{ borderColor: color }}
            className="inline-flex items-center gap-1.5 rounded-full border bg-[var(--jude-bg)] px-2.5 py-1 text-xs font-medium text-[var(--jude-fg)]"
          >
            <span>{tag}</span>
            <button
              type="button"
              aria-label={`Remove ${tag}`}
              onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
              className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addTag(draft);
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              setTags((prev) => prev.slice(0, -1));
            }
          }}
          placeholder="Add tag + Enter..."
          className="min-w-[120px] flex-1 bg-transparent px-2 py-1 text-xs text-[var(--jude-fg)] outline-none placeholder:text-[var(--jude-fg-muted)]"
        />
      </div>
    </div>
  );
}

// ============================================================================
// 4. StatusPulseIndicator — Interactive Live Service Health Pill
// ============================================================================
const STATUS_CONFIG = {
  operational: { label: "All Systems Operational", dot: "#34d399" },
  deploying: { label: "Deploying Edge Build", dot: "#38bdf8" },
  degraded: { label: "Elevated API Latency", dot: "#fbbf24" },
  incident: { label: "Incident Investigating", dot: "#fb7185" },
} as const;

export type ServiceStatusKey = keyof typeof STATUS_CONFIG;

export function StatusPulseIndicator({
  initialStatus = "operational",
  className,
}: {
  initialStatus?: ServiceStatusKey;
  className?: string;
}) {
  const [status, setStatus] = React.useState<ServiceStatusKey>(initialStatus);
  const cfg = STATUS_CONFIG[status];

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-4 py-2 text-xs font-medium text-[var(--jude-fg)]">
        <span className="relative flex h-2.5 w-2.5">
          <span
            style={{ backgroundColor: cfg.dot }}
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
          />
          <span
            style={{ backgroundColor: cfg.dot }}
            className="relative inline-flex h-2.5 w-2.5 rounded-full"
          />
        </span>
        <span>{cfg.label}</span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {(Object.keys(STATUS_CONFIG) as ServiceStatusKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] capitalize transition-colors cursor-pointer ${
              status === key
                ? "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
                : "border border-[var(--jude-border)] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
            }`}
          >
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 5. KeyboardShortcutHint — Interactive Shortcut Keycap Cheat-Sheet
// ============================================================================
const SHORTCUTS = [
  { keys: ["K"], label: "Command Palette" },
  { keys: ["S"], label: "Save Changes" },
  { keys: ["/"], label: "Toggle Sidebar" },
];

export function KeyboardShortcutHint({
  color = "#e4e4e7",
  className,
}: {
  color?: string;
  className?: string;
}) {
  const [activeKey, setActiveKey] = React.useState<string | null>(null);

  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-2.5", className)}>
      {SHORTCUTS.map((sc) => {
        const keyChar = sc.keys[0]!;
        const active = activeKey === keyChar;
        return (
          <button
            key={sc.label}
            type="button"
            onClick={() => {
              setActiveKey(keyChar);
              window.setTimeout(() => setActiveKey(null), 500);
            }}
            style={active ? { borderColor: color } : undefined}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-3 py-2 text-xs text-[var(--jude-fg)] transition-transform active:scale-95 cursor-pointer"
          >
            <span className="text-[var(--jude-fg-muted)]">{sc.label}</span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md border border-[var(--jude-border-strong)] bg-[var(--jude-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--jude-fg)]">
              <Command className="h-2.5 w-2.5" />
              <span>{keyChar}</span>
            </kbd>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// 6. StepProgressBar — Interactive Multi-Step Onboarding Stepper
// ============================================================================
const DEFAULT_STEPS = ["Workspace", "Database", "Auth", "Deploy"];

export function StepProgressBar({
  steps = DEFAULT_STEPS,
  color = "#e4e4e7",
  className,
}: {
  steps?: string[];
  color?: string;
  className?: string;
}) {
  const [current, setCurrent] = React.useState(1);

  return (
    <div className={cn("w-full max-w-md space-y-4", className)}>
      <div className="flex items-center justify-between gap-2">
        {steps.map((label, idx) => {
          const done = idx < current;
          const active = idx === current;
          return (
            <React.Fragment key={label}>
              <button
                type="button"
                onClick={() => setCurrent(idx)}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span
                  style={
                    done || active
                      ? { backgroundColor: color, color: "#111111", borderColor: color }
                      : undefined
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-mono text-[11px] font-semibold text-[var(--jude-fg-muted)] transition-colors"
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    active || done ? "text-[var(--jude-fg)]" : "text-[var(--jude-fg-muted)]"
                  }`}
                >
                  {label}
                </span>
              </button>
              {idx < steps.length - 1 && (
                <div className="mb-5 h-[2px] flex-1 rounded-full bg-[var(--jude-border-strong)] overflow-hidden">
                  <div
                    style={{
                      width: done ? "100%" : "0%",
                      backgroundColor: color,
                    }}
                    className="h-full transition-all duration-300"
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
