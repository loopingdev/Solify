"use client";

import * as React from "react";
import { Check, Copy, RotateCcw, Terminal } from "lucide-react";

const CLI_RUNNERS = new Set(["npx", "pnpm", "npm", "yarn", "bun", "git", "curl", "node", "tsx"]);
const CLI_SUBCOMMANDS = new Set(["init", "add", "login", "logout", "list", "update", "whoami", "install", "run", "exec"]);

function renderColoredCli(text: string): React.ReactNode {
  if (!text) return null;
  const parts = text.split(/(\s+)/);
  let nonSpaceIndex = 0;

  return parts.map((part, idx) => {
    if (!part || /^\s+$/.test(part)) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    const wordIdx = nonSpaceIndex++;
    let cls = "text-[var(--jude-fg)]";

    if (part === "$") {
      cls = "text-[var(--jude-fg-muted)] select-none";
    } else if (part.startsWith("--") || (part.startsWith("-") && part.length > 1)) {
      cls = "text-violet-600 dark:text-violet-400";
    } else if (part.startsWith("<") && part.endsWith(">")) {
      cls = "text-rose-600 dark:text-rose-400";
    } else if (CLI_RUNNERS.has(part) || (wordIdx === 0 && "npx".startsWith(part))) {
      cls = "text-emerald-600 dark:text-emerald-400 font-medium";
    } else if (part === "jude-ui" || part.startsWith("@jude")) {
      cls = "text-sky-600 dark:text-sky-400 font-medium";
    } else if (CLI_SUBCOMMANDS.has(part)) {
      cls = "text-amber-600 dark:text-amber-300 font-medium";
    }

    return (
      <span key={idx} className={cls}>
        {part}
      </span>
    );
  });
}

// ============================================================================
// 1. TypingCommandSnippet — Animated CLI Command Bar with Copy & Cursor
// ============================================================================
export interface TypingCommandSnippetProps {
  /** One or more CLI commands to type out sequentially. */
  commands?: string[];
  /** Milliseconds per typed character. */
  typingSpeed?: number;
  /** Milliseconds per deleted character when cycling. */
  deleteSpeed?: number;
  /** Pause duration after finishing a command before deleting/cycling. */
  pauseMs?: number;
  /** Whether to loop through commands continuously. */
  loop?: boolean;
  /** Visual style: 'pill' for hero CTAs or 'inline' for compact chrome bars. */
  variant?: "pill" | "inline";
  /** Custom hex cursor & accent color. */
  color?: string;
  className?: string;
}

export function TypingCommandSnippet({
  commands = [
    "npx @judeui/cli init",
    "npx @judeui/cli add border-beam",
    "npx @judeui/cli add magnetic-glow-button",
  ],
  typingSpeed = 48,
  deleteSpeed = 24,
  pauseMs = 1900,
  loop = true,
  variant = "pill",
  color = "#e4e4e7",
  className = "",
}: TypingCommandSnippetProps) {
  const safeCommands = React.useMemo(
    () => (commands.length > 0 ? commands : ["npx @judeui/cli init"]),
    [commands]
  );
  const commandsKey = safeCommands.join("\0");

  const [cmdIdx, setCmdIdx] = React.useState(0);
  const [displayed, setDisplayed] = React.useState("");
  const [phase, setPhase] = React.useState<"typing" | "pausing" | "deleting">("typing");
  const [copied, setCopied] = React.useState(false);

  // Reset typing cleanly when command list changes (e.g. tab switch)
  React.useEffect(() => {
    setCmdIdx(0);
    setDisplayed("");
    setPhase("typing");
  }, [commandsKey]);

  const currentCommand = safeCommands[cmdIdx % safeCommands.length]!;

  React.useEffect(() => {
    let timer: number;

    if (phase === "typing") {
      if (displayed.length < currentCommand.length) {
        timer = window.setTimeout(() => {
          setDisplayed(currentCommand.slice(0, displayed.length + 1));
        }, typingSpeed);
      } else if (loop && safeCommands.length > 1) {
        timer = window.setTimeout(() => setPhase("deleting"), pauseMs);
      } else {
        setPhase("pausing");
      }
    } else if (phase === "deleting") {
      if (displayed.length > 0) {
        timer = window.setTimeout(() => {
          setDisplayed(currentCommand.slice(0, displayed.length - 1));
        }, deleteSpeed);
      } else {
        setCmdIdx((i) => (i + 1) % safeCommands.length);
        setPhase("typing");
      }
    }

    return () => window.clearTimeout(timer);
  }, [displayed, phase, currentCommand, typingSpeed, deleteSpeed, pauseMs, loop, safeCommands.length]);

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(currentCommand);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  if (variant === "inline") {
    return (
      <div className={`inline-flex items-center gap-2 font-mono text-xs text-[var(--jude-fg-secondary)] ${className}`}>
        <span className="select-none text-[var(--jude-fg-muted)]">$</span>
        <span className="min-w-0 truncate">
          {renderColoredCli(displayed)}
          <span
            aria-hidden="true"
            style={{ backgroundColor: color }}
            className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] animate-pulse align-baseline"
          />
        </span>
        <button
          type="button"
          onClick={copyCommand}
          aria-label={`Copy ${currentCommand}`}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--jude-fg-muted)] hover:bg-[var(--jude-bg)] hover:text-[var(--jude-fg)] transition-colors cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-[#34d399]" /> : <Copy className="h-3 w-3" />}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex h-11 items-center gap-2.5 rounded-full border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] pl-4 pr-2 font-mono text-xs text-[var(--jude-fg)] ${className}`}
    >
      <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--jude-fg-muted)]" />
      <span className="min-w-[168px] text-left">
        <span className="mr-1.5 select-none text-[var(--jude-fg-muted)]">$</span>
        <span>{renderColoredCli(displayed)}</span>
        <span
          aria-hidden="true"
          style={{ backgroundColor: color }}
          className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] animate-pulse align-baseline"
        />
      </span>
      <button
        type="button"
        onClick={copyCommand}
        aria-label={`Copy ${currentCommand}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] transition-colors cursor-pointer"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#34d399]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

// ============================================================================
// 2. TypewriterHeadline — Rotating Multi-Phrase Studio Typewriter
// ============================================================================
export interface TypewriterHeadlineProps {
  prefix?: string;
  phrases?: string[];
  color?: string;
  typingSpeed?: number;
  className?: string;
}

export function TypewriterHeadline({
  prefix = "Ship",
  phrases = [
    "production React UI.",
    "zero-lag Canvas physics.",
    "real-color SVG icons.",
    "owned TypeScript code.",
  ],
  color = "#e4e4e7",
  typingSpeed = 52,
  className = "",
}: TypewriterHeadlineProps) {
  const [idx, setIdx] = React.useState(0);
  const [text, setText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);

  const phrase = phrases[idx % phrases.length] ?? "";

  React.useEffect(() => {
    let timer: number;
    if (!deleting) {
      if (text.length < phrase.length) {
        timer = window.setTimeout(() => setText(phrase.slice(0, text.length + 1)), typingSpeed);
      } else {
        timer = window.setTimeout(() => setDeleting(true), 1700);
      }
    } else if (text.length > 0) {
      timer = window.setTimeout(() => setText(phrase.slice(0, text.length - 1)), 26);
    } else {
      setDeleting(false);
      setIdx((i) => (i + 1) % phrases.length);
    }
    return () => window.clearTimeout(timer);
  }, [text, deleting, phrase, phrases.length, typingSpeed]);

  return (
    <div className={`text-center font-medium tracking-tight text-2xl sm:text-3xl text-[var(--jude-fg-muted)] ${className}`}>
      <span>{prefix} </span>
      <span style={{ color }} className="font-semibold">
        {text}
      </span>
      <span
        aria-hidden="true"
        style={{ backgroundColor: color }}
        className="ml-1 inline-block h-[0.9em] w-[2.5px] translate-y-[3px] animate-pulse align-baseline"
      />
    </div>
  );
}

// ============================================================================
// 3. TerminalStreamTyping — Realistic Multi-Step CLI Install Streamer
// ============================================================================
const DEFAULT_STREAM_LINES = [
  { kind: "cmd" as const, text: "$ npx @judeui/cli init" },
  { kind: "ok" as const, text: "✓ Detected Next.js 15 App Router & TypeScript strict" },
  { kind: "ok" as const, text: "✓ Configured Tailwind CSS v4 studio tokens" },
  { kind: "ok" as const, text: "✓ Verified JudeUI Pro Bearer license" },
  { kind: "done" as const, text: "Ready. Run `npx @judeui/cli add magnetic-glow-button`." },
];

export function TerminalStreamTyping({
  color = "#e4e4e7",
  className = "",
}: {
  color?: string;
  className?: string;
}) {
  const [runId, setRunId] = React.useState(0);
  const [typedCmd, setTypedCmd] = React.useState("");
  const [visibleSteps, setVisibleSteps] = React.useState(0);

  const cmdText = DEFAULT_STREAM_LINES[0]!.text;

  React.useEffect(() => {
    setTypedCmd("");
    setVisibleSteps(0);
    const timers: number[] = [];

    for (let i = 1; i <= cmdText.length; i++) {
      timers.push(
        window.setTimeout(() => setTypedCmd(cmdText.slice(0, i)), i * 38)
      );
    }

    const baseDelay = cmdText.length * 38 + 260;
    for (let step = 1; step < DEFAULT_STREAM_LINES.length; step++) {
      timers.push(
        window.setTimeout(() => setVisibleSteps(step), baseDelay + (step - 1) * 440)
      );
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [runId, cmdText]);

  return (
    <div
      className={`w-full max-w-md overflow-hidden rounded-2xl border border-[var(--jude-border-strong)] bg-[var(--jude-bg-elevated)] font-mono text-xs ${className}`}
    >
      <div className="flex items-center justify-between border-b border-[var(--jude-border)] px-3.5 py-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--jude-border-strong)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--jude-border-strong)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--jude-border-strong)]" />
          <span className="ml-2 text-[10px] text-[var(--jude-fg-muted)]">jude-cli</span>
        </div>
        <button
          type="button"
          onClick={() => setRunId((r) => r + 1)}
          aria-label="Replay terminal stream"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg)] px-2 py-0.5 text-[10px] text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          <span>Replay</span>
        </button>
      </div>
      <div className="min-h-[146px] space-y-2 bg-[var(--jude-bg)] p-4">
        <div className="text-[var(--jude-fg)]">
          {renderColoredCli(typedCmd)}
          {visibleSteps === 0 && (
            <span
              aria-hidden="true"
              style={{ backgroundColor: color }}
              className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-[2px] animate-pulse"
            />
          )}
        </div>
        {DEFAULT_STREAM_LINES.slice(1, visibleSteps + 1).map((line) => (
          <div
            key={line.text}
            style={{
              color: line.kind === "done" ? color : undefined,
            }}
            className={
              line.kind === "ok"
                ? "text-[#34d399]"
                : "pt-1 font-medium text-[var(--jude-fg)]"
            }
          >
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
