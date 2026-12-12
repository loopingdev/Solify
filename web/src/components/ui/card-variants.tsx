"use client";

import * as React from "react";
import { ArrowUpRight, Check, ChevronDown, RotateCw, TrendingUp, UserCheck, UserPlus } from "lucide-react";
import {
  JudeBadgeVerifiedIcon,
  JudeChartPeakIcon,
  JudeCrownProIcon,
  JudeOrbitIcon,
} from "../icons/jude-icons";
import { cn } from "../utils";

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(228, 228, 231, ${alpha})`;
}

// ============================================================================
// 1. SpotlightCard — Cursor-Tracking Radial Glow Surface Card
// ============================================================================
export interface SpotlightCardProps {
  title?: string;
  description?: string;
  badge?: string;
  color?: string;
  radius?: number;
  className?: string;
}

export function SpotlightCard({
  title = "Edge-Ready Primitives",
  description = "Move your cursor across the card to illuminate the surface with a subtle radial spotlight.",
  badge = "SPOTLIGHT",
  color = "#e4e4e7",
  radius = 220,
  className,
}: SpotlightCardProps) {
  const [pos, setPos] = React.useState<{ x: number; y: number; inside: boolean }>({
    x: 140,
    y: 70,
    inside: false,
  });

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          inside: true,
        });
      }}
      onMouseLeave={() => setPos((prev) => ({ ...prev, inside: false }))}
      className={cn(
        "relative w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-5 transition-colors",
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: pos.inside ? 1 : 0.35,
          background: `radial-gradient(${radius}px circle at ${pos.x}px ${pos.y}px, ${hexToRgba(color, 0.22)}, transparent 72%)`,
        }}
      />
      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between">
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)]"
            style={{ color }}
          >
            <JudeOrbitIcon size={18} />
          </span>
          <span className="rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-[var(--jude-fg-muted)]">
            {badge}
          </span>
        </div>
        <div>
          <h3 className="text-base font-semibold tracking-tight text-[var(--jude-fg)]">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--jude-fg-muted)]">{description}</p>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. MetricKpiCard — Interactive Timeframe KPI & SVG Sparkline Card
// ============================================================================
const KPI_SERIES = {
  "7D": { value: "$18,420", delta: "+12.4%", points: [18, 26, 22, 34, 31, 44, 48] },
  "30D": { value: "$74,950", delta: "+18.9%", points: [14, 19, 25, 21, 32, 39, 46] },
  "90D": { value: "$214,300", delta: "+31.2%", points: [10, 16, 20, 28, 33, 41, 50] },
} as const;

export interface MetricKpiCardProps {
  label?: string;
  color?: string;
  className?: string;
}

export function MetricKpiCard({
  label = "Net Recurring Revenue",
  color = "#e4e4e7",
  className,
}: MetricKpiCardProps) {
  const [range, setRange] = React.useState<keyof typeof KPI_SERIES>("30D");
  const current = KPI_SERIES[range];
  const uid = React.useId().replace(/:/g, "");

  const width = 220;
  const height = 56;
  const max = Math.max(...current.points);
  const min = Math.min(...current.points);
  const coords = current.points.map((v, idx) => {
    const x = (idx / (current.points.length - 1)) * width;
    const y = height - 6 - ((v - min) / Math.max(1, max - min)) * (height - 14);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const polyline = coords.join(" ");
  const areaPath = `M 0,${height} L ${coords.join(" L ")} L ${width},${height} Z`;

  return (
    <div
      className={cn(
        "w-full max-w-sm rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-5 space-y-4",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--jude-fg-muted)]">
          <JudeChartPeakIcon size={15} style={{ color }} />
          {label}
        </span>
        <div className="inline-flex rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] p-0.5 font-mono text-[10px]">
          {(Object.keys(KPI_SERIES) as Array<keyof typeof KPI_SERIES>).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setRange(k)}
              className={cn(
                "rounded-full px-2 py-0.5 transition-colors cursor-pointer",
                range === k
                  ? "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)] font-semibold"
                  : "text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
              )}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-2xl font-semibold tracking-tight text-[var(--jude-fg)]">
          {current.value}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium"
          style={{ backgroundColor: hexToRgba(color, 0.16), color }}
        >
          <TrendingUp className="h-3 w-3" /> {current.delta}
        </span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`kpi-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#kpi-${uid})`} />
        <polyline
          points={polyline}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

// ============================================================================
// 3. PricingTierCard — Interactive Monthly / Annual SaaS Pricing Card
// ============================================================================
export interface PricingTierCardProps {
  name?: string;
  monthlyPrice?: number;
  annualPrice?: number;
  highlighted?: boolean;
  color?: string;
  className?: string;
}

export function PricingTierCard({
  name = "JudeUI Pro",
  monthlyPrice = 29,
  annualPrice = 19,
  highlighted = true,
  color = "#e4e4e7",
  className,
}: PricingTierCardProps) {
  const [annual, setAnnual] = React.useState(true);
  const [selected, setSelected] = React.useState(false);
  const price = annual ? annualPrice : monthlyPrice;

  return (
    <div
      className={cn(
        "w-full max-w-xs rounded-2xl border bg-[var(--jude-bg-elevated)] p-5 space-y-4 transition-colors",
        highlighted ? "border-[var(--jude-border-strong)]" : "border-[var(--jude-border)]",
        className
      )}
      style={highlighted ? { boxShadow: `0 0 0 1px ${hexToRgba(color, 0.35)}` } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--jude-fg)]">
          <JudeCrownProIcon size={16} style={{ color }} /> {name}
        </span>
        <button
          type="button"
          onClick={() => setAnnual((v) => !v)}
          className="rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          {annual ? "Annual · -34%" : "Monthly"}
        </button>
      </div>

      <div className="flex items-baseline gap-1">
        <span className="font-mono text-3xl font-semibold tracking-tight text-[var(--jude-fg)]">
          ${price}
        </span>
        <span className="text-xs text-[var(--jude-fg-muted)]">/ seat / mo</span>
      </div>

      <ul className="space-y-2 text-xs text-[var(--jude-fg-secondary)]">
        {["All Free & Pro components", "Private CLI registry token", "Commercial unlimited apps"].map((feat) => (
          <li key={feat} className="flex items-center gap-2">
            <Check className="h-3.5 w-3.5 shrink-0" style={{ color }} />
            <span>{feat}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setSelected((v) => !v)}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
        style={{ backgroundColor: color, color: "#111111" }}
      >
        {selected ? "Selected Plan ✓" : "Get Pro Access"}
      </button>
    </div>
  );
}

// ============================================================================
// 4. ProfileIdentityCard — Interactive Creator / Engineer Profile Card
// ============================================================================
export interface ProfileIdentityCardProps {
  name?: string;
  handle?: string;
  role?: string;
  color?: string;
  className?: string;
}

export function ProfileIdentityCard({
  name = "Elena Vance",
  handle = "@elenavance",
  role = "Design Systems Engineer · Core Maintainer",
  color = "#e4e4e7",
  className,
}: ProfileIdentityCardProps) {
  const [following, setFollowing] = React.useState(false);

  return (
    <div
      className={cn(
        "w-full max-w-sm rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-5 space-y-4",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg)] font-mono text-sm font-semibold text-[var(--jude-fg)]">
            EV
            <span
              className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[var(--jude-bg-elevated)]"
              style={{ backgroundColor: color }}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--jude-fg)]">
              <span className="truncate">{name}</span>
              <JudeBadgeVerifiedIcon size={14} style={{ color }} />
            </div>
            <div className="font-mono text-xs text-[var(--jude-fg-muted)]">{handle}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFollowing((v) => !v)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors cursor-pointer",
            following
              ? "border-[var(--jude-border-strong)] bg-[var(--jude-bg)] text-[var(--jude-fg)]"
              : "border-transparent bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
          )}
        >
          {following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
          {following ? "Following" : "Follow"}
        </button>
      </div>

      <p className="text-xs leading-relaxed text-[var(--jude-fg-muted)]">{role}</p>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)] p-2.5 text-center">
        <div>
          <div className="font-mono text-sm font-semibold text-[var(--jude-fg)]">57</div>
          <div className="text-[10px] text-[var(--jude-fg-muted)]">Components</div>
        </div>
        <div>
          <div className="font-mono text-sm font-semibold text-[var(--jude-fg)]">{following ? "4.3k" : "4.2k"}</div>
          <div className="text-[10px] text-[var(--jude-fg-muted)]">Followers</div>
        </div>
        <div>
          <div className="font-mono text-sm font-semibold text-[var(--jude-fg)]">99.9%</div>
          <div className="text-[10px] text-[var(--jude-fg-muted)]">A11y Score</div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. FlipRevealCard — 3D Interactive Front / Back Flip Card
// ============================================================================
export interface FlipRevealCardProps {
  frontTitle?: string;
  backTitle?: string;
  color?: string;
  className?: string;
}

export function FlipRevealCard({
  frontTitle = "JudeUI Token Architecture",
  backTitle = "Zero-Runtime CSS Variables",
  color = "#e4e4e7",
  className,
}: FlipRevealCardProps) {
  const [flipped, setFlipped] = React.useState(false);

  return (
    <div style={{ perspective: "1000px" }} className={cn("w-full max-w-xs h-44", className)}>
      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        aria-pressed={flipped}
        className="relative h-full w-full text-left cursor-pointer"
        style={{
          transformStyle: "preserve-3d",
          transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* Front Face */}
        <div
          style={{ backfaceVisibility: "hidden" }}
          className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-5"
        >
          <div className="flex items-center justify-between">
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold"
              style={{ backgroundColor: hexToRgba(color, 0.16), color }}
            >
              FRONT
            </span>
            <RotateCw className="h-3.5 w-3.5 text-[var(--jude-fg-muted)]" />
          </div>
          <div>
            <div className="text-base font-semibold text-[var(--jude-fg)]">{frontTitle}</div>
            <p className="mt-1 text-xs text-[var(--jude-fg-muted)]">Click card to flip and inspect technical specs.</p>
          </div>
        </div>

        {/* Back Face */}
        <div
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          className="absolute inset-0 flex flex-col justify-between rounded-2xl border bg-[var(--jude-bg)] p-5"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color }}>
              SPEC SHEET
            </span>
            <RotateCw className="h-3.5 w-3.5 text-[var(--jude-fg-muted)]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--jude-fg)]">{backTitle}</div>
            <p className="mt-1 font-mono text-[11px] text-[var(--jude-fg-muted)]">
              Tailwind v4 · Dark/Light · &lt; 2KB gzip
            </p>
          </div>
        </div>
      </button>
    </div>
  );
}

// ============================================================================
// 6. ExpandableBentoCard — Inset Tray Card with Smooth Expandable Drawer
// ============================================================================
export interface ExpandableBentoCardProps {
  title?: string;
  subtitle?: string;
  color?: string;
  className?: string;
}

export function ExpandableBentoCard({
  title = "Registry Edge Sync",
  subtitle = "57 MIT + Pro modules verified across global nodes.",
  color = "#e4e4e7",
  className,
}: ExpandableBentoCardProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <div
      className={cn(
        "w-full max-w-sm rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-2",
        className
      )}
    >
      <div className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              <h3 className="text-sm font-semibold text-[var(--jude-fg)]">{title}</h3>
            </div>
            <p className="mt-1 text-xs text-[var(--jude-fg-muted)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
          >
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} />
          </button>
        </div>

        {open ? (
          <div className="mt-3 border-t border-[var(--jude-border)] pt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-[var(--jude-fg-muted)]">Latency (p95)</span>
              <span style={{ color }}>14ms</span>
            </div>
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-[var(--jude-fg-muted)]">Integrity Check</span>
              <span className="text-[var(--jude-fg)]">SHA-256 Verified</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between px-2.5 pt-2.5 pb-1 text-[11px] font-mono text-[var(--jude-fg-muted)]">
        <span>{open ? "Showing diagnostics" : "Click chevron to expand"}</span>
        <span className="inline-flex items-center gap-1 text-[var(--jude-fg)]">
          Inspect <ArrowUpRight className="h-3 w-3" />
        </span>
      </div>
    </div>
  );
}
