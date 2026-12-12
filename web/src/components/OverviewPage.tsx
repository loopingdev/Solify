import React from "react";
import { ArrowRight, ExternalLink, Layers, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { MagneticGlowButton, ShimmerSweepButton } from "@/components/ui/button-effects";
import { SpotlightCard } from "@/components/ui/card-variants";
import { StatusPulseIndicator } from "@/components/ui/free-web-primitives";
import { Badge, StatCard } from "@/components/ui/primitives";
import { TypingCommandSnippet } from "@/components/ui/typing-effects";
import { playJudeSound } from "@/components/ui/jude-sounds";

interface OverviewPageProps {
  onGoMerchant: () => void;
  onGoDocs: () => void;
  soundEnabled: boolean;
}

export function OverviewPage({ onGoMerchant, onGoDocs, soundEnabled }: OverviewPageProps) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://solify-eight.vercel.app";

  const clickSound = () => {
    if (soundEnabled) playJudeSound("click-crisp");
  };

  return (
    <div className="space-y-10 pb-8">
      {/* Hero Grid */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--jude-fg-secondary)] shadow-xs">
            <StatusPulseIndicator initialStatus="operational" />
            <span className="text-[var(--jude-border-strong)]">•</span>
            <span>50+ Mainnets · Settled 100% in Solana USDC</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-[var(--jude-fg)] sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            Accept any token.
            <br />
            <span className="text-[var(--jude-primary)]">Settle in Solana USDC.</span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--jude-fg-secondary)]">
            Solify is a non-custodial payment gateway for online stores. Connect your Solana wallet, share a 1-Link
            checkout URL or drop in a 1-line embed, and let customers pay with any token across 50+ verified mainnets
            while you receive 100% USDC on Solana.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <MagneticGlowButton
              label="Create Merchant Store"
              bgColor="auto"
              color="auto"
              onClick={() => {
                clickSound();
                onGoMerchant();
              }}
            />
            <ShimmerSweepButton
              label="Launch Real Store Demo ↗"
              bgColor="auto"
              color="auto"
              onClick={() => {
                clickSound();
                window.open("/demo", "_blank", "noopener,noreferrer");
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                clickSound();
                onGoDocs();
              }}
            >
              Read Docs <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="pt-2">
            <TypingCommandSnippet
              variant="inline"
              commands={[
                `<script src="${origin}/embed.js"></script>`,
                `curl -X POST ${origin}/api/v1/checkout/sessions`,
                `data-solify-product="prod_solify_demo_hwkey"`,
              ]}
            />
          </div>
        </div>

        {/* Settlement Pipeline Card with JudeUI BorderBeam */}
        <div className="lg:col-span-5">
          <BorderBeam radius="2xl" duration={9} color="var(--jude-primary)" borderWidth={1.5}>
            <div className="rounded-2xl border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-5 shadow-md sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jude-fg-muted)]">
                  Automated Settlement Pipeline
                </span>
                <Badge variant="success" dot>
                  Non-Custodial
                </Badge>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--jude-fg)]">1. Buyer Pays Any Token</span>
                    <Badge variant="default" size="sm">
                      50+ Mainnets
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--jude-fg-secondary)]">
                    ETH, USDC, KAIA, SOL, or any on-chain ERC-20 / SPL token priced &amp; verified live via CoinGecko API.
                  </p>
                </div>

                <div className="flex justify-center text-xs text-[var(--jude-fg-muted)]">↓</div>

                <div className="rounded-xl border border-[var(--jude-border)] bg-[var(--jude-bg-muted)]/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--jude-fg)]">2. Universal Route Execution</span>
                    <Badge variant="primary" size="sm">
                      ZipZap SDK
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--jude-fg-secondary)]">
                    Same-chain DEX swap into bridge collateral + 4-bridge aggregation (Across, Relay, deBridge, LI.FI)
                    with 2-hop hub fallback.
                  </p>
                </div>

                <div className="flex justify-center text-xs text-[var(--jude-fg-muted)]">↓</div>

                <div className="rounded-xl border border-[var(--jude-primary)]/40 bg-[var(--jude-primary-soft)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--jude-fg)]">3. Merchant Receives Payout</span>
                    <Badge variant="success" size="sm">
                      Solana USDC
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--jude-fg-secondary)]">
                    Exact USDC payout arrives directly in the merchant's Solana wallet — zero volatility, zero manual
                    bridging.
                  </p>
                </div>
              </div>
            </div>
          </BorderBeam>
        </div>
      </section>

      {/* Metrics Band using JudeUI StatCard */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Verified Mainnets" value="50+" change="EVM + Solana" trend="up" icon={<Layers className="h-4 w-4" />} />
        <StatCard label="Merchant Settlement" value="100% USDC" change="Direct SPL" trend="up" icon={<Zap className="h-4 w-4" />} />
        <StatCard label="Checkout TTL" value="15 min" change="Soft-reserved stock" trend="neutral" icon={<Sparkles className="h-4 w-4" />} />
        <StatCard label="Custody Risk" value="Zero" change="Wallet-to-wallet" trend="up" icon={<ShieldCheck className="h-4 w-4" />} />
      </section>

      {/* Feature Cards using JudeUI SpotlightCard */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SpotlightCard
          badge="COINGECKO ONCHAIN"
          title="Live Long-Tail Token Intelligence"
          description="Real-time USD prices, 24h changes, DEX pool liquidity, and trending token discovery across 50+ chains via CoinGecko API & GeckoTerminal."
          color="#00e599"
        />
        <SpotlightCard
          badge="ZIPZAP PROTOCOL"
          title="Multi-Bridge & Pre-Swap Routing"
          description="Automatically combines Jupiter SVM swaps, same-chain DEX pre-swaps, and Across / Relay / deBridge / LI.FI bridges into one seamless flow."
          color="#38bdf8"
        />
        <SpotlightCard
          badge="STRIPE-SIMPLE DX"
          title="1-Line Embed, Stock API & Webhooks"
          description="Drop in embed.js, track optional limited stock with 15m soft-reservations, and receive HMAC-SHA256 signed settlement webhooks."
          color="#a855f7"
        />
      </section>

      {/* Bottom CTA Strip */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] p-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--jude-fg)]">
            <Lock className="h-4 w-4 text-[var(--jude-primary)]" />
            Ready to integrate Solana USDC checkout into your store?
          </div>
          <p className="text-xs text-[var(--jude-fg-secondary)]">
            Sign in with your Solana wallet (0 gas) to issue API keys, 1-Link URLs, and optional stock-tracked products.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              clickSound();
              window.open("/demo", "_blank", "noopener,noreferrer");
            }}
          >
            Open Real Store Demo <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            onClick={() => {
              clickSound();
              onGoMerchant();
            }}
          >
            Open Merchant Console
          </Button>
        </div>
      </section>
    </div>
  );
}
