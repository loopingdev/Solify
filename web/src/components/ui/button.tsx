"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "../utils";

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium",
    "rounded-[var(--jude-radius-md)] transition-all duration-150 select-none cursor-pointer",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--jude-ring-offset)]",
    "disabled:pointer-events-none disabled:opacity-50",
    "active:scale-[0.98]",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)] shadow-[var(--jude-shadow-xs)] hover:bg-[var(--jude-primary-hover)] active:bg-[var(--jude-primary-active)]",
        secondary:
          "bg-[var(--jude-secondary)] text-[var(--jude-secondary-fg)] hover:bg-[var(--jude-secondary-hover)] border border-[var(--jude-border)]",
        outline:
          "border border-[var(--jude-border-strong)] bg-transparent text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)]",
        ghost:
          "bg-transparent text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)] hover:text-[var(--jude-fg)]",
        danger:
          "bg-[var(--jude-danger)] text-[var(--jude-danger-fg)] shadow-[var(--jude-shadow-xs)] hover:bg-[var(--jude-danger-hover)]",
        link: "text-[var(--jude-primary)] underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        xs: "h-7 px-2.5 text-xs",
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-11 px-5 text-sm",
        xl: "h-12 px-6 text-base",
      },
      fullWidth: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export function resolveButtonColorStyle(
  bgColor?: string,
  textColor?: string
): React.CSSProperties | undefined {
  if (!bgColor || bgColor === "auto") return undefined;
  const clean = bgColor.replace("#", "").trim();
  let rgb: [number, number, number] | null = null;
  if (clean.length === 3) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) rgb = [r, g, b];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) rgb = [r, g, b];
  }
  if (!rgb) return undefined;
  const isLight = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.62;
  return {
    backgroundColor: bgColor,
    color: textColor && textColor !== "auto" ? textColor : isLight ? "#111111" : "#fafafa",
    borderColor: isLight ? "rgba(17, 17, 17, 0.14)" : "transparent",
  };
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Custom hex fill color ("auto" adapts to light/dark theme). */
  bgColor?: string;
  /** Optional text color override (auto-contrasted from bgColor when omitted). */
  textColor?: string;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      fullWidth,
      bgColor = "auto",
      textColor,
      style,
      loading = false,
      loadingText,
      leftIcon,
      rightIcon,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const colorStyle = resolveButtonColorStyle(bgColor, textColor);
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        style={colorStyle ? { ...colorStyle, ...style } : style}
        className={cn(buttonVariants({ variant, size, fullWidth }), className)}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingText ?? children}</span>
          </>
        ) : (
          <>
            {leftIcon ? <span className="shrink-0" aria-hidden="true">{leftIcon}</span> : null}
            {children}
            {rightIcon ? <span className="shrink-0" aria-hidden="true">{rightIcon}</span> : null}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
