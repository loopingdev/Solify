"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// Badge
// ============================================================================
export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[var(--jude-radius-full)] font-medium transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-[var(--jude-bg-muted)] text-[var(--jude-fg-secondary)] border border-[var(--jude-border)]",
        primary: "bg-[var(--jude-primary-soft)] text-[var(--jude-primary-soft-fg)] border border-transparent",
        solid: "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]",
        success: "bg-[var(--jude-success-soft)] text-[var(--jude-success)]",
        warning: "bg-[var(--jude-warning-soft)] text-[var(--jude-warning)]",
        danger: "bg-[var(--jude-danger-soft)] text-[var(--jude-danger)]",
        outline: "border border-[var(--jude-border-strong)] text-[var(--jude-fg)] bg-transparent",
      },
      size: {
        sm: "px-2 py-0.5 text-[11px]",
        md: "px-2.5 py-0.5 text-xs",
        lg: "px-3 py-1 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, size, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

// ============================================================================
// Avatar
// ============================================================================
export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  status?: "online" | "offline" | "busy";
}

const avatarSizes = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-16 w-16 text-lg",
};

export function Avatar({ src, alt, fallback, size = "md", status, className, ...props }: AvatarProps) {
  const [imgError, setImgError] = React.useState(false);

  return (
    <div className={cn("relative inline-flex shrink-0", className)} {...props}>
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-muted)] font-semibold text-[var(--jude-fg-secondary)]",
          avatarSizes[size]
        )}
      >
        {src && !imgError ? (
          <img
            src={src}
            alt={alt ?? fallback}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <span aria-label={alt ?? fallback}>{fallback.slice(0, 2).toUpperCase()}</span>
        )}
      </div>
      {status ? (
        <span
          aria-label={`Status: ${status}`}
          className={cn(
            "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--jude-bg)]",
            status === "online" && "bg-[var(--jude-success)]",
            status === "busy" && "bg-[var(--jude-danger)]",
            status === "offline" && "bg-[var(--jude-fg-muted)]"
          )}
        />
      ) : null}
    </div>
  );
}

// ============================================================================
// Skeleton & Spinner
// ============================================================================
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[var(--jude-radius-md)] bg-[var(--jude-bg-muted)]", className)}
      {...props}
    />
  );
}

export interface SpinnerProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: "sm" | "md" | "lg";
  label?: string;
}

export function Spinner({ size = "md", label = "Loading", className, ...props }: SpinnerProps) {
  const dim = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";
  return (
    <span role="status" aria-label={label} className={cn("inline-flex items-center justify-center", className)} {...props}>
      <Loader2 className={cn("animate-spin text-[var(--jude-primary)]", dim)} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

// ============================================================================
// Separator
// ============================================================================
export interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: "horizontal" | "vertical";
  label?: string;
}

export function Separator({ orientation = "horizontal", label, className, ...props }: SeparatorProps) {
  if (label && orientation === "horizontal") {
    return (
      <div role="separator" className={cn("flex items-center gap-3 text-xs text-[var(--jude-fg-muted)]", className)} {...props}>
        <div className="h-px flex-1 bg-[var(--jude-border)]" />
        <span>{label}</span>
        <div className="h-px flex-1 bg-[var(--jude-border)]" />
      </div>
    );
  }
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        "shrink-0 bg-[var(--jude-border)]",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className
      )}
      {...props}
    />
  );
}

// ============================================================================
// Progress
// ============================================================================
export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  tone?: "primary" | "success" | "warning" | "danger";
}

export function Progress({
  value,
  max = 100,
  size = "md",
  showLabel = false,
  tone = "primary",
  className,
  ...props
}: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const heights = { sm: "h-1.5", md: "h-2.5", lg: "h-3.5" };
  const tones = {
    primary: "bg-[var(--jude-primary)]",
    success: "bg-[var(--jude-success)]",
    warning: "bg-[var(--jude-warning)]",
    danger: "bg-[var(--jude-danger)]",
  };

  return (
    <div className={cn("w-full space-y-1.5", className)} {...props}>
      {showLabel ? (
        <div className="flex justify-between text-xs font-medium text-[var(--jude-fg-secondary)]">
          <span>Progress</span>
          <span>{Math.round(pct)}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        className={cn("w-full overflow-hidden rounded-full bg-[var(--jude-bg-muted)]", heights[size])}
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300 ease-out", tones[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ============================================================================
// Tooltip
// ============================================================================
export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  side?: "top" | "bottom" | "left" | "right";
}

export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();

  const positionClass = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  }[side];

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open ? (
        <span
          id={id}
          role="tooltip"
          className={cn(
            "pointer-events-none absolute z-[var(--jude-z-tooltip)] whitespace-nowrap rounded-[var(--jude-radius-sm)] bg-[var(--jude-fg)] px-2.5 py-1 text-xs font-medium text-[var(--jude-fg-inverse)] shadow-[var(--jude-shadow-md)]",
            positionClass
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}

// ============================================================================
// EmptyState & StatCard & Timeline
// ============================================================================
export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--jude-radius-lg)] border border-dashed border-[var(--jude-border-strong)] bg-[var(--jude-bg-subtle)] px-6 py-12 text-center",
        className
      )}
    >
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--jude-bg-muted)] text-[var(--jude-fg-muted)]">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-[var(--jude-fg)]">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-[var(--jude-fg-muted)]">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  change?: string;
  trend?: "up" | "down" | "neutral";
  icon?: React.ReactNode;
  className?: string;
}

export function StatCard({ label, value, change, trend = "neutral", icon, className }: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--jude-radius-lg)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-5 shadow-[var(--jude-shadow-xs)]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-[var(--jude-fg-muted)]">
          {label}
        </span>
        {icon ? <span className="text-[var(--jude-fg-muted)]">{icon}</span> : null}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-[var(--jude-fg)]">{value}</span>
        {change ? (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
              trend === "up" && "bg-[var(--jude-success-soft)] text-[var(--jude-success)]",
              trend === "down" && "bg-[var(--jude-danger-soft)] text-[var(--jude-danger)]",
              trend === "neutral" && "bg-[var(--jude-bg-muted)] text-[var(--jude-fg-muted)]"
            )}
          >
            {change}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export interface TimelineItem {
  id: string;
  title: string;
  description?: string;
  timestamp: string;
  status?: "complete" | "current" | "upcoming";
}

export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn("relative space-y-6 border-l border-[var(--jude-border)] pl-6", className)}>
      {items.map((item) => (
        <li key={item.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[29px] top-1 flex h-3 w-3 rounded-full ring-4 ring-[var(--jude-bg)]",
              item.status === "complete" && "bg-[var(--jude-success)]",
              item.status === "current" && "bg-[var(--jude-primary)]",
              (!item.status || item.status === "upcoming") && "bg-[var(--jude-border-strong)]"
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[var(--jude-fg)]">{item.title}</h4>
            <time className="text-xs text-[var(--jude-fg-muted)]">{item.timestamp}</time>
          </div>
          {item.description ? (
            <p className="mt-1 text-sm text-[var(--jude-fg-secondary)]">{item.description}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
