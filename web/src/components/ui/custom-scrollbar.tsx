"use client";

import * as React from "react";

export interface CustomScrollAreaProps {
  children?: React.ReactNode;
  /** Maximum height of the scrollable viewport (e.g. "280px" or "100%"). */
  maxHeight?: string | number;
  /** Custom hex thumb color ("auto" adapts to light/dark theme). */
  color?: string;
  /** Keep the floating thumb visible even when not hovering/scrolling. */
  alwaysVisible?: boolean;
  /** Show subtle top/bottom edge fade shadows when content overflows. */
  edgeFade?: boolean;
  /** Show a compact scroll percentage pill in the corner while scrolling. */
  showProgress?: boolean;
  className?: string;
  viewportClassName?: string;
}

const DEFAULT_DEMO_ITEMS = [
  { id: "01", title: "Edge Function Deployed", meta: "iad1 · 18ms", tag: "LIVE" },
  { id: "02", title: "Neon Postgres Branch Synced", meta: "main → preview", tag: "DB" },
  { id: "03", title: "Pro License Activated", meta: "pro-team · 25 seats", tag: "PRO" },
  { id: "04", title: "CLI Bearer Token Issued", meta: "MacBook Pro M4", tag: "AUTH" },
  { id: "05", title: "Registry Manifest Rebuilt", meta: "77 Free · 245 Pro", tag: "CLI" },
  { id: "06", title: "Tailwind v4 Tokens Loaded", meta: "dark · monochrome", tag: "CSS" },
  { id: "07", title: "SVG Icon Bundle Tree-Shaken", meta: "140 icons · 4.2 kB", tag: "SVG" },
  { id: "08", title: "Web Audio Context Resumed", meta: "36 UI sounds", tag: "SFX" },
  { id: "09", title: "HMAC Webhook Verified", meta: "Lemon Squeezy · 200", tag: "PAY" },
  { id: "10", title: "Playwright A11y Audit Passed", meta: "0 violations", tag: "TEST" },
];

export function CustomScrollArea({
  children,
  maxHeight = 280,
  color = "auto",
  alwaysVisible = false,
  edgeFade = true,
  showProgress = true,
  className = "",
  viewportClassName = "",
}: CustomScrollAreaProps) {
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const hideTimerRef = React.useRef<number | null>(null);
  const dragStateRef = React.useRef<{ startY: number; startScrollTop: number } | null>(null);

  const [thumbHeight, setThumbHeight] = React.useState(0);
  const [thumbTop, setThumbTop] = React.useState(0);
  const [scrollable, setScrollable] = React.useState(false);
  const [atTop, setAtTop] = React.useState(true);
  const [atBottom, setAtBottom] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [active, setActive] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  const syncMetrics = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);

    if (maxScroll <= 1) {
      setScrollable(false);
      setAtTop(true);
      setAtBottom(true);
      setProgress(0);
      return;
    }

    setScrollable(true);
    setAtTop(scrollTop <= 2);
    setAtBottom(scrollTop >= maxScroll - 2);
    setProgress(Math.round((scrollTop / maxScroll) * 100));

    const trackPadding = 12;
    const trackH = Math.max(24, clientHeight - trackPadding);
    const nextThumbH = Math.max(28, Math.round((clientHeight / scrollHeight) * trackH));
    const maxThumbTop = Math.max(0, trackH - nextThumbH);
    setThumbHeight(nextThumbH);
    setThumbTop(Math.round((scrollTop / maxScroll) * maxThumbTop));
  }, []);

  React.useEffect(() => {
    syncMetrics();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncMetrics);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [syncMetrics, children]);

  React.useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const flashActive = () => {
    setActive(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      if (!dragStateRef.current) setActive(false);
    }, 900);
  };

  const handleScroll = () => {
    syncMetrics();
    flashActive();
  };

  const handleThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = viewportRef.current;
    if (!el) return;
    dragStateRef.current = { startY: e.clientY, startScrollTop: el.scrollTop };
    setDragging(true);
    setActive(true);

    const onMove = (ev: PointerEvent) => {
      const drag = dragStateRef.current;
      const vp = viewportRef.current;
      if (!drag || !vp) return;
      const trackH = Math.max(24, vp.clientHeight - 12);
      const maxThumbTravel = Math.max(1, trackH - thumbHeight);
      const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
      const deltaY = ev.clientY - drag.startY;
      vp.scrollTop = drag.startScrollTop + (deltaY / maxThumbTravel) * maxScroll;
    };

    const onUp = () => {
      dragStateRef.current = null;
      setDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      flashActive();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track || e.target !== track) return;
    const rect = track.getBoundingClientRect();
    const ratio = (e.clientY - rect.top) / rect.height;
    vp.scrollTo({
      top: ratio * (vp.scrollHeight - vp.clientHeight),
      behavior: "smooth",
    });
  };

  const thumbColor = color && color !== "auto" ? color : "var(--jude-fg-muted)";
  const showThumb = scrollable && (alwaysVisible || active || dragging);

  const content = children ?? (
    <div className="divide-y divide-[var(--jude-border)]">
      {DEFAULT_DEMO_ITEMS.map((item) => (
        <div
          key={item.id}
          className="flex items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-[var(--jude-bg-elevated)]/60 transition-colors"
        >
          <div className="min-w-0">
            <div className="truncate font-medium text-[var(--jude-fg)]">{item.title}</div>
            <div className="font-mono text-[10px] text-[var(--jude-fg-muted)]">{item.meta}</div>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--jude-fg-muted)]">
            {item.tag}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => {
        if (!dragStateRef.current) setActive(false);
      }}
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg)] ${className}`}
    >
      {/* Scrollable Viewport (Native Scrollbar Hidden) */}
      <div
        ref={viewportRef}
        onScroll={handleScroll}
        style={{ maxHeight: typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight }}
        className={`jude-scrollbar-hidden overflow-y-auto ${viewportClassName}`}
      >
        {content}
      </div>

      {/* Top & Bottom Edge Fade Masks */}
      {edgeFade && scrollable && !atTop && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-[var(--jude-bg)] to-transparent"
        />
      )}
      {edgeFade && scrollable && !atBottom && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-[var(--jude-bg)] to-transparent"
        />
      )}

      {/* Compact Scroll Progress Pill */}
      {showProgress && scrollable && (active || dragging) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-5 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)]/90 px-2 py-0.5 font-mono text-[10px] text-[var(--jude-fg-muted)] backdrop-blur-sm"
        >
          {progress}%
        </span>
      )}

      {/* Custom Floating Overlay Scrollbar Track + Draggable Pill Thumb */}
      {scrollable && (
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          className={`absolute top-1.5 right-1 bottom-1.5 z-10 w-2.5 rounded-full transition-opacity duration-200 cursor-pointer ${
            showThumb ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            onPointerDown={handleThumbPointerDown}
            style={{
              height: `${thumbHeight}px`,
              transform: `translateY(${thumbTop}px)`,
              backgroundColor: thumbColor,
            }}
            className={`mx-auto rounded-full transition-[width,opacity] duration-150 ${
              dragging ? "w-2 opacity-100" : "w-1.5 opacity-65 hover:w-2 hover:opacity-95"
            }`}
          />
        </div>
      )}
    </div>
  );
}
