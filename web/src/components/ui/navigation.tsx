"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// Tabs
// ============================================================================
export interface TabItem {
  value: string;
  label: string;
  content: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  variant?: "underline" | "pills";
  className?: string;
}

export function Tabs({
  items,
  defaultValue,
  value,
  onValueChange,
  variant = "underline",
  className,
}: TabsProps) {
  const [internal, setInternal] = React.useState(defaultValue ?? items[0]?.value ?? "");
  const active = value !== undefined ? value : internal;

  const setActive = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  const currentItem = items.find((i) => i.value === active) ?? items[0];

  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        className={cn(
          "flex items-center gap-1",
          variant === "underline"
            ? "border-b border-[var(--jude-border)]"
            : "rounded-[var(--jude-radius-md)] bg-[var(--jude-bg-muted)] p-1"
        )}
      >
        {items.map((item) => {
          const isSelected = item.value === active;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              disabled={item.disabled}
              onClick={() => setActive(item.value)}
              className={cn(
                "inline-flex items-center gap-2 text-sm font-medium transition-all cursor-pointer disabled:opacity-40",
                variant === "underline"
                  ? cn(
                      "border-b-2 px-3 py-2 -mb-px",
                      isSelected
                        ? "border-[var(--jude-primary)] text-[var(--jude-fg)]"
                        : "border-transparent text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
                    )
                  : cn(
                      "rounded-[var(--jude-radius-sm)] px-3 py-1.5",
                      isSelected
                        ? "bg-[var(--jude-bg-elevated)] text-[var(--jude-fg)] shadow-[var(--jude-shadow-xs)]"
                        : "text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)]"
                    )
              )}
            >
              <span>{item.label}</span>
              {item.badge !== undefined ? (
                <span className="rounded-full bg-[var(--jude-bg-muted)] px-1.5 py-0.5 text-[11px] text-[var(--jude-fg-muted)]">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {currentItem ? (
        <div role="tabpanel" className="pt-4">
          {currentItem.content}
        </div>
      ) : null}
    </div>
  );
}

// ============================================================================
// Breadcrumb
// ============================================================================
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumb({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center gap-1.5 text-sm", className)}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-[var(--jude-fg-muted)]" aria-hidden="true" /> : null}
            {item.href && !isLast ? (
              <a href={item.href} className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] transition-colors">
                {item.label}
              </a>
            ) : (
              <span aria-current={isLast ? "page" : undefined} className="font-medium text-[var(--jude-fg)]">
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

// ============================================================================
// Pagination
// ============================================================================
export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <nav aria-label="Pagination" className={cn("flex items-center gap-1", className)}>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)] disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? "page" : undefined}
          onClick={() => onPageChange(p)}
          className={cn(
            "inline-flex h-8 min-w-8 items-center justify-center rounded-[var(--jude-radius-md)] px-2 text-xs font-medium transition-colors cursor-pointer",
            p === page
              ? "bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
              : "border border-transparent text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)]"
          )}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
        className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)] disabled:opacity-40 cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}

// ============================================================================
// CommandMenu (Keyboard-driven quick command palette)
// ============================================================================
export interface CommandAction {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  onSelect: () => void;
}

export function CommandMenu({
  open,
  onOpenChange,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: CommandAction[];
}) {
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.key) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[var(--jude-z-modal)] flex items-start justify-center pt-[15vh] p-4">
      <div
        className="fixed inset-0 bg-[var(--jude-bg-overlay)] backdrop-blur-[2px]"
        onClick={() => onOpenChange(false)}
      />
      <div
        role="dialog"
        aria-label="Command menu"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-[var(--jude-radius-xl)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] shadow-[var(--jude-shadow-xl)]"
      >
        <div className="flex items-center gap-2 border-b border-[var(--jude-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--jude-fg-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search..."
            className="w-full bg-transparent text-sm text-[var(--jude-fg)] outline-none placeholder:text-[var(--jude-fg-muted)]"
          />
          <kbd className="rounded border border-[var(--jude-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--jude-fg-muted)]">
            ESC
          </kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--jude-fg-muted)]">No matching commands.</p>
          ) : (
            filtered.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  action.onSelect();
                  onOpenChange(false);
                }}
                className="flex w-full items-center justify-between rounded-[var(--jude-radius-md)] px-3 py-2 text-left text-sm text-[var(--jude-fg)] hover:bg-[var(--jude-bg-muted)] cursor-pointer"
              >
                <div>
                  <span className="font-medium">{action.label}</span>
                  <span className="ml-2 text-xs text-[var(--jude-fg-muted)]">{action.group}</span>
                </div>
                {action.shortcut ? (
                  <kbd className="font-mono text-[11px] text-[var(--jude-fg-muted)]">{action.shortcut}</kbd>
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Sidebar & NavigationMenu & Menubar
// ============================================================================
export interface SidebarNavItem {
  id: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  active?: boolean;
  badge?: string;
  onClick?: () => void;
}

export function Sidebar({
  header,
  items,
  footer,
  className,
}: {
  header?: React.ReactNode;
  items: SidebarNavItem[];
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <aside
      className={cn(
        "flex h-full w-64 flex-col border-r border-[var(--jude-border)] bg-[var(--jude-bg-subtle)]",
        className
      )}
    >
      {header ? <div className="border-b border-[var(--jude-border)] px-4 py-4">{header}</div> : null}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => {
          const classes = cn(
            "flex w-full items-center justify-between rounded-[var(--jude-radius-md)] px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
            item.active
              ? "bg-[var(--jude-primary-soft)] text-[var(--jude-primary-soft-fg)]"
              : "text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)] hover:text-[var(--jude-fg)]"
          );
          const content = (
            <>
              <span className="flex items-center gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {item.badge ? (
                <span className="rounded-full bg-[var(--jude-bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--jude-fg-muted)]">
                  {item.badge}
                </span>
              ) : null}
            </>
          );
          return item.href ? (
            <a key={item.id} href={item.href} className={classes}>
              {content}
            </a>
          ) : (
            <button key={item.id} type="button" onClick={item.onClick} className={classes}>
              {content}
            </button>
          );
        })}
      </nav>
      {footer ? <div className="border-t border-[var(--jude-border)] p-3">{footer}</div> : null}
    </aside>
  );
}

export function Menubar({
  items,
  className,
}: {
  items: Array<{ label: string; onClick: () => void; active?: boolean }>;
  className?: string;
}) {
  return (
    <div
      role="menubar"
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-1",
        className
      )}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          onClick={item.onClick}
          className={cn(
            "rounded-[var(--jude-radius-sm)] px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
            item.active
              ? "bg-[var(--jude-primary-soft)] text-[var(--jude-primary-soft-fg)]"
              : "text-[var(--jude-fg-secondary)] hover:bg-[var(--jude-bg-muted)] hover:text-[var(--jude-fg)]"
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
