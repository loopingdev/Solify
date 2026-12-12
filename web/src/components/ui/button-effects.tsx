"use client";

import * as React from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { ArrowRight, Check, Command, Loader2, ShieldCheck, Zap } from "lucide-react";

function parseHexRgb(hex?: string): [number, number, number] | null {
  if (!hex || hex === "auto") return null;
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return null;
}

function isCustomColor(val?: string): val is string {
  return Boolean(val && val !== "auto" && parseHexRgb(val) !== null);
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHexRgb(hex);
  if (rgb) return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
  return `rgba(228, 228, 231, ${alpha})`;
}

function isLightColor(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const luminance = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  return luminance > 0.62;
}

function resolveContrastText(bgColor?: string, textColor?: string): string | undefined {
  if (textColor && textColor !== "auto") return textColor;
  if (!isCustomColor(bgColor)) return undefined;
  return isLightColor(bgColor) ? "#111111" : "#fafafa";
}

export interface ButtonEffectProps {
  label?: string;
  /** Effect accent color ("auto" adapts to light/dark theme, or any hex). */
  color?: string;
  /** Button fill color ("auto" adapts to light/dark theme, or any hex). */
  bgColor?: string;
  /** Optional text color override (auto-contrasted from bgColor when omitted). */
  textColor?: string;
  size?: "sm" | "md";
  as?: "button" | "span";
  className?: string;
  onClick?: () => void;
}

// ============================================================================
// 1. MagneticGlowButton — Cursor-Tracked Spring Pull + Radial Spotlight
// ============================================================================
export function MagneticGlowButton({
  label = "Deploy to Edge",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  as = "button",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const ref = React.useRef<HTMLElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 20, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 320, damping: 20, mass: 0.5 });
  const [spot, setSpot] = React.useState({ x: 50, y: 50, active: false });

  const handleMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    rawX.set((relX / rect.width - 0.5) * 18);
    rawY.set((relY / rect.height - 0.5) * 14);
    setSpot({
      x: (relX / rect.width) * 100,
      y: (relY / rect.height) * 100,
      active: true,
    });
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
    setSpot((s) => ({ ...s, active: false }));
  };

  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);
  const spotColor = customEffect
    ? lightBg && isLightColor(color)
      ? "rgba(17, 17, 17, 0.14)"
      : hexToRgba(color, 0.28)
    : "color-mix(in srgb, var(--jude-fg) 16%, transparent)";
  const topLine = customEffect
    ? hexToRgba(color, 0.65)
    : "color-mix(in srgb, var(--jude-fg) 32%, transparent)";
  const iconColor = customEffect
    ? lightBg && isLightColor(color)
      ? "#111111"
      : color
    : undefined;
  const sizeCls = size === "sm" ? "h-9 px-4 text-xs gap-2" : "h-11 px-6 text-sm gap-2.5";
  const Comp = as === "span" ? motion.span : motion.button;

  return (
    <Comp
      ref={ref as never}
      {...(as === "button" ? { type: "button" as const } : {})}
      style={{
        x,
        y,
        backgroundColor: customBg ? bgColor : undefined,
        color: fg,
        borderColor: customBg
          ? lightBg
            ? "rgba(17,17,17,0.14)"
            : customEffect
              ? hexToRgba(color, 0.3)
              : "rgba(255,255,255,0.16)"
          : undefined,
      }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      className={`group relative inline-flex items-center overflow-hidden rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-medium text-[var(--jude-fg)] cursor-pointer select-none ${sizeCls} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(120px circle at ${spot.x}% ${spot.y}%, ${spotColor}, transparent 72%)`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent, ${topLine}, transparent)`,
        }}
      />
      <span className="relative z-10">{label}</span>
      <ArrowRight
        className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
        style={iconColor ? { color: iconColor } : undefined}
      />
    </Comp>
  );
}

// ============================================================================
// 2. ShimmerSweepButton — Metallic Specular Light Sweep (Theme-Adaptive Primary)
// ============================================================================
export function ShimmerSweepButton({
  label = "Upgrade to Pro",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  as = "button",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);

  const sweepGradient = customEffect
    ? lightBg && isLightColor(color)
      ? "linear-gradient(90deg, transparent, rgba(17, 17, 17, 0.16), transparent)"
      : `linear-gradient(90deg, transparent, ${hexToRgba(color, lightBg ? 0.34 : 0.42)}, transparent)`
    : "linear-gradient(90deg, transparent, color-mix(in srgb, var(--jude-primary-fg) 28%, transparent), transparent)";

  const iconColor = customEffect
    ? lightBg && isLightColor(color)
      ? "#111111"
      : color
    : undefined;
  const sizeCls = size === "sm" ? "h-9 px-4 text-xs gap-1.5" : "h-11 px-6 text-sm gap-2";
  const Comp = as === "span" ? motion.span : motion.button;

  return (
    <Comp
      {...(as === "button" ? { type: "button" as const } : {})}
      onClick={onClick}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      style={{
        backgroundColor: customBg ? bgColor : undefined,
        color: fg,
        borderColor: customBg
          ? lightBg
            ? "rgba(17, 17, 17, 0.14)"
            : customEffect
              ? hexToRgba(color, 0.35)
              : "rgba(255, 255, 255, 0.16)"
          : undefined,
      }}
      className={`group relative inline-flex items-center overflow-hidden rounded-full border border-transparent bg-[var(--jude-primary)] font-semibold text-[var(--jude-primary-fg)] cursor-pointer select-none ${sizeCls} ${className}`}
    >
      <motion.span
        aria-hidden="true"
        initial={{ x: "-130%" }}
        animate={{ x: "230%" }}
        transition={{ repeat: Infinity, repeatDelay: 1.7, duration: 1.35, ease: "easeInOut" }}
        className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12"
        style={{ background: sweepGradient }}
      />
      <Zap className="relative z-10 h-3.5 w-3.5" style={iconColor ? { color: iconColor } : undefined} />
      <span className="relative z-10">{label}</span>
    </Comp>
  );
}

// ============================================================================
// 3. PerimeterBeamButton — Rotating Luminous Border Beam Pill
// ============================================================================
export function PerimeterBeamButton({
  label = "Launch Studio",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  as = "button",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);
  const beamColor = customEffect ? color : "var(--jude-fg)";
  const innerSizeCls = size === "sm" ? "h-8 px-4 text-xs gap-2" : "h-11 px-7 text-sm gap-2.5";
  const Comp = as === "span" ? motion.span : motion.button;

  return (
    <Comp
      {...(as === "button" ? { type: "button" as const } : {})}
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      style={{
        backgroundColor: customEffect ? hexToRgba(color, 0.24) : "var(--jude-border-strong)",
        boxShadow: customEffect
          ? `0 0 22px -6px ${hexToRgba(color, 0.55)}`
          : "0 0 18px -8px color-mix(in srgb, var(--jude-fg) 35%, transparent)",
      }}
      className={`group relative inline-flex rounded-full p-[1.5px] overflow-hidden cursor-pointer select-none ${className}`}
    >
      <motion.span
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 2.6, ease: "linear" }}
        className="pointer-events-none absolute inset-[-150%]"
        style={{
          background: customEffect
            ? `conic-gradient(from 0deg, transparent 0deg, transparent 160deg, ${hexToRgba(color, 0.65)} 240deg, #ffffff 320deg, ${color} 348deg, transparent 360deg)`
            : "conic-gradient(from 0deg, transparent 0deg, transparent 165deg, color-mix(in srgb, var(--jude-fg) 45%, transparent) 245deg, var(--jude-fg) 330deg, transparent 360deg)",
        }}
      />
      <span
        style={{
          backgroundColor: customBg ? bgColor : undefined,
          color: fg,
        }}
        className={`relative z-10 inline-flex items-center rounded-full bg-[var(--jude-bg-elevated)] font-semibold text-[var(--jude-fg)] transition-all ${innerSizeCls}`}
      >
        <span>{label}</span>
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{
            backgroundColor: customEffect && lightBg && isLightColor(color) ? "#111111" : beamColor,
          }}
        />
      </span>
    </Comp>
  );
}

// ============================================================================
// 4. LiquidMorphButton — Idle → Processing → Confirmed Spring State Morph
// ============================================================================
export function LiquidMorphButton({
  label = "Publish Release",
  color = "#34d399",
  bgColor = "auto",
  textColor,
  size = "md",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const [status, setStatus] = React.useState<"idle" | "loading" | "done">("idle");
  const timerRef = React.useRef<number[]>([]);

  React.useEffect(() => {
    return () => {
      for (const id of timerRef.current) window.clearTimeout(id);
    };
  }, []);

  const trigger = () => {
    if (status !== "idle") return;
    onClick?.();
    setStatus("loading");
    const t1 = window.setTimeout(() => setStatus("done"), 1150);
    const t2 = window.setTimeout(() => setStatus("idle"), 2800);
    timerRef.current.push(t1, t2);
  };

  const customBg = isCustomColor(bgColor);
  const doneBg = isCustomColor(color) ? color : "#34d399";
  const resolvedBg = status === "done" ? doneBg : customBg ? bgColor : undefined;
  const resolvedFg =
    status === "done"
      ? resolveContrastText(doneBg)
      : customBg
        ? resolveContrastText(bgColor, textColor)
        : undefined;
  const sizeCls = size === "sm" ? "h-9 min-w-[140px] px-4 text-xs" : "h-11 min-w-[164px] px-6 text-sm";

  return (
    <motion.button
      type="button"
      layout
      onClick={trigger}
      whileTap={status === "idle" ? { scale: 0.96 } : undefined}
      style={{
        backgroundColor: resolvedBg,
        color: resolvedFg,
      }}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      className={`relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--jude-primary)] font-semibold text-[var(--jude-primary-fg)] cursor-pointer select-none ${sizeCls} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === "idle" && (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-2"
          >
            <span>{label}</span>
            <ArrowRight className="h-4 w-4" />
          </motion.span>
        )}
        {status === "loading" && (
          <motion.span
            key="loading"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-2"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Deploying...</span>
          </motion.span>
        )}
        {status === "done" && (
          <motion.span
            key="done"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center gap-2"
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
            <span>Published</span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// ============================================================================
// 5. ParticleBurstButton — Click-to-Burst Radial Spark Explosion
// ============================================================================
const BURST_ANGLES = Array.from({ length: 12 }, (_, i) => (i * 360) / 12);

export function ParticleBurstButton({
  label = "Claim Reward",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const [bursts, setBursts] = React.useState<number[]>([]);
  const [count, setCount] = React.useState(0);

  const fire = () => {
    const id = Date.now() + Math.random();
    setCount((c) => c + 1);
    setBursts((prev) => [...prev.slice(-2), id]);
    onClick?.();
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b !== id));
    }, 650);
  };

  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);
  const particleBg = customEffect ? color : "var(--jude-fg)";
  const badgeBg = customEffect
    ? lightBg && isLightColor(color)
      ? "#111111"
      : color
    : "var(--jude-primary)";
  const badgeFg = customEffect
    ? isLightColor(badgeBg)
      ? "#111111"
      : "#fafafa"
    : "var(--jude-primary-fg)";
  const sizeCls = size === "sm" ? "h-9 px-4 text-xs" : "h-11 px-6 text-sm";

  return (
    <div className="relative inline-flex items-center justify-center">
      {bursts.map((burstId) => (
        <span
          key={burstId}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          {BURST_ANGLES.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const dist = idx % 2 === 0 ? 54 : 38;
            return (
              <motion.span
                key={deg}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{
                  x: Math.cos(rad) * dist,
                  y: Math.sin(rad) * dist,
                  scale: 0,
                  opacity: 0,
                }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                style={{ backgroundColor: particleBg }}
                className="absolute h-1.5 w-1.5 rounded-full"
              />
            );
          })}
        </span>
      ))}

      <motion.button
        type="button"
        onClick={fire}
        whileTap={{ scale: 0.93 }}
        style={{
          backgroundColor: customBg ? bgColor : undefined,
          color: fg,
          borderColor: customBg
            ? lightBg
              ? "rgba(17,17,17,0.14)"
              : customEffect
                ? hexToRgba(color, 0.4)
                : "rgba(255,255,255,0.16)"
            : undefined,
        }}
        className={`relative z-10 inline-flex items-center gap-2.5 rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-medium text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)] transition-colors cursor-pointer select-none ${sizeCls} ${className}`}
      >
        <span>{label}</span>
        {count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 1.35 }}
            animate={{ scale: 1 }}
            style={{ backgroundColor: badgeBg, color: badgeFg }}
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[10px] font-bold"
          >
            {count}
          </motion.span>
        )}
      </motion.button>
    </div>
  );
}

// ============================================================================
// 6. HoldToConfirmButton — Press-and-Hold Safety Progress Action
// ============================================================================
export function HoldToConfirmButton({
  label = "Hold to Confirm",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const [progress, setProgress] = React.useState(0);
  const [confirmed, setConfirmed] = React.useState(false);
  const rafRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number>(0);
  const HOLD_MS = 1000;

  const stopHold = React.useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress((p) => (p >= 100 ? 100 : 0));
  }, []);

  const startHold = () => {
    if (confirmed) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startRef.current) / HOLD_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        setConfirmed(true);
        onClick?.();
        window.setTimeout(() => {
          setConfirmed(false);
          setProgress(0);
        }, 1800);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  React.useEffect(() => () => stopHold(), [stopHold]);

  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);
  const fillBg = confirmed
    ? "rgba(52, 211, 153, 0.28)"
    : customEffect
      ? lightBg && isLightColor(color)
        ? "rgba(17, 17, 17, 0.14)"
        : hexToRgba(color, 0.28)
      : "color-mix(in srgb, var(--jude-fg) 16%, transparent)";
  const iconColor = confirmed
    ? "#34d399"
    : customEffect
      ? lightBg && isLightColor(color)
        ? "#111111"
        : color
      : undefined;
  const sizeCls = size === "sm" ? "h-9 min-w-[168px] px-4 text-xs" : "h-11 min-w-[200px] px-6 text-sm";

  return (
    <motion.button
      type="button"
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      onPointerCancel={stopHold}
      whileTap={{ scale: 0.97 }}
      style={{
        backgroundColor: customBg ? bgColor : undefined,
        color: fg,
        borderColor: customBg
          ? lightBg
            ? "rgba(17,17,17,0.16)"
            : customEffect
              ? hexToRgba(color, 0.3)
              : "rgba(255,255,255,0.16)"
          : undefined,
      }}
      className={`relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-medium text-[var(--jude-fg)] cursor-pointer select-none touch-none ${sizeCls} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-75"
        style={{
          width: `${confirmed ? 100 : progress}%`,
          backgroundColor: fillBg,
        }}
      />
      <ShieldCheck className="relative z-10 h-4 w-4" style={iconColor ? { color: iconColor } : undefined} />
      <span className="relative z-10">
        {confirmed ? "Action Confirmed" : progress > 0 ? `Holding ${Math.round(progress)}%` : label}
      </span>
    </motion.button>
  );
}

// ============================================================================
// 7. KineticTextRollButton — Dual-Layer Vertical Slot-Roll Hover Typography
// ============================================================================
export function KineticTextRollButton({
  label = "Start Building",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  as = "button",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const [hovered, setHovered] = React.useState(false);
  const resolvedBg = isCustomColor(bgColor) ? bgColor : isCustomColor(color) ? color : undefined;
  const fg = resolveContrastText(resolvedBg, textColor);
  const sizeCls = size === "sm" ? "h-9 px-4 text-xs gap-2" : "h-11 px-6 text-sm gap-2.5";
  const Comp = as === "span" ? motion.span : motion.button;

  return (
    <Comp
      {...(as === "button" ? { type: "button" as const } : {})}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileTap={{ scale: 0.96 }}
      style={{ backgroundColor: resolvedBg, color: fg }}
      className={`relative inline-flex items-center overflow-hidden rounded-full bg-[var(--jude-primary)] font-semibold text-[var(--jude-primary-fg)] cursor-pointer select-none ${sizeCls} ${className}`}
    >
      <span className="relative inline-block h-5 overflow-hidden leading-5">
        <motion.span
          animate={{ y: hovered ? -20 : 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="block"
        >
          {label}
        </motion.span>
        <motion.span
          aria-hidden="true"
          animate={{ y: hovered ? -20 : 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="block"
        >
          {label}
        </motion.span>
      </span>
      <motion.span
        animate={{ x: hovered ? 3 : 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 26 }}
      >
        <ArrowRight className="h-4 w-4" />
      </motion.span>
    </Comp>
  );
}

// ============================================================================
// 8. Tactile3DKeyButton — Mechanical Studio Keycap with Physical Press Travel
// ============================================================================
export function Tactile3DKeyButton({
  label = "Run Command",
  color = "auto",
  bgColor = "auto",
  textColor,
  size = "md",
  className = "",
  onClick,
}: ButtonEffectProps) {
  const [pressed, setPressed] = React.useState(false);
  const customBg = isCustomColor(bgColor);
  const customEffect = isCustomColor(color);
  const lightBg = customBg ? isLightColor(bgColor) : false;
  const fg = resolveContrastText(bgColor, textColor);
  const lipColor = customEffect
    ? lightBg && isLightColor(color)
      ? "rgba(17,17,17,0.28)"
      : hexToRgba(color, 0.42)
    : "var(--jude-border-strong)";
  const sizeCls = size === "sm" ? "h-9 px-3.5 text-xs" : "h-11 px-5 text-sm";

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      style={{
        backgroundColor: customBg ? bgColor : undefined,
        color: fg,
        boxShadow: pressed
          ? `0 1px 0 0 ${lipColor}`
          : `0 5px 0 0 ${lipColor}`,
        transform: pressed ? "translateY(4px)" : "translateY(0px)",
        borderColor: customBg
          ? lightBg
            ? "rgba(17,17,17,0.16)"
            : customEffect
              ? hexToRgba(color, 0.4)
              : "rgba(255,255,255,0.16)"
          : undefined,
      }}
      className={`inline-flex items-center gap-3 rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-medium text-[var(--jude-fg)] transition-all duration-75 cursor-pointer select-none ${sizeCls} ${className}`}
    >
      <span>{label}</span>
      <kbd
        className="inline-flex items-center gap-0.5 rounded-md border border-[var(--jude-border-strong)] bg-[var(--jude-bg)] px-1.5 py-0.5 font-mono text-[10px] opacity-75"
      >
        <Command className="h-2.5 w-2.5" />
        <span>↵</span>
      </kbd>
    </button>
  );
}
