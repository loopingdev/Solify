"use client";

import * as React from "react";
import { cn } from "../utils";

export type BorderBeamSize = "sm" | "md" | "lg";
export type BorderBeamRadius = "md" | "xl" | "2xl" | "full";

export interface BorderBeamProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Toggle beam visibility smoothly. */
  active?: boolean;
  /** Seconds per full perimeter orbit. */
  duration?: number;
  /** Any valid CSS color (e.g. "#2dd4bf", "#a855f7", or "prism"). */
  color?: string;
  /** Optional secondary trail color. */
  secondaryColor?: string;
  /** Arc length of the traveling light beam. */
  size?: BorderBeamSize;
  /** Border stroke thickness in pixels. */
  borderWidth?: number;
  /** Container corner radius. */
  radius?: BorderBeamRadius;
  /** Reverse orbit direction. */
  reverse?: boolean;
  /** Adds subtle ambient outer glow matching the beam color. */
  glow?: boolean;
  /** Inner surface class override. */
  contentClassName?: string;
}

const NAMED_COLORS: Record<string, { primary: string; secondary: string }> = {
  teal: { primary: "#2dd4bf", secondary: "#06b6d4" },
  cobalt: { primary: "#3b82f6", secondary: "#38bdf8" },
  amber: { primary: "#fbbf24", secondary: "#f97316" },
  crimson: { primary: "#fb7185", secondary: "#e11d48" },
  prism: { primary: "#818cf8", secondary: "#2dd4bf" },
};

const SIZE_MULTIPLIER: Record<BorderBeamSize, number> = {
  sm: 0.65,
  md: 1,
  lg: 1.45,
};

const RADIUS_CLASS: Record<BorderBeamRadius, string> = {
  md: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  full: "rounded-full",
};

export function BorderBeam({
  active = true,
  duration = 4,
  color = "#e4e4e7",
  secondaryColor,
  size = "md",
  borderWidth = 1.5,
  radius = "2xl",
  reverse = false,
  glow = true,
  className,
  contentClassName,
  children,
  ...props
}: BorderBeamProps) {
  const radiusCls = RADIUS_CLASS[radius];
  const scaleSpan = SIZE_MULTIPLIER[size];

  const resolved = NAMED_COLORS[color];
  const primaryHex = resolved ? resolved.primary : color;
  const secondaryHex = secondaryColor ?? (resolved ? resolved.secondary : color);

  const conic = React.useMemo(() => {
    const a1 = Math.round(25 * scaleSpan);
    const a2 = Math.round(50 * scaleSpan);
    const a3 = Math.round(75 * scaleSpan);
    const a4 = Math.min(360, Math.round(105 * scaleSpan));

    if (color === "prism") {
      return `conic-gradient(from 0deg, transparent 0deg, #38bdf8 ${a1}deg, #818cf8 ${a2}deg, #f472b6 ${a3}deg, #2dd4bf ${a4}deg, transparent ${Math.min(360, a4 + 20)}deg)`;
    }
    return `conic-gradient(from 0deg, transparent 0deg, ${primaryHex} ${a1}deg, #ffffff ${a2}deg, ${secondaryHex} ${a3}deg, transparent ${a4}deg)`;
  }, [color, primaryHex, secondaryHex, scaleSpan]);

  return (
    <div
      className={cn("relative inline-block overflow-hidden", radiusCls, className)}
      style={{
        padding: `${borderWidth}px`,
        boxShadow: active && glow ? `0 0 28px -8px ${primaryHex}55` : undefined,
        transition: "box-shadow 250ms ease",
      }}
      {...props}
    >
      <div
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0 border border-[var(--jude-border-strong)]", radiusCls)}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300"
        style={{ opacity: active ? 1 : 0 }}
      >
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: "220%",
            aspectRatio: "1 / 1",
            background: conic,
            animation: `jude-beam-spin ${Math.max(1, duration)}s linear infinite ${reverse ? "reverse" : "normal"}`,
            willChange: "transform",
          }}
        />
      </div>

      <div
        className={cn(
          "relative z-10 h-full w-full bg-[var(--jude-bg-elevated)]",
          radiusCls,
          contentClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}
