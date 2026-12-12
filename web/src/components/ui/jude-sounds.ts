"use client";

import * as React from "react";

export type JudeSoundCategory =
  | "Commerce & Web3"
  | "Feedback"
  | "Interactions"
  | "Notifications";

export type JudeSoundId =
  | "ai-complete"
  | "ai-thinking"
  | "call-ring"
  | "card-flip"
  | "click-crisp"
  | "click-soft"
  | "coin-drop"
  | "copy-confirm"
  | "copy-snap"
  | "delete-thud"
  | "delete-whoosh"
  | "drag-drop"
  | "drag-lift"
  | "error-buzz"
  | "filter-click"
  | "hover-tick"
  | "info-blip"
  | "keypress-mech"
  | "level-up"
  | "mention-ping"
  | "message-received"
  | "message-sent"
  | "mint-chime"
  | "modal-close"
  | "modal-open"
  | "notification-bell"
  | "payment-coin"
  | "payment-success"
  | "pop-bubble"
  | "success-chime"
  | "swipe-whoosh"
  | "toggle-off"
  | "toggle-on"
  | "tx-confirmed"
  | "unlock-vault"
  | "warning-ping";

export interface JudeSoundMeta {
  id: JudeSoundId;
  name: string;
  category: JudeSoundCategory;
  durationMs: number;
  description: string;
  tags: string[];
}

export interface PlaySoundOptions {
  /** Master volume multiplier from 0 to 1 (default 0.5). */
  volume?: number;
  /** Pitch multiplier from 0.5 to 1.8 (default 1.0). */
  pitch?: number;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  {
    type = "sine",
    freqStart,
    freqEnd = freqStart,
    delay = 0,
    duration = 0.08,
    gainPeak = 0.25,
    volume = 0.5,
    pitch = 1,
  }: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration?: number;
    gainPeak?: number;
    volume?: number;
    pitch?: number;
  }
) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freqStart * pitch), now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * pitch), now + duration);
  }

  const peak = Math.max(0.0001, gainPeak * Math.max(0, Math.min(1, volume)));
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.012, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise(
  ctx: AudioContext,
  {
    delay = 0,
    duration = 0.06,
    filterFreq = 1800,
    gainPeak = 0.16,
    volume = 0.5,
  }: {
    delay?: number;
    duration?: number;
    filterFreq?: number;
    gainPeak?: number;
    volume?: number;
  }
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.4;

  const gain = ctx.createGain();
  const now = ctx.currentTime + delay;
  const peak = Math.max(0.0001, gainPeak * Math.max(0, Math.min(1, volume)));
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
  source.stop(now + duration + 0.02);
}

/**
 * Play any JudeUI micro-interaction sound with zero audio asset downloads.
 */
export function playJudeSound(id: JudeSoundId, options: PlaySoundOptions = {}): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const volume = options.volume ?? 0.55;
  const pitch = options.pitch ?? 1;

  switch (id) {
    case "click-crisp":
      playTone(ctx, { type: "triangle", freqStart: 1200, freqEnd: 420, duration: 0.032, gainPeak: 0.28, volume, pitch });
      playNoise(ctx, { duration: 0.018, filterFreq: 3200, gainPeak: 0.12, volume });
      break;

    case "click-soft":
      playTone(ctx, { type: "sine", freqStart: 540, freqEnd: 280, duration: 0.042, gainPeak: 0.22, volume, pitch });
      break;

    case "hover-tick":
      playTone(ctx, { type: "sine", freqStart: 920, freqEnd: 760, duration: 0.022, gainPeak: 0.12, volume, pitch });
      break;

    case "toggle-on":
      playTone(ctx, { type: "sine", freqStart: 420, freqEnd: 740, duration: 0.075, gainPeak: 0.24, volume, pitch });
      break;

    case "toggle-off":
      playTone(ctx, { type: "sine", freqStart: 640, freqEnd: 340, duration: 0.075, gainPeak: 0.22, volume, pitch });
      break;

    case "keypress-mech":
      playNoise(ctx, { duration: 0.022, filterFreq: 2600, gainPeak: 0.22, volume });
      playTone(ctx, { type: "square", freqStart: 320, freqEnd: 110, duration: 0.028, gainPeak: 0.14, volume, pitch });
      break;

    case "pop-bubble":
      playTone(ctx, { type: "sine", freqStart: 280, freqEnd: 880, duration: 0.065, gainPeak: 0.28, volume, pitch });
      break;

    case "swipe-whoosh":
      playNoise(ctx, { duration: 0.14, filterFreq: 950, gainPeak: 0.22, volume });
      playTone(ctx, { type: "sine", freqStart: 240, freqEnd: 520, duration: 0.13, gainPeak: 0.1, volume, pitch });
      break;

    case "success-chime":
      playTone(ctx, { type: "sine", freqStart: 523.25, delay: 0, duration: 0.12, gainPeak: 0.24, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 659.25, delay: 0.08, duration: 0.14, gainPeak: 0.24, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 783.99, delay: 0.16, duration: 0.24, gainPeak: 0.26, volume, pitch });
      break;

    case "error-buzz":
      playTone(ctx, { type: "sawtooth", freqStart: 190, freqEnd: 145, delay: 0, duration: 0.11, gainPeak: 0.16, volume, pitch });
      playTone(ctx, { type: "sawtooth", freqStart: 155, freqEnd: 120, delay: 0.11, duration: 0.14, gainPeak: 0.16, volume, pitch });
      break;

    case "warning-ping":
      playTone(ctx, { type: "triangle", freqStart: 620, freqEnd: 520, delay: 0, duration: 0.1, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "triangle", freqStart: 620, freqEnd: 520, delay: 0.13, duration: 0.12, gainPeak: 0.2, volume, pitch });
      break;

    case "info-blip":
      playTone(ctx, { type: "sine", freqStart: 700, freqEnd: 860, duration: 0.09, gainPeak: 0.2, volume, pitch });
      break;

    case "copy-confirm":
      playTone(ctx, { type: "sine", freqStart: 880, delay: 0, duration: 0.055, gainPeak: 0.2, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 1174.66, delay: 0.05, duration: 0.09, gainPeak: 0.22, volume, pitch });
      break;

    case "delete-thud":
      playTone(ctx, { type: "triangle", freqStart: 220, freqEnd: 68, duration: 0.12, gainPeak: 0.28, volume, pitch });
      playNoise(ctx, { duration: 0.05, filterFreq: 600, gainPeak: 0.14, volume });
      break;

    case "notification-bell":
      playTone(ctx, { type: "sine", freqStart: 1046.5, delay: 0, duration: 0.28, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 1318.5, delay: 0.06, duration: 0.3, gainPeak: 0.18, volume, pitch });
      break;

    case "message-sent":
      playTone(ctx, { type: "sine", freqStart: 480, freqEnd: 920, duration: 0.09, gainPeak: 0.22, volume, pitch });
      break;

    case "message-received":
      playTone(ctx, { type: "sine", freqStart: 587.33, delay: 0, duration: 0.09, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 880, delay: 0.07, duration: 0.14, gainPeak: 0.22, volume, pitch });
      break;

    case "mention-ping":
      playTone(ctx, { type: "triangle", freqStart: 987.77, delay: 0, duration: 0.09, gainPeak: 0.2, volume, pitch });
      playTone(ctx, { type: "triangle", freqStart: 1318.51, delay: 0.08, duration: 0.18, gainPeak: 0.22, volume, pitch });
      break;

    case "call-ring":
      playTone(ctx, { type: "sine", freqStart: 659.25, delay: 0, duration: 0.14, gainPeak: 0.2, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 783.99, delay: 0.14, duration: 0.14, gainPeak: 0.2, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 987.77, delay: 0.28, duration: 0.22, gainPeak: 0.22, volume, pitch });
      break;

    case "payment-coin":
      playTone(ctx, { type: "sine", freqStart: 987.77, delay: 0, duration: 0.08, gainPeak: 0.24, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 1318.51, delay: 0.07, duration: 0.26, gainPeak: 0.26, volume, pitch });
      break;

    case "level-up":
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        playTone(ctx, {
          type: "triangle",
          freqStart: freq,
          delay: idx * 0.065,
          duration: idx === 3 ? 0.26 : 0.1,
          gainPeak: 0.22,
          volume,
          pitch,
        });
      });
      break;

    case "tx-confirmed":
      playTone(ctx, { type: "sine", freqStart: 523.25, delay: 0, duration: 0.1, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 783.99, delay: 0.08, duration: 0.12, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 1046.5, delay: 0.16, duration: 0.28, gainPeak: 0.24, volume, pitch });
      break;

    case "mint-chime":
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          delay: idx * 0.055,
          duration: 0.24,
          gainPeak: 0.2,
          volume,
          pitch,
        });
      });
      break;

    case "unlock-vault":
      playNoise(ctx, { duration: 0.025, filterFreq: 2200, gainPeak: 0.16, volume });
      playTone(ctx, { type: "triangle", freqStart: 310, freqEnd: 620, delay: 0.03, duration: 0.12, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 880, delay: 0.12, duration: 0.18, gainPeak: 0.2, volume, pitch });
      break;

    case "ai-thinking":
      playTone(ctx, { type: "sine", freqStart: 392, freqEnd: 440, delay: 0, duration: 0.16, gainPeak: 0.14, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 587.33, freqEnd: 659.25, delay: 0.08, duration: 0.18, gainPeak: 0.12, volume, pitch });
      break;

    case "ai-complete":
      [523.25, 659.25, 783.99, 987.77].forEach((freq, idx) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          delay: idx * 0.05,
          duration: 0.26,
          gainPeak: 0.16,
          volume,
          pitch,
        });
      });
      break;

    case "card-flip":
      playNoise(ctx, { duration: 0.04, filterFreq: 2600, gainPeak: 0.2, volume });
      playTone(ctx, { type: "triangle", freqStart: 520, freqEnd: 320, delay: 0.01, duration: 0.055, gainPeak: 0.15, volume, pitch });
      break;

    case "coin-drop":
      playTone(ctx, { type: "sine", freqStart: 1567.98, delay: 0, duration: 0.09, gainPeak: 0.22, volume, pitch });
      playTone(ctx, { type: "sine", freqStart: 2093, delay: 0.055, duration: 0.22, gainPeak: 0.2, volume, pitch });
      break;

    case "copy-snap":
      playNoise(ctx, { duration: 0.018, filterFreq: 3400, gainPeak: 0.15, volume });
      playTone(ctx, { type: "sine", freqStart: 1200, freqEnd: 1680, delay: 0.01, duration: 0.06, gainPeak: 0.18, volume, pitch });
      break;

    case "delete-whoosh":
      playNoise(ctx, { duration: 0.12, filterFreq: 950, gainPeak: 0.18, volume });
      playTone(ctx, { type: "sine", freqStart: 360, freqEnd: 130, delay: 0, duration: 0.13, gainPeak: 0.18, volume, pitch });
      break;

    case "drag-lift":
      playTone(ctx, { type: "sine", freqStart: 280, freqEnd: 480, delay: 0, duration: 0.07, gainPeak: 0.18, volume, pitch });
      break;

    case "drag-drop":
      playTone(ctx, { type: "triangle", freqStart: 240, freqEnd: 110, delay: 0, duration: 0.08, gainPeak: 0.24, volume, pitch });
      break;

    case "filter-click":
      playTone(ctx, { type: "triangle", freqStart: 920, freqEnd: 640, delay: 0, duration: 0.028, gainPeak: 0.16, volume, pitch });
      break;

    case "modal-open":
      playTone(ctx, { type: "sine", freqStart: 320, freqEnd: 640, delay: 0, duration: 0.13, gainPeak: 0.15, volume, pitch });
      break;

    case "modal-close":
      playTone(ctx, { type: "sine", freqStart: 560, freqEnd: 260, delay: 0, duration: 0.11, gainPeak: 0.14, volume, pitch });
      break;

    case "payment-success":
      [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
        playTone(ctx, {
          type: "sine",
          freqStart: freq,
          delay: idx * 0.06,
          duration: idx === 3 ? 0.34 : 0.12,
          gainPeak: 0.2,
          volume,
          pitch,
        });
      });
      break;
  }
}

/**
 * React hook for triggering JudeUI Web Audio sounds in UI event handlers.
 */
export function useJudeSound(id: JudeSoundId, defaults?: PlaySoundOptions) {
  const play = React.useCallback(
    (overrides?: PlaySoundOptions) => {
      playJudeSound(id, { ...defaults, ...overrides });
    },
    [id, defaults?.volume, defaults?.pitch]
  );

  return { play };
}

const RAW_SOUNDS: JudeSoundMeta[] = [
  // Interactions
  { id: "click-crisp", name: "Click Crisp", category: "Interactions", durationMs: 35, description: "Tactile high-precision button click.", tags: ["button", "tap", "click"] },
  { id: "click-soft", name: "Click Soft", category: "Interactions", durationMs: 45, description: "Gentle muted tap for secondary controls.", tags: ["button", "soft", "subtle"] },
  { id: "hover-tick", name: "Hover Tick", category: "Interactions", durationMs: 25, description: "Ultra-light tick for menu and dock hover.", tags: ["hover", "tick", "menu"] },
  { id: "toggle-on", name: "Toggle On", category: "Interactions", durationMs: 80, description: "Upward pitch sweep for enabling switches.", tags: ["switch", "on", "enable"] },
  { id: "toggle-off", name: "Toggle Off", category: "Interactions", durationMs: 80, description: "Downward pitch sweep for disabling switches.", tags: ["switch", "off", "disable"] },
  { id: "keypress-mech", name: "Keypress Mechanical", category: "Interactions", durationMs: 35, description: "Crisp mechanical switch keycap click.", tags: ["keyboard", "type", "cli"] },
  { id: "pop-bubble", name: "Pop Bubble", category: "Interactions", durationMs: 70, description: "Playful upward pop for reactions and badges.", tags: ["pop", "like", "reaction"] },
  { id: "swipe-whoosh", name: "Swipe Whoosh", category: "Interactions", durationMs: 140, description: "Airy bandpass sweep for drawers and sheets.", tags: ["drawer", "swipe", "transition"] },

  // Feedback
  { id: "success-chime", name: "Success Chime", category: "Feedback", durationMs: 380, description: "Clean C-E-G triad for completed actions.", tags: ["success", "done", "toast"] },
  { id: "error-buzz", name: "Error Buzz", category: "Feedback", durationMs: 250, description: "Low double-buzz for form or API errors.", tags: ["error", "fail", "invalid"] },
  { id: "warning-ping", name: "Warning Ping", category: "Feedback", durationMs: 250, description: "Double alert ping for destructive confirmations.", tags: ["warning", "caution", "alert"] },
  { id: "info-blip", name: "Info Blip", category: "Feedback", durationMs: 95, description: "Neutral rising blip for info toasts.", tags: ["info", "tip", "notice"] },
  { id: "copy-confirm", name: "Copy Confirm", category: "Feedback", durationMs: 145, description: "Bright two-note confirm for clipboard copy.", tags: ["copy", "clipboard", "code"] },
  { id: "delete-thud", name: "Delete Thud", category: "Feedback", durationMs: 130, description: "Low damped thud for item removal or archive.", tags: ["delete", "trash", "remove"] },

  // Notifications
  { id: "notification-bell", name: "Notification Bell", category: "Notifications", durationMs: 360, description: "Warm harmonic bell for inbox notifications.", tags: ["bell", "inbox", "notify"] },
  { id: "message-sent", name: "Message Sent", category: "Notifications", durationMs: 95, description: "Swift upward whoosh for chat & AI prompts.", tags: ["chat", "send", "prompt"] },
  { id: "message-received", name: "Message Received", category: "Notifications", durationMs: 210, description: "Friendly two-tone chime for incoming replies.", tags: ["chat", "reply", "ai"] },
  { id: "mention-ping", name: "Mention Ping", category: "Notifications", durationMs: 260, description: "Distinct high chime for @mentions.", tags: ["mention", "tag", "team"] },
  { id: "call-ring", name: "Call Ring", category: "Notifications", durationMs: 500, description: "Three-note ascending call/voice ring.", tags: ["voice", "call", "ring"] },

  // Commerce & Web3
  { id: "payment-coin", name: "Payment Coin", category: "Commerce & Web3", durationMs: 330, description: "Bright checkout & payment confirmation chime.", tags: ["checkout", "stripe", "pay"] },
  { id: "level-up", name: "Level Up", category: "Commerce & Web3", durationMs: 460, description: "Four-note celebratory arpeggio for milestones.", tags: ["milestone", "pro", "upgrade"] },
  { id: "tx-confirmed", name: "Tx Confirmed", category: "Commerce & Web3", durationMs: 440, description: "Onchain transaction finalized harmonic chord.", tags: ["web3", "swap", "crypto"] },
  { id: "mint-chime", name: "Mint Chime", category: "Commerce & Web3", durationMs: 350, description: "Crystalline shimmer for minting or deployment.", tags: ["mint", "nft", "deploy"] },
  { id: "unlock-vault", name: "Unlock Vault", category: "Commerce & Web3", durationMs: 300, description: "Mechanical latch + chime for auth & wallet unlock.", tags: ["auth", "wallet", "unlock"] },
  { id: "ai-thinking", name: "AI Thinking Pulse", category: "Feedback", durationMs: 260, description: "Soft dual-sine pulse when an AI agent starts reasoning.", tags: ["ai", "agent", "thinking", "stream"] },
  { id: "ai-complete", name: "AI Complete Chord", category: "Feedback", durationMs: 410, description: "Warm major-7th resolution chime when AI output finishes.", tags: ["ai", "done", "response", "complete"] },
  { id: "card-flip", name: "Card Flip Snap", category: "Interactions", durationMs: 70, description: "Crisp paper-and-spring flip for cards and reveals.", tags: ["card", "flip", "casino", "reveal"] },
  { id: "coin-drop", name: "Coin Drop Clink", category: "Commerce & Web3", durationMs: 280, description: "Bright metallic clink for rewards and micro-transactions.", tags: ["coin", "reward", "payout", "crypto"] },
  { id: "copy-snap", name: "Copy Snap", category: "Feedback", durationMs: 75, description: "Ultra-crisp micro snap for instant clipboard copy.", tags: ["copy", "snippet", "code", "cli"] },
  { id: "delete-whoosh", name: "Delete Whoosh", category: "Feedback", durationMs: 140, description: "Downward airy sweep for dismissing or archiving items.", tags: ["delete", "archive", "dismiss", "clear"] },
  { id: "drag-lift", name: "Drag Lift", category: "Interactions", durationMs: 75, description: "Light upward tone when grabbing a sortable card.", tags: ["drag", "kanban", "grab", "dnd"] },
  { id: "drag-drop", name: "Drag Drop", category: "Interactions", durationMs: 85, description: "Grounded tactile thud when dropping an item in place.", tags: ["drop", "kanban", "place", "dnd"] },
  { id: "filter-click", name: "Filter Detent", category: "Interactions", durationMs: 30, description: "Subtle mechanical detent for filter pills and tabs.", tags: ["filter", "tab", "pill", "sort"] },
  { id: "modal-open", name: "Modal Open", category: "Interactions", durationMs: 135, description: "Smooth upward glass swell for opening dialogs and sheets.", tags: ["modal", "dialog", "open", "drawer"] },
  { id: "modal-close", name: "Modal Close", category: "Interactions", durationMs: 115, description: "Gentle downward settle for closing modals and popovers.", tags: ["modal", "dialog", "close", "dismiss"] },
  { id: "payment-success", name: "Payment Success", category: "Commerce & Web3", durationMs: 520, description: "Confident four-note ascending chord for completed checkout.", tags: ["payment", "checkout", "stripe", "order"] },
];

export const JUDE_SOUND_REGISTRY: JudeSoundMeta[] = [...RAW_SOUNDS].sort((a, b) =>
  a.name.localeCompare(b.name)
);
