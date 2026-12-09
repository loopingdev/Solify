import { PublicKey } from "@solana/web3.js";
import {
  ZERO_ADDRESS,
  ZipZapClient,
  type DynamicBridgeChain,
  type VerifiedBridgeToken,
} from "@zipzap-protocol/sdk";
import { encodeFunctionData, formatUnits, parseAbi, parseUnits } from "viem";
import {
  config,
  SOLANA_CHAIN_ID,
  SOLANA_USDC_DECIMALS,
  SOLANA_USDC_MINT,
} from "../config.js";
import type { CheckoutSession } from "../db/store.js";
import { CoinGeckoService, type CoinGeckoLongTailToken } from "./coingecko.js";

const ERC20_APPROVE_ABI = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
]);

export interface RouteStepVisual {
  stepNumber: number;
  kind: "source_swap" | "bridge_hop" | "solana_swap" | "direct_transfer";
  title: string;
  chainId: number;
  chainName: string;
  protocol: string;
  detail: string;
}

export interface SolifyQuoteResult {
  sessionId: string;
  routeType:
    | "solana_direct_usdc"
    | "solana_swap"
    | "crosschain_direct"
    | "preswap_and_bridge"
    | "multihop_bridge";
  routeLabel: string;
  payChain: {
    chainId: number;
    name: string;
    vm: "evm" | "solana";
  };
  payToken: {
    symbol: string;
    name: string;
    address: string;
    decimals: number;
    isNative?: boolean;
    logoURI?: string;
  };
  settlement: {
    chainId: number;
    chainName: string;
    tokenSymbol: "USDC";
    tokenMint: string;
    merchantWallet: string;
    targetUsdcFormatted: string;
    expectedUsdcFormatted: string;
  };
  estimatedPayAmountAtomic: string;
  estimatedPayAmountFormatted: string;
  estimatedDurationText: string;
  steps: RouteStepVisual[];
  coingecko: {
    poweredBy: "CoinGecko API";
    priceUsd: number | null;
    priceChange24hPct: number | null;
    liquidityUsd: number | null;
    volume24hUsd: number | null;
    coingeckoUrl?: string;
    lowLiquidityWarning?: boolean;
  };
  execution: {
    vm: "evm" | "solana";
    requiresSourceSwap: boolean;
    isMultiHop: boolean;
    preSwap?: {
      via: string;
      dexLabel: string;
      bridgeTokenSymbol: string;
      bridgeTokenAddress: string;
      approvalTx?: { to: string; data: string; value: string };
      transaction: { to: string; data: string; value: string };
    };
    approvalTx?: { to: string; data: string; value: string };
    evmTransaction?: { to: string; data: string; value: string; chainId: number };
    solanaSerializedTx?: string;
    hops?: Array<{
      hopNumber: number;
      fromChain: string;
      toChain: string;
      aggregator: string;
      estimatedOutput: string;
      durationText: string;
      approvalAddress?: string;
      transactionRequest?: any;
    }>;
  };
}

export function isValidSolanaWallet(addr: string): boolean {
  try {
    const pk = new PublicKey(addr.trim());
    return PublicKey.isOnCurve(pk.toBytes());
  } catch {
    return false;
  }
}

export class SolifyPaymentService {
  public readonly zipzap: ZipZapClient;
  public readonly coingecko: CoinGeckoService;

  constructor() {
    this.zipzap = new ZipZapClient({
      lifiApiKey: config.lifiApiKey,
      jupiterApiKey: config.jupiterApiKey,
    });
    this.coingecko = new CoinGeckoService();
  }

  public async getSupportedChains(): Promise<DynamicBridgeChain[]> {
    const chains = await this.zipzap.getSupportedBridgeChains();
    // Put Solana first (settlement chain), then top L2/L1 mainnets
    const priority = [101, 8453, 42161, 1, 10, 56, 137, 8217, 43114];
    return [...chains].sort((a, b) => {
      const ia = priority.indexOf(a.chainId);
      const ib = priority.indexOf(b.chainId);
      if (ia !== -1 || ib !== -1) {
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      }
      return b.bridges.length - a.bridges.length || a.chainId - b.chainId;
    });
  }

  public async getTokensForChain(chainId: number, search?: string): Promise<VerifiedBridgeToken[]> {
    return this.zipzap.getBridgeTokens(chainId, { search, limit: 40 });
  }

  private async resolvePayToken(
    chainId: number,
    payTokenInput: string
  ): Promise<{
    token: {
      symbol: string;
      name: string;
      address: string;
      decimals: number;
      isNative?: boolean;
      logoURI?: string;
    };
    cgMeta: CoinGeckoLongTailToken | null;
    priceUsd: number | null;
  }> {
    const clean = payTokenInput.trim();
    const verifiedList = await this.zipzap.getBridgeTokens(chainId, { limit: 120 });
    const matched = verifiedList.find(
      (t) =>
        t.address.toLowerCase() === clean.toLowerCase() ||
        t.symbol.toLowerCase() === clean.toLowerCase()
    );

    const isNativeAddr =
      clean.toLowerCase() === ZERO_ADDRESS ||
      clean.toUpperCase() === "NATIVE" ||
      (chainId === SOLANA_CHAIN_ID && clean === "So11111111111111111111111111111111111111112");

    // Always enrich non-native tokens with live CoinGecko Onchain market & liquidity data
    let cgMeta: CoinGeckoLongTailToken | null = null;
    const lookupAddr = matched ? matched.address : clean;
    if (!matched?.isNative && !isNativeAddr && lookupAddr.length >= 32) {
      cgMeta = await this.coingecko.lookupLongTailToken(chainId, lookupAddr);
    }

    if (matched) {
      let priceUsd: number | null = cgMeta?.priceUsd ?? (matched.priceUsd ? Number(matched.priceUsd) : null);
      if ((!priceUsd || priceUsd <= 0) && matched.isNative) {
        priceUsd = await this.coingecko.getNativeTokenPriceUsd(chainId);
      }
      if ((!priceUsd || priceUsd <= 0) && ["USDC", "USDT", "USDC.E", "DAI"].includes(matched.symbol.toUpperCase())) {
        priceUsd = 1.0;
      }
      return {
        token: {
          symbol: matched.symbol,
          name: matched.name,
          address: matched.address,
          decimals: matched.decimals,
          isNative: matched.isNative,
          logoURI: cgMeta?.logoURI || matched.logoURI,
        },
        cgMeta,
        priceUsd: priceUsd && Number.isFinite(priceUsd) && priceUsd > 0 ? priceUsd : null,
      };
    }

    if (cgMeta) {
      return {
        token: {
          symbol: cgMeta.symbol,
          name: cgMeta.name,
          address: cgMeta.address,
          decimals: cgMeta.decimals,
          isNative: false,
          logoURI: cgMeta.logoURI,
        },
        cgMeta,
        priceUsd: cgMeta.priceUsd > 0 ? cgMeta.priceUsd : null,
      };
    }

    throw new Error(
      `Token "${clean}" was not found on chain ${chainId}. Paste a valid contract address indexed on CoinGecko or choose a listed token.`
    );
  }

  /**
   * Computes an end-to-end payment quote from ANY chain & ANY long-tail token
   * into the merchant's Solana USDC settlement wallet.
   */
  public async quoteSessionPayment(params: {
    session: CheckoutSession;
    payChainId: number;
    payToken: string;
    buyerAddress?: string;
  }): Promise<SolifyQuoteResult> {
    const { session, payChainId, payToken } = params;
    const chains = await this.getSupportedChains();
    const chainInfo = chains.find((c) => c.chainId === payChainId) || {
      chainId: payChainId,
      name: payChainId === SOLANA_CHAIN_ID ? "Solana Mainnet" : `Chain ${payChainId}`,
      vm: payChainId === SOLANA_CHAIN_ID ? ("solana" as const) : ("evm" as const),
      nativeSymbol: payChainId === SOLANA_CHAIN_ID ? "SOL" : "ETH",
      nativeDecimals: payChainId === SOLANA_CHAIN_ID ? 9 : 18,
      bridges: [],
    };

    const { token, cgMeta, priceUsd } = await this.resolvePayToken(payChainId, payToken);
    const targetUsdcAtomic = BigInt(session.amountUsdcAtomic);
    const targetUsdcFormatted = session.amountUsd.toFixed(2);

    const coingeckoBlock = {
      poweredBy: "CoinGecko API" as const,
      priceUsd,
      priceChange24hPct: cgMeta?.priceChange24hPct ?? null,
      liquidityUsd: cgMeta?.liquidityUsd ?? null,
      volume24hUsd: cgMeta?.volume24hUsd ?? null,
      coingeckoUrl: cgMeta?.coingeckoUrl,
      lowLiquidityWarning:
        cgMeta?.liquidityUsd != null && cgMeta.liquidityUsd > 0 && cgMeta.liquidityUsd < 25_000,
    };

    const defaultEvmBuyer = "0x6Bc5569f6cfa6c6F947B72a39818f8CE5900158F";
    const defaultSolBuyer = "2QRMVxEMSCuLTgpbWtdrHDZAZ59eWFifErGDPuSsXydt";
    const buyerAddress =
      params.buyerAddress?.trim() || (chainInfo.vm === "solana" ? defaultSolBuyer : defaultEvmBuyer);

    // PATH 1: Direct Solana USDC settlement
    if (payChainId === SOLANA_CHAIN_ID && token.address === SOLANA_USDC_MINT) {
      return {
        sessionId: session.id,
        routeType: "solana_direct_usdc",
        routeLabel: "Direct Solana USDC Transfer",
        payChain: { chainId: SOLANA_CHAIN_ID, name: "Solana Mainnet", vm: "solana" },
        payToken: token,
        settlement: {
          chainId: SOLANA_CHAIN_ID,
          chainName: "Solana Mainnet",
          tokenSymbol: "USDC",
          tokenMint: SOLANA_USDC_MINT,
          merchantWallet: session.solanaSettlementWallet,
          targetUsdcFormatted,
          expectedUsdcFormatted: targetUsdcFormatted,
        },
        estimatedPayAmountAtomic: targetUsdcAtomic.toString(),
        estimatedPayAmountFormatted: targetUsdcFormatted,
        estimatedDurationText: "~1s",
        steps: [
          {
            stepNumber: 1,
            kind: "direct_transfer",
            title: "Direct SPL USDC Transfer",
            chainId: SOLANA_CHAIN_ID,
            chainName: "Solana Mainnet",
            protocol: "Solana SPL Token Program",
            detail: `Send ${targetUsdcFormatted} USDC straight to merchant wallet`,
          },
        ],
        coingecko: coingeckoBlock,
        execution: {
          vm: "solana",
          requiresSourceSwap: false,
          isMultiHop: false,
        },
      };
    }

    // PATH 2: Same-chain Solana long-tail SPL token -> Solana USDC via ZipZap Jupiter Router
    if (payChainId === SOLANA_CHAIN_ID) {
      let estimatedInAtomic: bigint;
      if (priceUsd && priceUsd > 0) {
        const humanNeed = (session.amountUsd / priceUsd) * 1.01; // 1% buffer for swap slippage
        estimatedInAtomic = parseUnits(humanNeed.toFixed(Math.min(token.decimals, 8)), token.decimals);
      } else {
        // Reverse quote USDC -> token on Solana
        const rev: any = await this.zipzap.getQuote({
          chainId: SOLANA_CHAIN_ID,
          tokenIn: SOLANA_USDC_MINT,
          tokenOut: token.address,
          amountIn: targetUsdcAtomic.toString(),
          amountMode: "atomic",
        });
        estimatedInAtomic = (BigInt(rev.quotedExpectedOutput) * 10150n) / 10000n;
      }

      const fwd: any = await this.zipzap.getQuote({
        chainId: SOLANA_CHAIN_ID,
        tokenIn: token.address,
        tokenOut: SOLANA_USDC_MINT,
        amountIn: estimatedInAtomic.toString(),
        amountMode: "atomic",
      });

      // Refine once so merchant receives >= targetUsdcAtomic
      let finalInAtomic = estimatedInAtomic;
      let finalQuote = fwd;
      const out0 = BigInt(fwd.quotedExpectedOutput || "0");
      if (out0 > 0n && (out0 < targetUsdcAtomic || out0 > (targetUsdcAtomic * 10150n) / 10000n)) {
        const refined = (estimatedInAtomic * targetUsdcAtomic * 10050n) / (out0 * 10000n);
        if (refined > 0n) {
          try {
            finalQuote = await this.zipzap.getQuote({
              chainId: SOLANA_CHAIN_ID,
              tokenIn: token.address,
              tokenOut: SOLANA_USDC_MINT,
              amountIn: refined.toString(),
              amountMode: "atomic",
            });
            finalInAtomic = refined;
          } catch {
            // keep first quote
          }
        }
      }

      let solanaSerializedTx: string | undefined;
      if (params.buyerAddress && isValidSolanaWallet(params.buyerAddress)) {
        try {
          const built: any = await this.zipzap.buildSwapTx({
            chainId: SOLANA_CHAIN_ID,
            userAddress: params.buyerAddress,
            tokenIn: token.address,
            tokenOut: SOLANA_USDC_MINT,
            amountIn: finalInAtomic.toString(),
            rawJupiterQuote: finalQuote.rawJupiterQuote,
          });
          solanaSerializedTx = built.serializedTransaction;
        } catch {
          // optional if wallet not connected yet
        }
      }

      const dexPath = Array.isArray(finalQuote.dexLabels) && finalQuote.dexLabels.length
        ? finalQuote.dexLabels.join(" + ")
        : "Jupiter SVM Router";

      return {
        sessionId: session.id,
        routeType: "solana_swap",
        routeLabel: `Solana Atomic Swap (${dexPath}) -> USDC`,
        payChain: { chainId: SOLANA_CHAIN_ID, name: "Solana Mainnet", vm: "solana" },
        payToken: token,
        settlement: {
          chainId: SOLANA_CHAIN_ID,
          chainName: "Solana Mainnet",
          tokenSymbol: "USDC",
          tokenMint: SOLANA_USDC_MINT,
          merchantWallet: session.solanaSettlementWallet,
          targetUsdcFormatted,
          expectedUsdcFormatted: Number(finalQuote.formattedExpectedOutput).toFixed(2),
        },
        estimatedPayAmountAtomic: finalInAtomic.toString(),
        estimatedPayAmountFormatted: formatUnits(finalInAtomic, token.decimals),
        estimatedDurationText: "~1s",
        steps: [
          {
            stepNumber: 1,
            kind: "solana_swap",
            title: `Swap ${token.symbol} -> USDC on Solana`,
            chainId: SOLANA_CHAIN_ID,
            chainName: "Solana Mainnet",
            protocol: dexPath,
            detail: `Atomic SVM swap settling ${Number(finalQuote.formattedExpectedOutput).toFixed(2)} USDC to merchant`,
          },
        ],
        coingecko: coingeckoBlock,
        execution: {
          vm: "solana",
          requiresSourceSwap: false,
          isMultiHop: false,
          solanaSerializedTx,
        },
      };
    }

    // PATH 3 / 4 / 5: Cross-Chain EVM -> Solana USDC via @zipzap-protocol/sdk@1.6.1
    // Automatically handles:
    //  - Direct cross-chain bridge (LI.FI / Relay / deBridge DLN)
    //  - Same-chain pre-swap (ZipZap DEX or LI.FI/Relay same-chain swap) -> Bridge to Solana USDC
    //  - Multi-hop cross-chain bridge (Source -> Arbitrum/Base USDC -> Solana USDC)
    let crossInAtomic: bigint;
    if (priceUsd && priceUsd > 0) {
      // CoinGecko live USD price enables instant input estimation for ANY long-tail token!
      const humanEstimate = (session.amountUsd / priceUsd) * 1.02; // 2% bridge + swap buffer
      crossInAtomic = parseUnits(humanEstimate.toFixed(Math.min(token.decimals, 8)), token.decimals);
    } else if (["USDC", "USDT", "USDC.E", "DAI"].includes(token.symbol.toUpperCase())) {
      const scaled =
        token.decimals >= SOLANA_USDC_DECIMALS
          ? targetUsdcAtomic * 10n ** BigInt(token.decimals - SOLANA_USDC_DECIMALS)
          : targetUsdcAtomic / 10n ** BigInt(SOLANA_USDC_DECIMALS - token.decimals);
      crossInAtomic = (scaled * 10150n) / 10000n;
    } else {
      // Reverse quote Solana USDC -> payToken on source chain
      const rev = await this.zipzap.getCrossChainQuote({
        sourceChainId: SOLANA_CHAIN_ID,
        destinationChainId: payChainId,
        tokenIn: SOLANA_USDC_MINT,
        tokenOut: token.address,
        tokenInDecimals: SOLANA_USDC_DECIMALS,
        tokenOutDecimals: token.decimals,
        amountIn: targetUsdcAtomic.toString(),
        amountMode: "atomic",
        fromAddress: session.solanaSettlementWallet,
        toAddress: buyerAddress,
      });
      crossInAtomic = (BigInt(rev.estimatedOutput) * 10200n) / 10000n;
    }

    const fetchForward = async (amtAtomic: bigint) =>
      this.zipzap.getCrossChainQuote({
        sourceChainId: payChainId,
        destinationChainId: SOLANA_CHAIN_ID,
        tokenIn: token.address,
        tokenOut: SOLANA_USDC_MINT,
        tokenInDecimals: token.decimals,
        tokenOutDecimals: SOLANA_USDC_DECIMALS,
        amountIn: amtAtomic.toString(),
        amountMode: "atomic",
        fromAddress: buyerAddress,
        toAddress: session.solanaSettlementWallet,
        priority: "best_return",
        allowSourceSwap: true,
        allowMultiHop: true,
      });

    let fwd = await fetchForward(crossInAtomic);
    const initialOut = BigInt(fwd.estimatedOutput || "0");
    if (initialOut > 0n && (initialOut < targetUsdcAtomic || initialOut > (targetUsdcAtomic * 10250n) / 10000n)) {
      const refined = (crossInAtomic * targetUsdcAtomic * 10060n) / (initialOut * 10000n);
      if (refined > 0n) {
        try {
          fwd = await fetchForward(refined);
          crossInAtomic = refined;
        } catch {
          // keep initial quote
        }
      }
    }

    // Build visual step-by-step route breakdown
    const steps: RouteStepVisual[] = [];
    let stepNum = 1;
    let preSwapExec: SolifyQuoteResult["execution"]["preSwap"] = undefined;
    let bridgePayTokenAddr = token.address;
    let bridgePayAmountAtomic = crossInAtomic;

    if (fwd.requiresSourceSwap && fwd.sourceSwap) {
      const ss = fwd.sourceSwap;
      bridgePayTokenAddr = ss.bridgeToken.address;
      bridgePayAmountAtomic = BigInt(ss.expectedBridgeInputAtomic || "0") || crossInAtomic;

      steps.push({
        stepNumber: stepNum++,
        kind: "source_swap",
        title: `Same-Chain Pre-Swap (${token.symbol} -> ${ss.bridgeToken.symbol})`,
        chainId: payChainId,
        chainName: chainInfo.name,
        protocol: ss.dex || "ZipZap DEX",
        detail: `Auto-swaps ${formatUnits(crossInAtomic, token.decimals).slice(0, 10)} ${token.symbol} into ${ss.formattedBridgeInput} ${ss.bridgeToken.symbol} on ${chainInfo.name}`,
      });

      if (ss.via === "zipzap_dex" && ss.quote) {
        try {
          const builtPre: any = await this.zipzap.buildSwapTx({
            chainId: payChainId,
            userAddress: buyerAddress,
            tokenIn: token.address,
            tokenOut: ss.bridgeToken.address,
            amountIn: crossInAtomic.toString(),
            quotedExpectedOutput: ss.quote.quotedExpectedOutput,
            minOutputAmount: ss.quote.minOutputAmount,
            routes: ss.quote.routes,
          });
          if (builtPre?.transaction?.to) {
            preSwapExec = {
              via: ss.via,
              dexLabel: ss.dex || "ZipZap DEX",
              bridgeTokenSymbol: ss.bridgeToken.symbol,
              bridgeTokenAddress: ss.bridgeToken.address,
              approvalTx: builtPre.approvalTransaction
                ? {
                    to: builtPre.approvalTransaction.to,
                    data: builtPre.approvalTransaction.data,
                    value: String(builtPre.approvalTransaction.value || "0"),
                  }
                : undefined,
              transaction: {
                to: builtPre.transaction.to,
                data: builtPre.transaction.data,
                value: String(builtPre.transaction.value || "0"),
              },
            };
          }
        } catch {
          // keep quote preview
        }
      } else if (ss.transactionRequest?.to) {
        preSwapExec = {
          via: ss.via,
          dexLabel: ss.dex || "Same-Chain Bridge Swap",
          bridgeTokenSymbol: ss.bridgeToken.symbol,
          bridgeTokenAddress: ss.bridgeToken.address,
          approvalTx:
            ss.approvalAddress && token.address.toLowerCase() !== ZERO_ADDRESS
              ? {
                  to: token.address,
                  data: encodeFunctionData({
                    abi: ERC20_APPROVE_ABI,
                    functionName: "approve",
                    args: [ss.approvalAddress as `0x${string}`, crossInAtomic],
                  }),
                  value: "0",
                }
              : undefined,
          transaction: {
            to: ss.transactionRequest.to,
            data: ss.transactionRequest.data,
            value: String(ss.transactionRequest.value || "0"),
          },
        };
      }
    }

    let hopsVisual: SolifyQuoteResult["execution"]["hops"] = undefined;
    if (fwd.isMultiHop && Array.isArray(fwd.hops) && fwd.hops.length >= 2) {
      hopsVisual = fwd.hops.map((h: any, idx: number) => ({
        hopNumber: idx + 1,
        fromChain: h.sourceChain?.name || "Source",
        toChain: h.destinationChain?.name || "Destination",
        aggregator: h.aggregator,
        estimatedOutput: h.formattedEstimatedOutput,
        durationText: h.estimatedDurationText,
        approvalAddress: h.approvalAddress,
        transactionRequest: h.transactionRequest,
      }));
      for (const h of fwd.hops) {
        steps.push({
          stepNumber: stepNum++,
          kind: "bridge_hop",
          title: `Cross-Chain Bridge (${h.sourceChain?.name} -> ${h.destinationChain?.name})`,
          chainId: h.sourceChain?.chainId || payChainId,
          chainName: h.sourceChain?.name || chainInfo.name,
          protocol: `${h.aggregator} (${h.bridgeProvider})`,
          detail: `Delivers ~${Number(h.formattedEstimatedOutput).toFixed(2)} ${h.tokenOut?.symbol || "USDC"} in ${h.estimatedDurationText}`,
        });
      }
    } else {
      steps.push({
        stepNumber: stepNum++,
        kind: "bridge_hop",
        title: `Bridge to Solana USDC`,
        chainId: payChainId,
        chainName: chainInfo.name,
        protocol: `${fwd.aggregator} (${fwd.bridgeProvider})`,
        detail: `Settles ~${Number(fwd.formattedEstimatedOutput).toFixed(2)} USDC directly to merchant's Solana wallet (${fwd.estimatedDurationText})`,
      });
    }

    const txReq =
      fwd.transactionRequest ||
      (Array.isArray(fwd.candidates) ? fwd.candidates.find((c: any) => c.transactionRequest)?.transactionRequest : null);

    const approvalAddress =
      fwd.approvalAddress ||
      (Array.isArray(fwd.candidates) ? fwd.candidates.find((c: any) => c.transactionRequest)?.approvalAddress : null);

    const approvalTx =
      approvalAddress && bridgePayTokenAddr.toLowerCase() !== ZERO_ADDRESS
        ? {
            to: bridgePayTokenAddr,
            data: encodeFunctionData({
              abi: ERC20_APPROVE_ABI,
              functionName: "approve",
              args: [approvalAddress as `0x${string}`, bridgePayAmountAtomic],
            }),
            value: "0",
          }
        : undefined;

    const routeType: SolifyQuoteResult["routeType"] = fwd.isMultiHop
      ? "multihop_bridge"
      : fwd.requiresSourceSwap
        ? "preswap_and_bridge"
        : "crosschain_direct";

    return {
      sessionId: session.id,
      routeType,
      routeLabel: fwd.bridgeProvider || fwd.aggregator || "ZipZap Cross-Chain Bridge",
      payChain: {
        chainId: chainInfo.chainId,
        name: chainInfo.name,
        vm: chainInfo.vm,
      },
      payToken: token,
      settlement: {
        chainId: SOLANA_CHAIN_ID,
        chainName: "Solana Mainnet",
        tokenSymbol: "USDC",
        tokenMint: SOLANA_USDC_MINT,
        merchantWallet: session.solanaSettlementWallet,
        targetUsdcFormatted,
        expectedUsdcFormatted: Number(fwd.formattedEstimatedOutput).toFixed(2),
      },
      estimatedPayAmountAtomic: crossInAtomic.toString(),
      estimatedPayAmountFormatted: formatUnits(crossInAtomic, token.decimals),
      estimatedDurationText: fwd.estimatedDurationText || "~15s",
      steps,
      coingecko: coingeckoBlock,
      execution: {
        vm: "evm",
        requiresSourceSwap: Boolean(fwd.requiresSourceSwap),
        isMultiHop: Boolean(fwd.isMultiHop),
        preSwap: preSwapExec,
        approvalTx,
        evmTransaction: txReq?.to
          ? {
              to: txReq.to,
              data: txReq.data,
              value: String(txReq.value || "0"),
              chainId: payChainId,
            }
          : undefined,
        hops: hopsVisual,
      },
    };
  }
}
