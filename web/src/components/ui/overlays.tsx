"use client";

import * as React from "react";
import { X, CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// Dialog & AlertDialog
// ============================================================================
export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  role?: "dialog" | "alertdialog";
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  role = "dialog",
}: DialogProps) {
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  const maxWidth = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" }[size];

  return (
    <div className="fixed inset-0 z-[var(--jude-z-modal)] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[var(--jude-bg-overlay)] backdrop-blur-[2px]"
        onClick={() => role === "dialog" && onOpenChange(false)}
        aria-hidden="true"
      />
      <div
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "relative z-10 w-full rounded-[var(--jude-radius-xl)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] shadow-[var(--jude-shadow-xl)]",
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--jude-border-subtle)] px-6 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-[var(--jude-fg)]">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="mt-1 text-sm text-[var(--jude-fg-muted)]">
                {description}
              </p>
            ) : null}
          </div>
          {role === "dialog" ? (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close dialog"
              className="rounded-[var(--jude-radius-sm)] p-1 text-[var(--jude-fg-muted)] hover:bg-[var(--jude-bg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--jude-border-subtle)] px-6 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AlertDialog(props: Omit<DialogProps, "role">) {
  return <Dialog {...props} role="alertdialog" />;
}

// ============================================================================
// Drawer
// ============================================================================
export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: "right" | "left";
  children: React.ReactNode;
}

export function Drawer({ open, onOpenChange, title, description, side = "right", children }: DrawerProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[var(--jude-z-modal)] flex">
      <div
        className="fixed inset-0 bg-[var(--jude-bg-overlay)] backdrop-blur-[2px]"
        onClick={() => onOpenChange(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative z-10 flex h-full w-full max-w-md flex-col border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] shadow-[var(--jude-shadow-xl)]",
          side === "right" ? "ml-auto border-l" : "mr-auto border-r"
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--jude-border)] px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--jude-fg)]">{title}</h2>
            {description ? <p className="mt-1 text-xs text-[var(--jude-fg-muted)]">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close drawer"
            className="rounded p-1 text-[var(--jude-fg-muted)] hover:bg-[var(--jude-bg-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ============================================================================
// Popover
// ============================================================================
export interface PopoverProps {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
}

export function Popover({ trigger, children, align = "start", className }: PopoverProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const alignClass = {
    start: "left-0",
    center: "left-1/2 -translate-x-1/2",
    end: "right-0",
  }[align];

  return (
    <div ref={containerRef} className={cn("relative inline-flex", className)}>
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open ? (
        <div
          className={cn(
            "absolute top-full z-[var(--jude-z-popover)] mt-2 min-w-[220px] rounded-[var(--jude-radius-lg)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-4 shadow-[var(--jude-shadow-lg)]",
            alignClass
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

// ============================================================================
// DropdownMenu & ContextMenu
// ============================================================================
export interface MenuItem {
  id: string;
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
}

export function DropdownMenu({ trigger, items, align = "end" }: DropdownMenuProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute top-full z-[var(--jude-z-dropdown)] mt-1.5 min-w-[190px] rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-1 shadow-[var(--jude-shadow-lg)]",
            align === "end" ? "right-0" : "left-0"
          )}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect();
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-[var(--jude-radius-sm)] px-2.5 py-1.5 text-left text-sm transition-colors cursor-pointer disabled:opacity-40",
                item.danger
                  ? "text-[var(--jude-danger)] hover:bg-[var(--jude-danger-soft)]"
                  : "text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)]"
              )}
            >
              <span className="flex items-center gap-2">
                {item.icon}
                {item.label}
              </span>
              {item.shortcut ? (
                <kbd className="font-mono text-[11px] text-[var(--jude-fg-muted)]">{item.shortcut}</kbd>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ContextMenu({
  children,
  items,
}: {
  children: React.ReactNode;
  items: MenuItem[];
}) {
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener("click", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", close);
    };
  }, [pos]);

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        setPos({ x: e.clientX, y: e.clientY });
      }}
      className="relative"
    >
      {children}
      {pos ? (
        <div
          role="menu"
          style={{ left: pos.x, top: pos.y }}
          className="fixed z-[var(--jude-z-popover)] min-w-[180px] rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-1 shadow-[var(--jude-shadow-lg)]"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                item.onSelect();
                setPos(null);
              }}
              className="flex w-full items-center justify-between rounded-[var(--jude-radius-sm)] px-2.5 py-1.5 text-sm text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)] cursor-pointer"
            >
              <span>{item.label}</span>
              {item.shortcut ? <kbd className="font-mono text-[11px] text-[var(--jude-fg-muted)]">{item.shortcut}</kbd> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ============================================================================
// Toast System
// ============================================================================
export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: "info" | "success" | "warning" | "danger";
}

interface ToastContextValue {
  toast: (msg: Omit<ToastMessage, "id">) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastMessage[]>([]);

  const toast = React.useCallback((msg: Omit<ToastMessage, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...msg, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const icons = {
    info: <Info className="h-4 w-4 text-[var(--jude-info)]" />,
    success: <CheckCircle2 className="h-4 w-4 text-[var(--jude-success)]" />,
    warning: <AlertTriangle className="h-4 w-4 text-[var(--jude-warning)]" />,
    danger: <XCircle className="h-4 w-4 text-[var(--jude-danger)]" />,
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[var(--jude-z-toast)] flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="flex items-start gap-3 rounded-[var(--jude-radius-lg)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-4 shadow-[var(--jude-shadow-lg)]"
          >
            <span className="mt-0.5 shrink-0">{icons[t.tone ?? "info"]}</span>
            <div className="flex-1">
              <div className="text-sm font-semibold text-[var(--jude-fg)]">{t.title}</div>
              {t.description ? (
                <div className="mt-0.5 text-xs text-[var(--jude-fg-muted)]">{t.description}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
