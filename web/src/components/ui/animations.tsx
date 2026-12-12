"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import {
  JudeFigmaBrandIcon,
  JudeMotionBrandIcon,
  JudeNextjsBrandIcon,
  JudeOrbitIcon,
  JudeReactBrandIcon,
  JudeStripeBrandIcon,
  JudeSupabaseBrandIcon,
  JudeTailwindBrandIcon,
  JudeTypeScriptBrandIcon,
} from "../icons/jude-icons";
import { cn } from "../utils";

// ============================================================================
// 1. TextScramble — Kinetic Glyph-Scramble Text Reveal
// ============================================================================
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*";

export interface TextScrambleProps {
  text?: string;
  color?: string;
  speedMs?: number;
  className?: string;
}

export function TextScramble({
  text = "PRODUCTION READY UI",
  color = "#e4e4e7",
  speedMs = 28,
  className,
}: TextScrambleProps) {
  const [output, setOutput] = React.useState(text);
  const [runId, setRunId] = React.useState(0);

  React.useEffect(() => {
    let frame = 0;
    const total = text.length * 3;
    const timer = window.setInterval(() => {
      frame++;
      const resolved = Math.floor(frame / 3);
      const next = text
        .split("")
        .map((ch, idx) => {
          if (ch === " ") return " ";
          if (idx < resolved) return ch;
          return GLYPHS[(idx * 7 + frame * 3) % GLYPHS.length]!;
        })
        .join("");
      setOutput(next);
      if (frame >= total) {
        setOutput(text);
        window.clearInterval(timer);
      }
    }, Math.max(12, speedMs));
    return () => window.clearInterval(timer);
  }, [text, speedMs, runId]);

  return (
    <div
      className={cn(
        "inline-flex flex-col items-center gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-6 py-5",
        className
      )}
    >
      <div
        onMouseEnter={() => setRunId((n) => n + 1)}
        className="cursor-pointer select-none font-mono text-lg font-semibold tracking-[0.14em]"
        style={{ color }}
      >
        {output}
      </div>
      <button
        type="button"
        onClick={() => setRunId((n) => n + 1)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-3 py-1 font-mono text-[11px] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" /> Scramble
      </button>
    </div>
  );
}

// ============================================================================
// 2. NumberTicker — Smooth Eased Numeric Counter
// ============================================================================
export interface NumberTickerProps {
  initialValue?: number;
  prefix?: string;
  color?: string;
  className?: string;
}

export function NumberTicker({
  initialValue = 48250,
  prefix = "$",
  color = "#e4e4e7",
  className,
}: NumberTickerProps) {
  const [target, setTarget] = React.useState(initialValue);
  const [display, setDisplay] = React.useState(initialValue);
  const prevRef = React.useRef(0);

  React.useEffect(() => {
    setTarget(initialValue);
  }, [initialValue]);

  React.useEffect(() => {
    const start = prevRef.current;
    const diff = target - start;
    const duration = 680;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(start + diff * eased);
      setDisplay(current);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return (
    <div
      className={cn(
        "inline-flex flex-col items-center gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-6 py-5",
        className
      )}
    >
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--jude-fg-muted)]">
        Monthly Volume
      </span>
      <div
        className="font-mono text-3xl font-semibold tabular-nums tracking-tight"
        style={{ color }}
      >
        {prefix}
        {display.toLocaleString()}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTarget((v) => v + 250)}
          className="rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--jude-fg)] hover:border-[var(--jude-border-strong)] cursor-pointer"
        >
          +250
        </button>
        <button
          type="button"
          onClick={() => setTarget((v) => v + 2500)}
          className="rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--jude-fg)] hover:border-[var(--jude-border-strong)] cursor-pointer"
        >
          +2,500
        </button>
        <button
          type="button"
          onClick={() => {
            prevRef.current = 0;
            setDisplay(0);
            setTarget((v) => (v === initialValue ? initialValue + 1 : initialValue));
          }}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 3. InfiniteMarquee — Seamless Dual-Track Brand Logo Marquee
// ============================================================================
const MARQUEE_BRANDS = [
  { name: "Next.js", Icon: JudeNextjsBrandIcon },
  { name: "React", Icon: JudeReactBrandIcon },
  { name: "Tailwind", Icon: JudeTailwindBrandIcon },
  { name: "Motion", Icon: JudeMotionBrandIcon },
  { name: "TypeScript", Icon: JudeTypeScriptBrandIcon },
  { name: "Stripe", Icon: JudeStripeBrandIcon },
  { name: "Supabase", Icon: JudeSupabaseBrandIcon },
  { name: "Figma", Icon: JudeFigmaBrandIcon },
];

export interface InfiniteMarqueeProps {
  reverse?: boolean;
  duration?: number;
  pauseOnHover?: boolean;
  className?: string;
}

export function InfiniteMarquee({
  reverse = false,
  duration = 18,
  pauseOnHover = true,
  className,
}: InfiniteMarqueeProps) {
  const [paused, setPaused] = React.useState(false);

  return (
    <div
      onMouseEnter={() => pauseOnHover && setPaused(true)}
      onMouseLeave={() => pauseOnHover && setPaused(false)}
      className={cn(
        "relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] py-4",
        className
      )}
      style={{
        maskImage: "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
        WebkitMaskImage: "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
      }}
    >
      <style>{`
        @keyframes jude-marquee-slide {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>
      <div
        className="flex w-max gap-3"
        style={{
          animation: `jude-marquee-slide ${Math.max(6, duration)}s linear infinite`,
          animationDirection: reverse ? "reverse" : "normal",
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-3">
            {MARQUEE_BRANDS.map(({ name, Icon }) => (
              <span
                key={`${dup}-${name}`}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--jude-fg)]"
              >
                <Icon size={15} />
                {name}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 4. MagneticButton — Spring-Physics Pointer-Attracting CTA
// ============================================================================
export interface MagneticButtonProps {
  label?: string;
  color?: string;
  strength?: number;
  className?: string;
}

export function MagneticButton({
  label = "Magnetic Action",
  color = "#e4e4e7",
  strength = 0.35,
  className,
}: MagneticButtonProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = React.useState({ x: 0, y: 0, active: false });
  const [clicks, setClicks] = React.useState(0);

  return (
    <button
      ref={ref}
      type="button"
      style={{
        backgroundColor: color,
        color: "#111111",
        transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
        transition: offset.active
          ? "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)"
          : "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)",
      }}
      onMouseMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        setOffset({
          x: (e.clientX - (rect.left + rect.width / 2)) * strength,
          y: (e.clientY - (rect.top + rect.height / 2)) * strength,
          active: true,
        });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0, active: false })}
      onClick={() => setClicks((c) => c + 1)}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold shadow-sm active:scale-95 cursor-pointer",
        className
      )}
    >
      <JudeOrbitIcon size={16} />
      <span>{clicks > 0 ? `${label} (${clicks})` : label}</span>
    </button>
  );
}

// ============================================================================
// 5. WaveReveal — Staggered Spring Character Wave Reveal
// ============================================================================
export interface WaveRevealProps {
  text?: string;
  color?: string;
  className?: string;
}

export function WaveReveal({
  text = "Fluid Motion.",
  color = "#e4e4e7",
  className,
}: WaveRevealProps) {
  const [seed, setSeed] = React.useState(0);
  const chars = Array.from(text);

  return (
    <div
      className={cn(
        "inline-flex flex-col items-center gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] px-6 py-5",
        className
      )}
    >
      <style>{`
        @keyframes jude-wave-in {
          0% { opacity: 0; transform: translateY(14px); filter: blur(4px); }
          100% { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
      `}</style>
      <div key={seed} className="flex flex-wrap justify-center text-2xl font-semibold tracking-tight">
        {chars.map((char, idx) => (
          <span
            key={idx}
            style={{
              color: idx >= Math.floor(chars.length / 2) ? color : "var(--jude-fg)",
              opacity: 0,
              animation: `jude-wave-in 480ms cubic-bezier(0.34, 1.56, 0.64, 1) ${idx * 34}ms forwards`,
            }}
            className="inline-block whitespace-pre"
          >
            {char}
          </span>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setSeed((s) => s + 1)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-3 py-1 font-mono text-[11px] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" /> Replay Wave
      </button>
    </div>
  );
}

// ============================================================================
// 6. MorphingTabs — Spring Sliding Pill Tab Switcher
// ============================================================================
const MORPH_TABS = [
  { id: "design", label: "Design", detail: "Warm charcoal & gallery white CSS variables with zero runtime overhead." },
  { id: "motion", label: "Motion", detail: "Silky spring pill transitions with zero external animation dependencies." },
  { id: "cli", label: "CLI", detail: "Copy-owned TypeScript components directly into your codebase." },
];

export interface MorphingTabsProps {
  color?: string;
  className?: string;
}

export function MorphingTabs({
  color = "#e4e4e7",
  className,
}: MorphingTabsProps) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const current = MORPH_TABS[activeIdx] ?? MORPH_TABS[0]!;

  return (
    <div
      className={cn(
        "w-full max-w-sm rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] p-4 space-y-3",
        className
      )}
    >
      <div className="relative grid grid-cols-3 items-center rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] p-1">
        <span
          aria-hidden="true"
          style={{
            backgroundColor: color,
            width: "calc((100% - 8px) / 3)",
            transform: `translateX(${activeIdx * 100}%)`,
            transition: "transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full"
        />
        {MORPH_TABS.map((tab, idx) => {
          const isSelected = idx === activeIdx;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className="relative z-10 rounded-full py-1.5 text-xs font-medium cursor-pointer"
            >
              <span
                className={cn(
                  "transition-colors",
                  isSelected ? "text-[#111111] font-semibold" : "text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
                )}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-h-[48px] rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg)] px-3.5 py-2.5">
        <p key={current.id} className="text-xs leading-relaxed text-[var(--jude-fg-secondary)]">
          {current.detail}
        </p>
      </div>
    </div>
  );
}
