"use client";

import * as React from "react";

export interface JudeIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  strokeWidth?: number;
  duotone?: boolean;
  color?: string;
}

export type JudeIconCategory =
  | "AI & Motion"
  | "Blockchains"
  | "Brands"
  | "Interface"
  | "Web & UI"
  | "Dev & Registry"
  | "Crypto & Web3"
  | "Product";

export interface JudeIconMeta {
  slug: string;
  name: string;
  componentName: string;
  category: JudeIconCategory;
  tags: string[];
  component: React.FC<JudeIconProps>;
  isBrand?: boolean;
  brandColor?: string;
}

function createIcon(
  displayName: string,
  render: (duotone: boolean) => React.ReactNode
): React.FC<JudeIconProps> {
  const Icon: React.FC<JudeIconProps> = ({
    size = 24,
    strokeWidth = 1.75,
    duotone = true,
    color = "currentColor",
    className,
    style,
    ...props
  }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={props["aria-label"] ? undefined : true}
      className={className}
      style={{ color, ...style }}
      {...props}
    >
      {render(duotone)}
    </svg>
  );
  Icon.displayName = displayName;
  return Icon;
}

function createBrandIcon(
  displayName: string,
  render: (uid: string) => React.ReactNode
): React.FC<JudeIconProps> {
  const BrandIcon: React.FC<JudeIconProps> = ({
    size = 24,
    color = "currentColor",
    className,
    style,
    // Strip stroke/duotone props so they don't leak onto brand SVG attributes
    strokeWidth: _strokeWidth,
    duotone: _duotone,
    ...props
  }) => {
    const rawId = React.useId();
    const uid = rawId.replace(/:/g, "");
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden={props["aria-label"] ? undefined : true}
        className={className}
        style={{ color, ...style }}
        {...props}
      >
        {render(uid)}
      </svg>
    );
  };
  BrandIcon.displayName = displayName;
  return BrandIcon;
}

// ============================================================================
// AI & Motion (7)
// ============================================================================
export const JudeOrbitIcon = createIcon("JudeOrbitIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
    <ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(-28 12 12)" />
    <circle cx="18.8" cy="7.8" r="1.4" fill="currentColor" stroke="none" />
  </>
));

export const JudeNeuralIcon = createIcon("JudeNeuralIcon", (d) => (
  <>
    <circle cx="5.5" cy="7" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <circle cx="5.5" cy="17" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <circle cx="18.5" cy="12" r="2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
    <path d="M7.6 7.8 16 11.1M7.6 16.2 16 12.9M5.5 9.2v5.6" />
  </>
));

export const JudeBeamIcon = createIcon("JudeBeamIcon", (d) => (
  <>
    <rect x="3" y="4.5" width="18" height="15" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="M7 4.5h6" strokeWidth="2.6" />
    <path d="M7.5 12h9M7.5 15.5h5" />
  </>
));

export const JudeBotVisorIcon = createIcon("JudeBotVisorIcon", (d) => (
  <>
    <rect x="3.5" y="5.5" width="17" height="13" rx="4.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <rect x="6.8" y="9.5" width="10.4" height="5" rx="2.5" />
    <circle cx="10" cy="12" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="14" cy="12" r="0.9" fill="currentColor" stroke="none" />
    <path d="M12 2.5v3" />
  </>
));

export const JudeWavePulseIcon = createIcon("JudeWavePulseIcon", (d) => (
  <>
    <rect x="2.5" y="4" width="19" height="16" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.1 : 0} />
    <path d="M6.5 13.5v-3M9.5 15.5v-7M12.5 17v-10M15.5 14.5v-5M18 13v-2" />
  </>
));

export const JudePromptIcon = createIcon("JudePromptIcon", (d) => (
  <>
    <rect x="2.5" y="5" width="19" height="14" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="m7 10 2.5 2L7 14" />
    <circle cx="16.5" cy="12" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.24 : 0} />
    <path d="M16.5 11v2M15.5 12h2" />
  </>
));

export const JudeMagicWandIcon = createIcon("JudeMagicWandIcon", (d) => (
  <>
    <path d="M4 20 14.5 9.5" />
    <path d="m14.5 9.5 2.5-2.5 2 2-2.5 2.5Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.25 : 0} />
    <path d="M11 4v2.5M9.75 5.25h2.5M19 14v2.5M17.75 15.25h2.5" />
  </>
));

// ============================================================================
// Interface & Layout (8)
// ============================================================================
export const JudeBentoIcon = createIcon("JudeBentoIcon", (d) => (
  <>
    <rect x="3" y="3" width="8" height="10" rx="2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <rect x="13" y="3" width="8" height="6" rx="2.5" />
    <rect x="13" y="11" width="8" height="10" rx="2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <rect x="3" y="15" width="8" height="6" rx="2.5" />
  </>
));

export const JudeInsetTrayIcon = createIcon("JudeInsetTrayIcon", (d) => (
  <>
    <rect x="2.5" y="3.5" width="19" height="17" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.1 : 0} />
    <rect x="5.5" y="6.5" width="13" height="9" rx="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <path d="M8.5 18h7" />
  </>
));

export const JudeDockIcon = createIcon("JudeDockIcon", (d) => (
  <>
    <rect x="2.5" y="13.5" width="19" height="6.5" rx="3.25" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <circle cx="7.5" cy="16.75" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="16.75" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="16.5" cy="16.75" r="1.2" fill="currentColor" stroke="none" />
    <path d="M9 9.5 12 6.5l3 3" />
  </>
));

export const JudeStackDeckIcon = createIcon("JudeStackDeckIcon", (d) => (
  <>
    <rect x="4" y="9" width="16" height="11" rx="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <path d="M6.5 6.2h11M8.5 3.6h7" />
  </>
));

export const JudeCommandKeyIcon = createIcon("JudeCommandKeyIcon", (d) => (
  <>
    <rect x="3" y="3" width="18" height="18" rx="4.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="M9.5 9.5h5v5h-5ZM9.5 9.5a1.8 1.8 0 1 1-1.8-1.8h1.8ZM14.5 9.5a1.8 1.8 0 1 0 1.8-1.8h-1.8ZM9.5 14.5a1.8 1.8 0 1 0-1.8 1.8h1.8ZM14.5 14.5a1.8 1.8 0 1 1 1.8 1.8h-1.8Z" />
  </>
));

export const JudeThemePrismIcon = createIcon("JudeThemePrismIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.28 : 0} />
  </>
));

export const JudeSliderPillIcon = createIcon("JudeSliderPillIcon", (d) => (
  <>
    <rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <circle cx="15.5" cy="12" r="3.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.35 : 0} />
  </>
));

export const JudeFocusRingIcon = createIcon("JudeFocusRingIcon", (d) => (
  <>
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
    <circle cx="12" cy="12" r="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
  </>
));

// ============================================================================
// Dev & Registry (8)
// ============================================================================
export const JudeTerminalBoxIcon = createIcon("JudeTerminalBoxIcon", (d) => (
  <>
    <rect x="2.5" y="4" width="19" height="16" rx="3.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="m7 9.5 3 2.5-3 2.5M12.5 14.5H17" />
  </>
));

export const JudePackageCubeIcon = createIcon("JudePackageCubeIcon", (d) => (
  <>
    <path d="M12 2.8 20 7.2v9.6l-8 4.4-8-4.4V7.2Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M12 12 20 7.2M12 12 4 7.2M12 12v9.2" />
  </>
));

export const JudeBranchFlowIcon = createIcon("JudeBranchFlowIcon", (d) => (
  <>
    <circle cx="7" cy="6" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.2 : 0} />
    <circle cx="7" cy="18" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.2 : 0} />
    <circle cx="17" cy="10" r="2.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.2 : 0} />
    <path d="M7 8.2v7.6M17 12.2c0 3-3 3.8-10 3.8" />
  </>
));

export const JudeCodeBracketsIcon = createIcon("JudeCodeBracketsIcon", (d) => (
  <>
    <rect x="2.5" y="4" width="19" height="16" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.1 : 0} />
    <path d="m9 9-3 3 3 3M15 9l3 3-3 3M13 8.5l-2 7" />
  </>
));

export const JudeApiNodeIcon = createIcon("JudeApiNodeIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="3.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
    <path d="M12 3.5v5.3M12 15.2v5.3M3.5 12h5.3M15.2 12h5.3" />
    <circle cx="12" cy="3.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="20.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="3.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="20.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </>
));

export const JudeShieldKeyIcon = createIcon("JudeShieldKeyIcon", (d) => (
  <>
    <path
      d="M12 2.8 19.5 5.8v5.7c0 4.6-3.1 8.4-7.5 9.7-4.4-1.3-7.5-5.1-7.5-9.7V5.8Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.15 : 0}
    />
    <path d="m9.2 12 2 2 3.8-4" />
  </>
));

export const JudeWebhookBoltIcon = createIcon("JudeWebhookBoltIcon", (d) => (
  <>
    <path
      d="M13 2.5 5.5 13h6l-1 8.5L18.5 11h-6Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.18 : 0}
    />
  </>
));

export const JudeDatabaseStackIcon = createIcon("JudeDatabaseStackIcon", (d) => (
  <>
    <ellipse cx="12" cy="6" rx="7.5" ry="2.8" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.2 : 0} />
    <path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6" />
    <path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
  </>
));

// ============================================================================
// Product & Commerce (8)
// ============================================================================
export const JudeCrownProIcon = createIcon("JudeCrownProIcon", (d) => (
  <>
    <path
      d="M3.5 17.5 5 7.5l4.5 4 2.5-5 2.5 5 4.5-4 1.5 10Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.18 : 0}
    />
    <path d="M4 20h16" />
  </>
));

export const JudeRocketLaunchIcon = createIcon("JudeRocketLaunchIcon", (d) => (
  <>
    <path
      d="M14.5 9.5c2.8-2.8 4.8-5.3 5-6.5-1.2.2-3.7 2.2-6.5 5L8.5 12.5 11.5 15.5Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.18 : 0}
    />
    <path d="M8.5 12.5 5 13l3 3 .5-3.5M11.5 15.5l-.5 3.5-3-3M5 19l2-2" />
  </>
));

export const JudeChartPeakIcon = createIcon("JudeChartPeakIcon", (d) => (
  <>
    <path d="M3.5 19.5h17" />
    <path
      d="M4.5 16.5 9 11l3.5 2.8 6.5-7.3v10Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.16 : 0}
    />
  </>
));

export const JudeCreditCardIcon = createIcon("JudeCreditCardIcon", (d) => (
  <>
    <rect x="2.5" y="5" width="19" height="14" rx="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="M2.5 9.5h19M6.5 14.5h4" />
  </>
));

export const JudeLightningFastIcon = createIcon("JudeLightningFastIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="9" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="m12.8 7-3.6 5.2h3.2L11.2 17l3.6-5.2h-3.2Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.3 : 0} />
  </>
));

export const JudeGlobeEdgeIcon = createIcon("JudeGlobeEdgeIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="9" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <ellipse cx="12" cy="12" rx="4" ry="9" />
    <path d="M3.5 9h17M3.5 15h17" />
  </>
));

export const JudeBadgeVerifiedIcon = createIcon("JudeBadgeVerifiedIcon", (d) => (
  <>
    <path
      d="M12 2.5 14.7 4.4l3.2.2 1.2 3 2.4 2.1-.6 3.2.6 3.2-2.4 2.1-1.2 3-3.2.2L12 21.5l-2.7-1.9-3.2-.2-1.2-3-2.4-2.1.6-3.2-.6-3.2 2.4-2.1 1.2-3 3.2-.2Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.16 : 0}
    />
    <path d="m9 12.2 2 2 4-4.2" />
  </>
));

export const JudeCompassNorthIcon = createIcon("JudeCompassNorthIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
  </>
));

// ============================================================================
// Web & UI Essentials (12)
// ============================================================================
export const JudeSearchIcon = createIcon("JudeSearchIcon", (d) => (
  <>
    <circle cx="10.5" cy="10.5" r="6.8" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="m15.6 15.6 4.9 4.9" />
  </>
));

export const JudeBellIcon = createIcon("JudeBellIcon", (d) => (
  <>
    <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4.5 1.8 6 2 6.5h-15c.2-.5 2-2 2-6.5Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
  </>
));

export const JudeUserIcon = createIcon("JudeUserIcon", (d) => (
  <>
    <circle cx="12" cy="8" r="3.8" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.2 : 0} />
    <path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" />
  </>
));

export const JudeSettingsGearIcon = createIcon("JudeSettingsGearIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="3.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.24 : 0} />
    <path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1" />
    <circle cx="12" cy="12" r="6.8" strokeDasharray="3 2.5" />
  </>
));

export const JudeMailIcon = createIcon("JudeMailIcon", (d) => (
  <>
    <rect x="2.8" y="5" width="18.4" height="14" rx="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="m4 7 8 5.8L20 7" />
  </>
));

export const JudeLockKeyIcon = createIcon("JudeLockKeyIcon", (d) => (
  <>
    <rect x="4.5" y="10.5" width="15" height="10" rx="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
    <circle cx="12" cy="15.2" r="1.2" fill="currentColor" stroke="none" />
  </>
));

export const JudeEyeViewIcon = createIcon("JudeEyeViewIcon", (d) => (
  <>
    <path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <circle cx="12" cy="12" r="2.8" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.3 : 0} />
  </>
));

export const JudeUploadCloudIcon = createIcon("JudeUploadCloudIcon", (d) => (
  <>
    <path d="M7.5 18.5H6a3.5 3.5 0 0 1-.4-7A5.5 5.5 0 0 1 16.4 9.5a4 4 0 0 1 1.6 7.7" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M12 20.5v-8.5M8.8 15l3.2-3.2 3.2 3.2" />
  </>
));

export const JudeDownloadCloudIcon = createIcon("JudeDownloadCloudIcon", (d) => (
  <>
    <path d="M7.5 18.5H6a3.5 3.5 0 0 1-.4-7A5.5 5.5 0 0 1 16.4 9.5a4 4 0 0 1 1.6 7.7" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M12 12v8.5M8.8 17.3l3.2 3.2 3.2-3.2" />
  </>
));

export const JudeTrashBinIcon = createIcon("JudeTrashBinIcon", (d) => (
  <>
    <path d="M4.5 6.5h15M9.5 6.5V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" />
    <path d="M6.5 6.5 7.4 19a2 2 0 0 0 2 1.8h5.2a2 2 0 0 0 2-1.8l.9-12.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M10.2 11v5.5M13.8 11v5.5" />
  </>
));

export const JudeCopyLayersIcon = createIcon("JudeCopyLayersIcon", (d) => (
  <>
    <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />
  </>
));

export const JudeExternalLinkIcon = createIcon("JudeExternalLinkIcon", (d) => (
  <>
    <rect x="3.5" y="6.5" width="14" height="14" rx="3" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.12 : 0} />
    <path d="M13.5 3.5h7v7M11 13l9.5-9.5" />
  </>
));

// ============================================================================
// Crypto & Web3 (12)
// ============================================================================
export const JudeWalletIcon = createIcon("JudeWalletIcon", (d) => (
  <>
    <rect x="2.8" y="5.5" width="18.4" height="13.5" rx="3.2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M15 10.5h6.2v4H15a2 2 0 0 1 0-4Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.25 : 0} />
    <circle cx="15.4" cy="12.5" r="0.8" fill="currentColor" stroke="none" />
  </>
));

export const JudeTokenCoinIcon = createIcon("JudeTokenCoinIcon", (d) => (
  <>
    <circle cx="12" cy="12" r="8.8" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M12 6.8 16.2 12 12 17.2 7.8 12Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.28 : 0} />
  </>
));

export const JudeSwapArrowsIcon = createIcon("JudeSwapArrowsIcon", (d) => (
  <>
    <rect x="2.5" y="4" width="19" height="16" rx="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.1 : 0} />
    <path d="M7 9.5h10m0 0-2.8-2.8M17 9.5l-2.8 2.8M17 14.5H7m0 0 2.8-2.8M7 14.5l2.8 2.8" />
  </>
));

export const JudeChainLinkIcon = createIcon("JudeChainLinkIcon", (d) => (
  <>
    <path d="M9.5 14.5 14.5 9.5" />
    <path d="M11 7.2 13.5 4.7a3.5 3.5 0 0 1 5 5l-2.5 2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M13 16.8 10.5 19.3a3.5 3.5 0 1 1-5-5l2.5-2.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
  </>
));

export const JudeBlockCubeIcon = createIcon("JudeBlockCubeIcon", (d) => (
  <>
    <path d="M12 2.5 19.5 6.8v10.4L12 21.5l-7.5-4.3V6.8Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M12 12 19.5 6.8M12 12 4.5 6.8M12 12v9.5" />
    <circle cx="12" cy="12" r="2" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.35 : 0} />
  </>
));

export const JudeVaultSafeIcon = createIcon("JudeVaultSafeIcon", (d) => (
  <>
    <rect x="3" y="3.5" width="18" height="17" rx="3.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <circle cx="12" cy="12" r="4" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
    <path d="M12 8v8M8 12h8" />
  </>
));

export const JudeGasPumpIcon = createIcon("JudeGasPumpIcon", (d) => (
  <>
    <path d="M4.5 20V6.5A2.5 2.5 0 0 1 7 4h6a2.5 2.5 0 0 1 2.5 2.5V20" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.14 : 0} />
    <path d="M3 20h14M7.5 8h5v4h-5Z" />
    <path d="M15.5 10h1.5a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0v-6.5l-2-2" />
  </>
));

export const JudeBridgeArcIcon = createIcon("JudeBridgeArcIcon", (d) => (
  <>
    <path d="M3 17.5h18" />
    <path d="M4.5 17.5a7.5 7.5 0 0 1 15 0" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <path d="M8.5 17.5v-5.5M12 17.5v-7.5M15.5 17.5v-5.5" />
  </>
));

export const JudeCandlesChartIcon = createIcon("JudeCandlesChartIcon", (d) => (
  <>
    <path d="M6.5 4v3M6.5 15v5M12 6v2M12 16v4M17.5 3v4M17.5 14v6" />
    <rect x="4.7" y="7" width="3.6" height="8" rx="1" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.22 : 0} />
    <rect x="10.2" y="8" width="3.6" height="8" rx="1" />
    <rect x="15.7" y="7" width="3.6" height="7" rx="1" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.28 : 0} />
  </>
));

export const JudeKeySeedIcon = createIcon("JudeKeySeedIcon", (d) => (
  <>
    <circle cx="8" cy="12" r="4.5" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.18 : 0} />
    <path d="M12.5 12H21M18 12v3M15 12v2" />
  </>
));

export const JudeNftDiamondIcon = createIcon("JudeNftDiamondIcon", (d) => (
  <>
    <path d="M6.5 4.5h11L21 9.5 12 20 3 9.5Z" fill={d ? "currentColor" : "none"} fillOpacity={d ? 0.16 : 0} />
    <path d="M3 9.5h18M9 4.5 7.5 9.5 12 20l4.5-10.5L15 4.5" />
  </>
));

export const JudeStakeFlameIcon = createIcon("JudeStakeFlameIcon", (d) => (
  <>
    <path
      d="M12 2.8c2.8 2.8 6.5 6.2 6.5 10.6a6.5 6.5 0 1 1-13 0c0-2.5 1.3-4.9 3-6.8.2 1.7 1.2 2.8 2.2 2.8 0-2.6.5-4.7 1.3-6.6Z"
      fill={d ? "currentColor" : "none"}
      fillOpacity={d ? 0.2 : 0}
    />
  </>
));

// ============================================================================
// Brands — Real Official Colors (28)
// ============================================================================
export const JudeAppleBrandIcon = createBrandIcon("JudeAppleBrandIcon", () => (
  <>
    <path
      fill="currentColor"
      d="M15.7 2.2c.1 1.3-.4 2.6-1.2 3.4-.8.9-2.1 1.5-3.3 1.4-.1-1.2.4-2.5 1.2-3.4.8-.9 2.2-1.5 3.3-1.4Zm3.6 15.1c-.5 1.1-.8 1.6-1.4 2.6-.9 1.4-2.2 3.1-3.8 3.1-1.4 0-1.8-.9-3.7-.9s-2.3.9-3.7.9c-1.6 0-2.8-1.5-3.8-2.9-2.6-3.9-2.9-8.5-1.3-11 1.1-1.7 2.9-2.7 4.6-2.7 1.7 0 2.8 1 4.2 1 1.4 0 2.2-1 4.2-1 1.5 0 3.1.8 4.2 2.2-3.7 2-3.1 7.2.7 8.7Z"
    />
  </>
));

export const JudeBitcoinBrandIcon = createBrandIcon("JudeBitcoinBrandIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#F7931A" />
    <path
      fill="#FFFFFF"
      d="M15.6 10.5c.3-1.8-1.1-2.8-3-3.4l.6-2.4-1.5-.4-.6 2.3-1.2-.3.6-2.3-1.5-.4-.6 2.4-3-.7-.4 1.6s1.1.3 1.1.3c.6.1.7.5.7.8l-.7 2.8-.9 3.6c-.1.2-.3.5-.8.4 0 0-1.1-.3-1.1-.3l-.7 1.7 2.8.7-.6 2.5 1.5.4.6-2.4 1.2.3-.6 2.4 1.5.4.6-2.5c2.5.5 4.4.3 5.2-2 .6-1.8 0-2.9-1.4-3.6 1-.2 1.7-.9 1.9-2.2Zm-3.4 4.7c-.5 1.8-3.6.8-4.6.6l.8-3.3c1 .3 4.3.7 3.8 2.7Zm.5-4.8c-.4 1.7-3 .8-3.8.6l.7-3c.9.2 3.6.6 3.1 2.4Z"
    />
  </>
));

export const JudeClaudeBrandIcon = createBrandIcon("JudeClaudeBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#D97757" />
    <path
      stroke="#FFFFFF"
      strokeWidth="1.9"
      strokeLinecap="round"
      d="M12 5.2v13.6M5.2 12h13.6M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6"
    />
    <circle cx="12" cy="12" r="2.1" fill="#FFFFFF" />
  </>
));

export const JudeCloudflareBrandIcon = createBrandIcon("JudeCloudflareBrandIcon", () => (
  <>
    <path
      fill="#F38020"
      d="M16.7 16.5H6.2a3.7 3.7 0 0 1-.5-7.4A5.4 5.4 0 0 1 16 7.8a4.2 4.2 0 0 1 .7 8.7Z"
    />
    <path
      fill="#FAAE40"
      d="M17.2 16.5h2.7a2.6 2.6 0 0 0 .3-5.2 3.4 3.4 0 0 0-4.6-2.4 4.2 4.2 0 0 1 1.6 7.6Z"
    />
  </>
));

export const JudeDiscordBrandIcon = createBrandIcon("JudeDiscordBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#5865F2" />
    <path
      fill="#FFFFFF"
      d="M16.9 7.8a11 11 0 0 0-2.7-.8l-.3.7a10 10 0 0 0-3.8 0l-.3-.7a11 11 0 0 0-2.7.8C5.4 10.4 5 12.9 5.2 15.4a11 11 0 0 0 3.3 1.7l.7-1.1a7 7 0 0 1-1.1-.5l.3-.2a7.7 7.7 0 0 0 7.2 0l.3.2c-.3.2-.7.4-1.1.5l.7 1.1a11 11 0 0 0 3.3-1.7c.3-2.9-.5-5.4-1.9-7.6ZM9.6 13.8c-.7 0-1.2-.6-1.2-1.4s.5-1.4 1.2-1.4 1.2.6 1.2 1.4-.5 1.4-1.2 1.4Zm4.8 0c-.7 0-1.2-.6-1.2-1.4s.5-1.4 1.2-1.4 1.2.6 1.2 1.4-.5 1.4-1.2 1.4Z"
    />
  </>
));

export const JudeDockerBrandIcon = createBrandIcon("JudeDockerBrandIcon", () => (
  <>
    <path
      fill="#2496ED"
      d="M13.5 9.8h2.2V7.6h-2.2v2.2Zm-2.7 0H13V7.6h-2.2v2.2Zm-2.8 0h2.2V7.6H8v2.2Zm-2.7 0h2.2V7.6H5.3v2.2Zm5.5-2.7H13V4.9h-2.2v2.2Zm-2.8 0h2.2V4.9H8v2.2Zm5.5 0h2.2V4.9h-2.2v2.2Zm8.3 4.3c-.6-.4-1.9-.5-2.9-.3-.1-1-.7-1.8-1.4-2.3l-.3-.2-.2.3c-.5.7-.6 2-.1 2.9-.5.3-1.5.6-2.8.6H2.2l-.1.4c-.1 1.6.1 3.2 1 4.5 1.2 1.7 3 2.5 5.4 2.5 5.2 0 9-2.4 10.8-6.7.7 0 2.2 0 3-1.5l.1-.2-.6-.4Z"
    />
    <circle cx="7.6" cy="15.2" r="0.8" fill="#FFFFFF" />
  </>
));

export const JudeDrizzleBrandIcon = createBrandIcon("JudeDrizzleBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#171717" />
    <path
      stroke="#C5F74F"
      strokeWidth="2.4"
      strokeLinecap="round"
      d="M7.8 14.5 5.5 18M12 10.2 8.2 16M16.2 6.5 11.8 13.4M18.6 10.2 15 15.8"
    />
  </>
));

export const JudeEthereumBrandIcon = createBrandIcon("JudeEthereumBrandIcon", () => (
  <>
    <polygon points="12,1.8 12,9.2 18.2,12.1" fill="#627EEA" />
    <polygon points="12,1.8 5.8,12.1 12,9.2" fill="#8C9EFF" />
    <polygon points="12,15.8 18.2,12.1 12,9.2" fill="#3B51B5" />
    <polygon points="12,15.8 5.8,12.1 12,9.2" fill="#627EEA" />
    <polygon points="12,17 18.2,13.3 12,22.2" fill="#455A9E" />
    <polygon points="12,17 5.8,13.3 12,22.2" fill="#8C9EFF" />
  </>
));

export const JudeFigmaBrandIcon = createBrandIcon("JudeFigmaBrandIcon", () => (
  <>
    <path fill="#F24E1E" d="M8.5 3h3.5v6H8.5a3 3 0 1 1 0-6Z" />
    <path fill="#FF7262" d="M12 3h3.5a3 3 0 1 1 0 6H12V3Z" />
    <path fill="#A259FF" d="M8.5 9H12v6H8.5a3 3 0 1 1 0-6Z" />
    <circle cx="15" cy="12" r="3" fill="#1ABCFE" />
    <path fill="#0ACF83" d="M8.5 15H12v3a3 3 0 1 1-3.5-3Z" />
  </>
));

export const JudeGitHubBrandIcon = createBrandIcon("JudeGitHubBrandIcon", () => (
  <>
    <path
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.2C6.5 2.2 2 6.7 2 12.2c0 4.4 2.9 8.2 6.8 9.5.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.5 9.5 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5 4-1.3 6.8-5.1 6.8-9.5 0-5.5-4.5-10-10-10Z"
    />
  </>
));

export const JudeGoogleBrandIcon = createBrandIcon("JudeGoogleBrandIcon", () => (
  <>
    <path
      fill="#4285F4"
      d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.3-1 2.3-2 3v2.5h3.3c1.9-1.8 3-4.4 3-7.4Z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.8 0 5.1-.9 6.8-2.4l-3.3-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.8v2.6C4.5 19.7 8 22 12 22Z"
    />
    <path
      fill="#FBBC05"
      d="M6.2 13.8a6 6 0 0 1 0-3.6V7.6H2.8a10 10 0 0 0 0 8.8l3.4-2.6Z"
    />
    <path
      fill="#EA4335"
      d="M12 5.9c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17.1 2.9 14.8 2 12 2 8 2 4.5 4.3 2.8 7.6l3.4 2.6C7 7.7 9.3 5.9 12 5.9Z"
    />
  </>
));

export const JudeInstagramBrandIcon = createBrandIcon("JudeInstagramBrandIcon", (uid) => (
  <>
    <defs>
      <linearGradient id={`ig-${uid}`} x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCAF45" />
        <stop offset="50%" stopColor="#FD1D1D" />
        <stop offset="100%" stopColor="#833AB4" />
      </linearGradient>
    </defs>
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill={`url(#ig-${uid})`} />
    <rect x="6.5" y="6.5" width="11" height="11" rx="3.2" stroke="#FFFFFF" strokeWidth="1.7" />
    <circle cx="12" cy="12" r="2.7" stroke="#FFFFFF" strokeWidth="1.7" />
    <circle cx="15.3" cy="8.7" r="0.9" fill="#FFFFFF" />
  </>
));

export const JudeLinearBrandIcon = createBrandIcon("JudeLinearBrandIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#5E6AD2" />
    <path
      stroke="#FFFFFF"
      strokeWidth="1.8"
      strokeLinecap="round"
      d="M5.4 13.2 10.8 18.6M4.7 10.1 13.9 19.3M6.2 7.4 16.6 17.8"
    />
  </>
));

export const JudeLinkedInBrandIcon = createBrandIcon("JudeLinkedInBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#0A66C2" />
    <circle cx="7.4" cy="7.5" r="1.4" fill="#FFFFFF" />
    <rect x="6.2" y="10.2" width="2.4" height="7.6" rx="0.5" fill="#FFFFFF" />
    <path
      fill="#FFFFFF"
      d="M10.8 10.2h2.3v1.1c.5-.8 1.5-1.3 2.6-1.3 2 0 3.1 1.2 3.1 3.5v4.3h-2.4v-3.9c0-1.1-.4-1.8-1.4-1.8-1 0-1.7.7-1.7 1.8v3.9h-2.5v-7.6Z"
    />
  </>
));

export const JudeMetaMaskBrandIcon = createBrandIcon("JudeMetaMaskBrandIcon", () => (
  <>
    <polygon points="20.2,3.2 13.1,8.5 14.4,5.4" fill="#E2761B" />
    <polygon points="3.8,3.2 10.8,8.6 9.6,5.4" fill="#E4761B" />
    <polygon points="17.6,15.6 15.7,18.5 19.8,19.7 21,15.7" fill="#E4761B" />
    <polygon points="3,15.7 4.2,19.7 8.3,18.5 6.4,15.6" fill="#E4761B" />
    <polygon points="8.1,10.8 7,12.5 11,12.7 10.9,8.3" fill="#E4761B" />
    <polygon points="15.9,10.8 13,8.2 13,12.7 17,12.5" fill="#E4761B" />
    <polygon points="8.3,18.5 10.8,17.3 8.6,15.7" fill="#F6851B" />
    <polygon points="13.2,17.3 15.7,18.5 15.4,15.7" fill="#F6851B" />
    <polygon points="10.8,17.3 12,18.8 13.2,17.3 13,14.5 11,14.5" fill="#763D16" />
    <polygon points="7,12.5 6.4,15.6 8.6,15.7 11,14.5 11,12.7" fill="#F6851B" />
    <polygon points="17,12.5 13,12.7 13,14.5 15.4,15.7 17.6,15.6" fill="#F6851B" />
  </>
));

export const JudeMotionBrandIcon = createBrandIcon("JudeMotionBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5" fill="#FFF312" />
    <path
      fill="#111111"
      d="M5.5 16.5 9.8 7.5h2.6l-4.3 9H5.5Zm4.7 0 4.3-9h2.6l-4.3 9h-2.6Zm5.3 0 2.2-4.6 1.8 4.6h-4Z"
    />
  </>
));

export const JudeNextjsBrandIcon = createBrandIcon("JudeNextjsBrandIcon", (uid) => (
  <>
    <defs>
      <linearGradient id={`nx-${uid}`} x1="12" y1="9" x2="18" y2="19" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
      </linearGradient>
    </defs>
    <circle cx="12" cy="12" r="10" fill="#111111" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
    <path d="M8.5 16.5V8l8.8 11.4" stroke={`url(#nx-${uid})`} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15.5 8v5.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
  </>
));

export const JudeOpenAIBrandIcon = createBrandIcon("JudeOpenAIBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#10A37F" />
    <g stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="2.6" />
      <path d="M12 9.4V6.2a2.6 2.6 0 0 1 4.5 1.3l-2.2 3.2" />
      <path d="M14.3 10.7 17 9.1a2.6 2.6 0 0 1 1.3 4.5l-3.7.2" />
      <path d="M14.3 13.3 15.8 16a2.6 2.6 0 0 1-4.5 1.3l-.1-3.7" />
      <path d="M12 14.6v3.2a2.6 2.6 0 0 1-4.5-1.3l2.2-3.2" />
      <path d="M9.7 13.3 7 14.9a2.6 2.6 0 0 1-1.3-4.5l3.7-.2" />
      <path d="M9.7 10.7 8.2 8a2.6 2.6 0 0 1 4.5-1.3l.1 3.7" />
    </g>
  </>
));

export const JudePostgresBrandIcon = createBrandIcon("JudePostgresBrandIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#336791" />
    <path
      fill="#FFFFFF"
      d="M15.8 7.5c-1-.8-2.3-.7-3.4-.3-.9-.5-2.3-.6-3.3.1-1.5 1-2.2 3-1.8 5.2.3 1.6 1 2.9 1.7 3.7.2.2.5.1.5-.2v-1.8c.4.2.9.3 1.4.2.2 1.2.4 2.5 1.3 3.2.5.4 1.3.4 1.7-.1.3-.4.2-1-.2-1.2-.4-.2-.6-.6-.6-1.1 0-.7.3-1.1.7-1.6 1.5-.1 2.7-1.3 2.9-3 .2-1.3-.1-2.4-.9-3.1Zm-5.4 3.1a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6Zm4.2 1.5c-.4.4-1 .5-1.5.4v-2.1c.6-.2 1.3-.1 1.7.4.4.4.3 1-.2 1.3Z"
    />
  </>
));

export const JudeReactBrandIcon = createBrandIcon("JudeReactBrandIcon", () => (
  <>
    <circle cx="12" cy="12" r="2.1" fill="#61DAFB" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" strokeWidth="1.5" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" strokeWidth="1.5" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="9.5" ry="3.8" stroke="#61DAFB" strokeWidth="1.5" transform="rotate(120 12 12)" />
  </>
));

export const JudeSlackBrandIcon = createBrandIcon("JudeSlackBrandIcon", () => (
  <>
    <path fill="#E01E5A" d="M6.5 14a1.8 1.8 0 1 1-1.8-1.8h1.8V14Zm.9 0a1.8 1.8 0 1 1 3.6 0v4.5a1.8 1.8 0 1 1-3.6 0V14Z" />
    <path fill="#36C5F0" d="M10 6.5a1.8 1.8 0 1 1 1.8-1.8v1.8H10Zm0 .9a1.8 1.8 0 1 1 0 3.6H5.5a1.8 1.8 0 1 1 0-3.6H10Z" />
    <path fill="#2EB67D" d="M17.5 10a1.8 1.8 0 1 1 1.8 1.8h-1.8V10Zm-.9 0a1.8 1.8 0 1 1-3.6 0V5.5a1.8 1.8 0 1 1 3.6 0V10Z" />
    <path fill="#ECB22E" d="M14 17.5a1.8 1.8 0 1 1-1.8 1.8v-1.8H14Zm0-.9a1.8 1.8 0 1 1 0-3.6h4.5a1.8 1.8 0 1 1 0 3.6H14Z" />
  </>
));

export const JudeSolanaBrandIcon = createBrandIcon("JudeSolanaBrandIcon", (uid) => (
  <>
    <defs>
      <linearGradient id={`sol-${uid}`} x1="4" y1="20" x2="20" y2="4" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#9945FF" />
        <stop offset="50%" stopColor="#26C6DA" />
        <stop offset="100%" stopColor="#14F195" />
      </linearGradient>
    </defs>
    <path fill={`url(#sol-${uid})`} d="M6.3 5.2h13.5c.4 0 .6.5.3.8l-2.3 2.5c-.2.2-.4.3-.7.3H3.6c-.4 0-.6-.5-.3-.8l2.3-2.5c.2-.2.4-.3.7-.3Z" />
    <path fill={`url(#sol-${uid})`} d="M3.6 10.2h13.5c.3 0 .5.1.7.3l2.3 2.5c.3.3.1.8-.3.8H6.3c-.3 0-.5-.1-.7-.3l-2.3-2.5c-.3-.3-.1-.8.3-.8Z" />
    <path fill={`url(#sol-${uid})`} d="M6.3 15.2h13.5c.4 0 .6.5.3.8l-2.3 2.5c-.2.2-.4.3-.7.3H3.6c-.4 0-.6-.5-.3-.8l2.3-2.5c.2-.2.4-.3.7-.3Z" />
  </>
));

export const JudeSpotifyBrandIcon = createBrandIcon("JudeSpotifyBrandIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#1DB954" />
    <path
      stroke="#121212"
      strokeWidth="1.9"
      strokeLinecap="round"
      d="M6.8 9.6c3.3-1 7.6-.8 10.6.9M7.6 12.7c2.7-.8 6.1-.6 8.6.8M8.4 15.6c2.1-.6 4.7-.4 6.7.7"
    />
  </>
));

export const JudeStripeBrandIcon = createBrandIcon("JudeStripeBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5" fill="#635BFF" />
    <path
      fill="#FFFFFF"
      d="M11.1 9.5c0-.7.6-1 1.5-1 1.3 0 3 .4 4.3 1.1V6.1c-1.4-.6-2.9-.8-4.3-.8-3.5 0-5.8 1.8-5.8 4.8 0 4.6 6.4 3.9 6.4 5.9 0 .8-.7 1.1-1.7 1.1-1.5 0-3.4-.6-4.9-1.4v3.5c1.7.7 3.4 1 4.9 1 3.6 0 6.1-1.8 6.1-4.8 0-5-6.5-4.1-6.5-5.9Z"
    />
  </>
));

export const JudeSupabaseBrandIcon = createBrandIcon("JudeSupabaseBrandIcon", () => (
  <>
    <path
      fill="#3ECF8E"
      d="M13.5 21.1c-.5.7-1.6.3-1.6-.6V13.8h7.4c1.2 0 1.9 1.4 1.1 2.4l-6.9 4.9Z"
    />
    <path
      fill="#249361"
      d="M10.5 2.9c.5-.7 1.6-.3 1.6.6v6.7H4.7c-1.2 0-1.9-1.4-1.1-2.4l6.9-4.9Z"
    />
  </>
));

export const JudeTailwindBrandIcon = createBrandIcon("JudeTailwindBrandIcon", () => (
  <>
    <path
      fill="#06B6D4"
      d="M12 6c-2.7 0-4.3 1.3-5 4 1-1.3 2.2-1.8 3.5-1.5.8.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.7 0 4.3-1.3 5-4-1 1.3-2.2 1.8-3.5 1.5-.8-.2-1.3-.7-1.9-1.3-1-1-2.1-2.2-4.6-2.2Zm-5 6c-2.7 0-4.3 1.3-5 4 1-1.3 2.2-1.8 3.5-1.5.8.2 1.3.7 1.9 1.3 1 1 2.1 2.2 4.6 2.2 2.7 0 4.3-1.3 5-4-1 1.3-2.2 1.8-3.5 1.5-.8-.2-1.3-.7-1.9-1.3-1-1-2.1-2.2-4.6-2.2Z"
    />
  </>
));

export const JudeTypeScriptBrandIcon = createBrandIcon("JudeTypeScriptBrandIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="4" fill="#3178C6" />
    <path
      fill="#FFFFFF"
      d="M7.2 12.6H5v-1.7h6.4v1.7H9.2v6.1h-2v-6.1Zm5.4 4.3c.6.4 1.4.6 2.2.6.8 0 1.2-.3 1.2-.7 0-.5-.4-.7-1.5-1-1.6-.4-2.5-1.1-2.5-2.4 0-1.5 1.2-2.6 3.1-2.6 1 0 1.9.2 2.5.6l-.6 1.5c-.5-.3-1.2-.5-1.8-.5-.7 0-1.1.3-1.1.7 0 .5.4.7 1.6 1 1.6.4 2.4 1.1 2.4 2.4 0 1.6-1.2 2.6-3.3 2.6-1.2 0-2.2-.3-2.9-.8l.7-1.4Z"
    />
  </>
));

export const JudeVercelBrandIcon = createBrandIcon("JudeVercelBrandIcon", () => (
  <>
    <polygon points="12,3.2 21.8,20.2 2.2,20.2" fill="currentColor" />
  </>
));

export const JudeXBrandIcon = createBrandIcon("JudeXBrandIcon", () => (
  <>
    <path
      fill="currentColor"
      d="M17.8 3.2h3l-6.6 7.5 7.8 10.1h-6.1l-4.8-6.2-5.4 6.2h-3l7-8L2.2 3.2h6.2l4.3 5.7 5.1-5.7Zm-1.1 15.8h1.7L7.5 4.9H5.7l11 14.1Z"
    />
  </>
));

export const JudeYouTubeBrandIcon = createBrandIcon("JudeYouTubeBrandIcon", () => (
  <>
    <rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000" />
    <polygon points="10,8.8 16,12 10,15.2" fill="#FFFFFF" />
  </>
));

// ============================================================================
// Blockchains — Real Official Colors (30 New + Bitcoin, Ethereum, Solana = 33)
// ============================================================================
export const JudeAptosChainIcon = createBrandIcon("JudeAptosChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#111111" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
    <path
      fill="#FFFFFF"
      d="M15.8 7.1h2.9c.3.6.6 1.3.7 2h-4.7l-1.5 1.5h-2.5l1.5-1.5H4.6c.2-.7.4-1.4.8-2h8.9l1.5-1.5h-1.8l1.8 1.5Zm-2.6 4.2h6.3c0 .7-.1 1.4-.3 2h-7.2l-1.5 1.5H8l1.5-1.5H4.4c-.1-.6-.1-1.3 0-2h7.3l1.5-1.5v1.5Zm-2.6 4.2h7.9c-.4.7-1 1.4-1.7 1.9H9.3l-1.5 1.4c-.9-.4-1.7-1-2.3-1.8h3.6l1.5-1.5Z"
    />
  </>
));

export const JudeArbitrumChainIcon = createBrandIcon("JudeArbitrumChainIcon", () => (
  <>
    <polygon points="12,1.8 20.8,6.9 20.8,17.1 12,22.2 3.2,17.1 3.2,6.9" fill="#213147" stroke="#96BEDC" strokeWidth="1.5" strokeLinejoin="round" />
    <path fill="#FFFFFF" d="M11.6 6.1 6.3 15.8l2 1.1 3.3-6.1 1.1 2-2.2 4.1 2 1.1 2.2-4.1-3.1-7.8Z" />
    <path fill="#28A0F0" d="m13.3 10.7 3.3 6.2-1.8 1-3.3-6.2 1.8-1Z" />
    <path fill="#28A0F0" d="m15.3 8.9 3.2 6-1.6.9-3.2-6 1.6-.9Z" />
  </>
));

export const JudeAvalancheChainIcon = createBrandIcon("JudeAvalancheChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#E84142" />
    <path
      fill="#FFFFFF"
      d="M11.3 6.3c.3-.5 1-.5 1.3 0l1.8 3.2c.2.4.2.9 0 1.3l-2.9 5.1c-.2.4-.7.7-1.2.7H7.1c-.6 0-.9-.6-.6-1.1l4.8-9.2Zm4.1 6.2c.3-.5 1-.5 1.3 0l1.4 2.5c.3.5-.1 1.1-.6 1.1h-2.9c-.6 0-.9-.6-.6-1.1l1.4-2.5Z"
    />
  </>
));

export const JudeBaseChainIcon = createBrandIcon("JudeBaseChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#0052FF" />
    <rect x="2" y="10.6" width="11.2" height="2.8" rx="1.4" fill="#FFFFFF" />
  </>
));

export const JudeBerachainIcon = createBrandIcon("JudeBerachainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#2A1A0E" />
    <polygon points="5.5,7.2 8.8,6.2 9.2,9.4 6.2,10.2" fill="#D97706" />
    <polygon points="18.5,7.2 15.2,6.2 14.8,9.4 17.8,10.2" fill="#D97706" />
    <polygon points="12,6.4 16.8,9.2 17.6,14.6 12,18.2 6.4,14.6 7.2,9.2" fill="#F59E0B" />
    <polygon points="12,11.6 15,13.6 14.2,16.8 12,18.2 9.8,16.8 9,13.6" fill="#FDE68A" />
    <polygon points="12,13.2 13.6,14.4 12,15.6 10.4,14.4" fill="#2A1A0E" />
    <circle cx="9.4" cy="11.4" r="0.9" fill="#1C1917" />
    <circle cx="14.6" cy="11.4" r="0.9" fill="#1C1917" />
  </>
));

export const JudeBlastChainIcon = createBrandIcon("JudeBlastChainIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#FCFC03" />
    <path
      fill="#111111"
      d="M7.5 6.5h8.2l1.3 1.4-.7 3.1 1 1-.9 4.2-1.4 1.3H5.8l1.7-11Zm2 2.2-.4 2.2h4.4l.4-2.2H9.5Zm-.7 4.3-.4 2.3h4.8l.4-2.3H8.8Z"
    />
  </>
));

export const JudeBnbChainIcon = createBrandIcon("JudeBnbChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#F0B90B" />
    <path
      fill="#FFFFFF"
      d="m12 5.8 3.6 3.6-1.4 1.4L12 8.6 9.8 10.8 8.4 9.4 12 5.8Zm0 12.4-3.6-3.6 1.4-1.4 2.2 2.2 2.2-2.2 1.4 1.4-3.6 3.6ZM5.8 12l1.4-1.4 1.4 1.4-1.4 1.4L5.8 12Zm12.4 0-1.4 1.4-1.4-1.4 1.4-1.4 1.4 1.4ZM12 10.5l1.5 1.5-1.5 1.5-1.5-1.5 1.5-1.5Z"
    />
  </>
));

export const JudeCardanoChainIcon = createBrandIcon("JudeCardanoChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#0033AD" />
    {[0, 60, 120, 180, 240, 300].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const x1 = 12 + Math.cos(rad) * 3.1;
      const y1 = 12 + Math.sin(rad) * 3.1;
      const x2 = 12 + Math.cos(rad + Math.PI / 6) * 5.6;
      const y2 = 12 + Math.sin(rad + Math.PI / 6) * 5.6;
      const x3 = 12 + Math.cos(rad) * 7.6;
      const y3 = 12 + Math.sin(rad) * 7.6;
      return (
        <React.Fragment key={deg}>
          <circle cx={x1.toFixed(1)} cy={y1.toFixed(1)} r="1.25" fill="#FFFFFF" />
          <circle cx={x2.toFixed(1)} cy={y2.toFixed(1)} r="0.95" fill="#FFFFFF" />
          <circle cx={x3.toFixed(1)} cy={y3.toFixed(1)} r="0.65" fill="#FFFFFF" fillOpacity="0.85" />
        </React.Fragment>
      );
    })}
  </>
));

export const JudeCelestiaChainIcon = createBrandIcon("JudeCelestiaChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#7B2BF9" />
    <path
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      d="M15.8 15.6A5.4 5.4 0 1 1 13.5 6.8"
    />
    <circle cx="16.2" cy="8.2" r="1.8" fill="#FFFFFF" />
  </>
));

export const JudeChainlinkChainIcon = createBrandIcon("JudeChainlinkChainIcon", () => (
  <>
    <path
      fill="#375BD2"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2 20.6 7v10L12 22 3.4 17V7L12 2Zm0 3.9L6.8 9v6l5.2 3.1 5.2-3.1V9L12 5.9Z"
    />
  </>
));

export const JudeCosmosChainIcon = createBrandIcon("JudeCosmosChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#2E3148" />
    <circle cx="12" cy="12" r="1.8" fill="#FFFFFF" />
    <ellipse cx="12" cy="12" rx="7.2" ry="2.7" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.15" />
    <ellipse cx="12" cy="12" rx="7.2" ry="2.7" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.15" transform="rotate(60 12 12)" />
    <ellipse cx="12" cy="12" rx="7.2" ry="2.7" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.15" transform="rotate(120 12 12)" />
    <circle cx="19.1" cy="12" r="0.9" fill="#FFFFFF" />
    <circle cx="8.4" cy="5.8" r="0.9" fill="#FFFFFF" />
    <circle cx="8.4" cy="18.2" r="0.9" fill="#FFFFFF" />
  </>
));

export const JudeCronosChainIcon = createBrandIcon("JudeCronosChainIcon", () => (
  <>
    <polygon points="12,1.8 20.8,6.9 20.8,17.1 12,22.2 3.2,17.1 3.2,6.9" fill="#002D74" />
    <path
      fill="#FFFFFF"
      d="M12 5.4 17.6 8.7v2.1l-1.9 1.1V9.8L12 7.6 8.3 9.8v4.4l3.7 2.2 3.7-2.2v-1.1l1.9 1.1v1.1L12 18.6 6.4 15.3V8.7L12 5.4Z"
    />
  </>
));

export const JudeFantomChainIcon = createBrandIcon("JudeFantomChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#1969FF" />
    <path
      fill="#FFFFFF"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 5 17 8v8l-5 3-5-3V8l5-3Zm-3.6 3.8v2.4L11.3 9.5 8.4 8.8Zm7.2 0-2.9.7 2.9 1.7V8.8ZM12 6.6 9.3 8.2l2.7 1.6 2.7-1.6L12 6.6Zm-3.6 6v2.6l3 1.8v-2.7l-3-1.7Zm7.2 0-3 1.7V17l3-1.8v-2.6ZM12 11.4l-2.6 1.5 2.6 1.5 2.6-1.5-2.6-1.5Z"
    />
  </>
));

export const JudeGnosisChainIcon = createBrandIcon("JudeGnosisChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#04795B" />
    <path
      fill="#FFFFFF"
      d="M12 5.2a6.8 6.8 0 0 0-6.8 6.8c0 2.9 1.8 5.3 4.3 6.3l2.5-3.9 2.5 3.9c2.5-1 4.3-3.4 4.3-6.3A6.8 6.8 0 0 0 12 5.2Zm-2.6 6.6a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm5.2 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"
    />
    <circle cx="9.4" cy="9.8" r="0.85" fill="#04795B" />
    <circle cx="14.6" cy="9.8" r="0.85" fill="#04795B" />
  </>
));

export const JudeHederaChainIcon = createBrandIcon("JudeHederaChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#111111" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
    <path
      fill="#FFFFFF"
      d="M7.6 6.5h1.8v3.3h5.2V6.5h1.8v11h-1.8v-3.3H9.4v3.3H7.6v-11Zm1.8 4.8v1.4h5.2v-1.4H9.4Z"
    />
  </>
));

export const JudeHyperliquidChainIcon = createBrandIcon("JudeHyperliquidChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#072723" />
    <path
      fill="#97FCE4"
      d="M15.8 7.6c2 0 3.2 1.8 3.2 4.4s-1.2 4.6-3.2 4.6c-1.8 0-2.6-2-3.8-2s-1.9 1.4-3.6 1.4c-1.8 0-3.2-1.5-3.2-3.9s1.4-3.8 3.2-3.8c1.7 0 2.4 1.4 3.6 1.4s2-2.1 3.8-2.1Z"
    />
  </>
));

export const JudeLineaChainIcon = createBrandIcon("JudeLineaChainIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#121212" />
    <path fill="#61DFFF" d="M7 6.5h2.7v8.6h7.3v2.5H7V6.5Z" />
    <circle cx="15.8" cy="8" r="2.1" fill="#61DFFF" />
  </>
));

export const JudeMantleChainIcon = createBrandIcon("JudeMantleChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#111111" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
    <path
      fill="#FFFFFF"
      d="M12 5.4A6.6 6.6 0 0 0 5.4 12c0 2.4 1.3 4.5 3.2 5.7v-2.4A4.6 4.6 0 1 1 16.6 12c0 1.4-.6 2.6-1.5 3.4v2.3A6.6 6.6 0 0 0 12 5.4Z"
    />
    <path fill="#65B3AE" d="M8.6 16.2v-6.4h1.7l1.7 2.8 1.7-2.8h1.7v6.4h-1.6v-3.7l-1.8 2.8-1.8-2.8v3.7H8.6Z" />
  </>
));

export const JudeMonadChainIcon = createBrandIcon("JudeMonadChainIcon", () => (
  <>
    <path
      fill="#836EF9"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2.2c2.8 0 9.8 7 9.8 9.8s-7 9.8-9.8 9.8-9.8-7-9.8-9.8 7-9.8 9.8-9.8Zm0 4.4c-1.5 0-5.4 3.9-5.4 5.4s3.9 5.4 5.4 5.4 5.4-3.9 5.4-5.4-3.9-5.4-5.4-5.4Z"
    />
  </>
));

export const JudeNearChainIcon = createBrandIcon("JudeNearChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#00EC97" />
    <path
      fill="#111111"
      d="M15.8 6.8 13 10.9c-.2.3.2.7.5.4l2.7-2.3c.1-.1.3 0 .3.1v5.7c0 .1-.2.2-.3.1L8.8 6.9a1.4 1.4 0 0 0-2.5.9v8.4a1.4 1.4 0 0 0 2.5.9l2.8-4.1c.2-.3-.2-.7-.5-.4l-2.7 2.3c-.1.1-.3 0-.3-.1V9.1c0-.1.2-.2.3-.1l7.4 8a1.4 1.4 0 0 0 2.5-.9V7.7a1.4 1.4 0 0 0-2.5-.9Z"
    />
  </>
));

export const JudeOptimismChainIcon = createBrandIcon("JudeOptimismChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#FF0420" />
    <path
      fill="#FFFFFF"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M8.8 8.3c2 0 3.3 1.3 3 3.5-.3 2.3-1.8 3.9-3.9 3.9-2 0-3.3-1.3-3-3.5.3-2.3 1.8-3.9 3.9-3.9Zm-.3 1.8c-.9 0-1.6.8-1.8 2-.2 1.1.3 1.8 1.2 1.8.9 0 1.6-.8 1.8-2 .2-1.1-.3-1.8-1.2-1.8ZM13.5 8.5h3.2c1.4 0 2.3.8 2.1 2.2-.2 1.5-1.3 2.4-2.8 2.4h-1.4l-.4 2.4h-1.9l1.2-7Zm1.6 1.6-.3 1.4h1.1c.5 0 .9-.3 1-.7.1-.5-.2-.7-.7-.7h-1.1Z"
    />
  </>
));

export const JudePolkadotChainIcon = createBrandIcon("JudePolkadotChainIcon", () => (
  <>
    <ellipse cx="12" cy="4.8" rx="3" ry="1.8" fill="#E6007A" />
    <ellipse cx="12" cy="19.2" rx="3" ry="1.8" fill="#E6007A" />
    <ellipse cx="5.8" cy="8.4" rx="3" ry="1.8" fill="#E6007A" transform="rotate(-60 5.8 8.4)" />
    <ellipse cx="18.2" cy="15.6" rx="3" ry="1.8" fill="#E6007A" transform="rotate(-60 18.2 15.6)" />
    <ellipse cx="5.8" cy="15.6" rx="3" ry="1.8" fill="#E6007A" transform="rotate(60 5.8 15.6)" />
    <ellipse cx="18.2" cy="8.4" rx="3" ry="1.8" fill="#E6007A" transform="rotate(60 18.2 8.4)" />
  </>
));

export const JudePolygonChainIcon = createBrandIcon("JudePolygonChainIcon", () => (
  <>
    <path
      fill="#8247E5"
      d="M16.9 8.7c-.4-.2-.9-.2-1.3 0l-3 1.8-2.1 1.2-3 1.8c-.4.2-.9.2-1.3 0l-2.4-1.4c-.4-.2-.6-.6-.6-1.1V8.2c0-.5.2-.9.6-1.1l2.4-1.4c.4-.2.9-.2 1.3 0l2.4 1.4c.4.2.6.6.6 1.1v1.7l2.1-1.2V7c0-.5-.2-.9-.6-1.1L7.6 3.4c-.4-.2-.9-.2-1.3 0L1.9 5.9c-.4.2-.6.6-.6 1.1v5c0 .5.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l3-1.7 2.1-1.2 3-1.7c.4-.2.9-.2 1.3 0l2.4 1.4c.4.2.6.6.6 1.1v2.8c0 .5-.2.9-.6 1.1l-2.4 1.4c-.4.2-.9.2-1.3 0l-2.4-1.4c-.4-.2-.6-.6-.6-1.1v-1.7l-2.1 1.2V17c0 .5.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l4.4-2.5c.4-.2.6-.6.6-1.1v-5c0-.5-.2-.9-.6-1.1l-4.4-2.2Z"
    />
  </>
));

export const JudeScrollChainIcon = createBrandIcon("JudeScrollChainIcon", () => (
  <>
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#FFEEDA" />
    <path
      fill="#101010"
      d="M8.5 6.4h7.2a2.5 2.5 0 0 1 0 5H9.6a.9.9 0 0 0 0 1.8h5.7a2.8 2.8 0 0 1 0 5.6H7.6v-2.2h7.6a.6.6 0 0 0 0-1.2H9.6a3.1 3.1 0 0 1 0-6.2h5.9a.5.5 0 0 0 0-1H8.5V6.4Z"
    />
  </>
));

export const JudeSeiChainIcon = createBrandIcon("JudeSeiChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#9B1C1C" />
    <path
      fill="#FFFFFF"
      d="M6.2 9.8c2.6-2.8 8.2-3.1 11.6-.6-3.1-.9-7.4-.5-11.6.6Zm-.4 2.5c3.4-2.1 9-2.1 12.4 0-3.7-.7-8.7-.7-12.4 0Zm.4 2.3c4.2 1.1 8.5 1.5 11.6.6-3.4 2.5-9 2.2-11.6-.6Z"
    />
  </>
));

export const JudeStarknetChainIcon = createBrandIcon("JudeStarknetChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#0C0C4F" />
    <path
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
      fill="none"
      d="M5.8 15.5c2.2 1.6 5.6 1.5 8.2-.4 1.6-1.2 2.8-2.9 4.2-3.6"
    />
    <polygon points="15.4,5.6 16.2,7.9 18.6,8.2 16.8,9.7 17.3,12 15.4,10.7 13.5,12 14,9.7 12.2,8.2 14.6,7.9" fill="#EC796B" />
    <circle cx="8" cy="9.8" r="1.4" fill="#FFFFFF" />
    <circle cx="10.8" cy="12.2" r="0.8" fill="#EC796B" />
  </>
));

export const JudeSuiChainIcon = createBrandIcon("JudeSuiChainIcon", () => (
  <>
    <path
      fill="#4DA2FF"
      d="M12 2.2C8.4 6.7 5 10.4 5 14.6a7 7 0 1 0 14 0C19 10.4 15.6 6.7 12 2.2Z"
    />
    <path
      fill="#FFFFFF"
      d="M16.1 13.4c-.9-.9-2.2-1.2-3.5-.6-.9.4-1.7.6-2.4.3-.9-.4-1.3-1.4-.9-2.4.2-.6.7-1.2 1.2-1.8-1.4 1.2-2.8 3-2.8 5.2 0 1.9 1.5 3.4 3.4 3.4 1.7 0 2.9-.9 3.6-1.8.8-1 1.4-1.5 1.4-2.3Z"
    />
  </>
));

export const JudeTonChainIcon = createBrandIcon("JudeTonChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#0098EA" />
    <path
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M7.3 8.1h9.4c.8 0 1.2.9.8 1.5L12 18.6 6.5 9.6c-.4-.6 0-1.5.8-1.5ZM12 8.1v10.5"
    />
  </>
));

export const JudeTronChainIcon = createBrandIcon("JudeTronChainIcon", () => (
  <>
    <path
      fill="#FF0013"
      d="M3.2 4 20.4 7.4 10.6 20.8 3.2 4Z"
    />
    <path
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="1.25"
      strokeLinejoin="round"
      d="M5.1 5.4 12.1 10.2l6.8-2.2M12.1 10.2 10.8 19M12.1 10.2l4.4-4"
    />
  </>
));

export const JudeZkSyncChainIcon = createBrandIcon("JudeZkSyncChainIcon", () => (
  <>
    <circle cx="12" cy="12" r="10" fill="#1E69FF" />
    <path
      fill="#FFFFFF"
      d="M18.6 12 14.3 7.7v2.9H9.9l4.4 3.6v-1.2h4.3V12Zm-13.2 0 4.3 4.3v-2.9h4.4L9.7 9.8V11H5.4v1Z"
    />
  </>
));

// ============================================================================
// Modern Web Development Icons (25 Duotone SVGs)
// ============================================================================
export const JudeApiEndpointIcon = createIcon("JudeApiEndpointIcon", (d) => (
  <>
    {d && <rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M7 12h2.5M14.5 12H17M10.5 9.5 13.5 14.5" />
  </>
));

export const JudeAuthPasskeyIcon = createIcon("JudeAuthPasskeyIcon", (d) => (
  <>
    {d && <circle cx="9.5" cy="9" r="3.5" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <circle cx="9.5" cy="9" r="3.5" />
    <path d="M4 19a5.5 5.5 0 0 1 9.5-3.7" />
    <circle cx="17.5" cy="15.5" r="2.2" />
    <path d="M19.7 15.5H21.5M17.5 17.7V20" />
  </>
));

export const JudeBranchMergeIcon = createIcon("JudeBranchMergeIcon", (d) => (
  <>
    {d && <circle cx="7" cy="6" r="2.2" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <circle cx="7" cy="6" r="2.2" />
    <circle cx="7" cy="18" r="2.2" />
    <circle cx="17" cy="12" r="2.2" />
    <path d="M7 8.2v7.6M9.2 6.8c2.8 1 4.6 2.6 5.8 4" />
  </>
));

export const JudeCacheBoltIcon = createIcon("JudeCacheBoltIcon", (d) => (
  <>
    {d && <ellipse cx="12" cy="6.5" rx="7.5" ry="3" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <ellipse cx="12" cy="6.5" rx="7.5" ry="3" />
    <path d="M4.5 6.5v10c0 1.66 3.36 3 7.5 3 1.2 0 2.34-.12 3.35-.33" />
    <path d="M19.5 6.5v4.5M18 12.5l-2.5 4h2.5l-1.5 3.5" />
  </>
));

export const JudeCalendarClockIcon = createIcon("JudeCalendarClockIcon", (d) => (
  <>
    {d && <rect x="3.5" y="5" width="17" height="4.5" rx="1.5" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" />
    <path d="M12.5 19.5H6a2.5 2.5 0 0 1-2.5-2.5V7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5V12" />
    <circle cx="17.5" cy="17.5" r="3.5" />
    <path d="M17.5 15.8v1.7l1.2.8" />
  </>
));

export const JudeCloudDeployIcon = createIcon("JudeCloudDeployIcon", (d) => (
  <>
    {d && <path d="M6.5 18h11a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.6 8.3 4 4 0 0 0 6.5 18Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M7 18H6.5a4 4 0 0 1-.8-7.92A5.5 5.5 0 0 1 16.4 8.3 4 4 0 0 1 17.5 18H17" />
    <path d="M12 20v-7.5M9.2 15.3 12 12.5l2.8 2.8" />
  </>
));

export const JudeContainerCubeIcon = createIcon("JudeContainerCubeIcon", (d) => (
  <>
    {d && <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
    <path d="M4 7.5 12 12l8-4.5M12 12v9" />
  </>
));

export const JudeCookieShieldIcon = createIcon("JudeCookieShieldIcon", (d) => (
  <>
    {d && <path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" />
    <path d="M9.2 12.2 11 14l3.8-4" />
  </>
));

export const JudeDiffSplitIcon = createIcon("JudeDiffSplitIcon", (d) => (
  <>
    {d && <rect x="3.5" y="4" width="8.5" height="16" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
    <path d="M12 4v16M6.5 9.5h3M8 8v3M14.5 14.5h3" />
  </>
));

export const JudeDomainGlobeIcon = createIcon("JudeDomainGlobeIcon", (d) => (
  <>
    {d && <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.4 2.5 3.6 5.3 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.3-3.6-8.5s1.2-6 3.6-8.5Z" />
  </>
));

export const JudeEnvSecretIcon = createIcon("JudeEnvSecretIcon", (d) => (
  <>
    {d && <rect x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <circle cx="8" cy="12" r="1.1" fill="currentColor" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    <circle cx="16" cy="12" r="1.1" fill="currentColor" />
  </>
));

export const JudeFileJsonIcon = createIcon("JudeFileJsonIcon", (d) => (
  <>
    {d && <path d="M6 3.5h8l4 4v13H6v-17Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3.5Z" />
    <path d="M10 11.5c-.8 0-1 .5-1 1.2s-.4 1.3-1 1.3c.6 0 1 .6 1 1.3s.2 1.2 1 1.2M14 11.5c.8 0 1 .5 1 1.2s.4 1.3 1 1.3c-.6 0-1 .6-1 1.3s-.2 1.2-1 1.2" />
  </>
));

export const JudeFilterFunnelIcon = createIcon("JudeFilterFunnelIcon", (d) => (
  <>
    {d && <path d="M4 5h16l-6.2 7.2v5.3L10.2 19v-6.8L4 5Z" fill="currentColor" fillOpacity="0.15" stroke="none" />}
    <path d="M4 5h16l-6.2 7.2v5.3L10.2 19v-6.8L4 5Z" />
  </>
));

export const JudeGraphQlNodeIcon = createIcon("JudeGraphQlNodeIcon", (d) => (
  <>
    {d && <polygon points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <polygon points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8" />
    <polygon points="12,4.5 18.8,16 5.2,16" />
  </>
));

export const JudeKeyboardShortcutIcon = createIcon("JudeKeyboardShortcutIcon", (d) => (
  <>
    {d && <rect x="3" y="6" width="18" height="12" rx="3" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3" y="6" width="18" height="12" rx="3" />
    <path d="M7 10h1M11 10h2M16 10h1M8 14h8" />
  </>
));

export const JudeLayoutSidebarIcon = createIcon("JudeLayoutSidebarIcon", (d) => (
  <>
    {d && <rect x="3.5" y="4.5" width="5.5" height="15" rx="1.5" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M9 4.5v15" />
  </>
));

export const JudeLogStreamIcon = createIcon("JudeLogStreamIcon", (d) => (
  <>
    {d && <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M7 9h4M13.5 9H17M7 12.5h7M7 16h10" />
  </>
));

export const JudeMailInboxIcon = createIcon("JudeMailInboxIcon", (d) => (
  <>
    {d && <path d="M4 13.5h4.2l1.6 2.5h4.4l1.6-2.5H20V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Z" fill="currentColor" fillOpacity="0.15" stroke="none" />}
    <path d="M4 13.5V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Z" />
    <path d="M4 13.5h4.2l1.6 2.5h4.4l1.6-2.5H20" />
  </>
));

export const JudeMobileResponsiveIcon = createIcon("JudeMobileResponsiveIcon", (d) => (
  <>
    {d && <rect x="13.5" y="9" width="7" height="11.5" rx="1.5" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <path d="M11 17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V7" />
    <rect x="13.5" y="9" width="7" height="11.5" rx="1.5" />
    <path d="M16.5 18h1" />
  </>
));

export const JudePackageBoxIcon = createIcon("JudePackageBoxIcon", (d) => (
  <>
    {d && <path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z" />
    <path d="M4.5 7.2 12 11.4l7.5-4.2M12 11.4V21M8.3 5.1l7.5 4.2" />
  </>
));

export const JudeQrScanIcon = createIcon("JudeQrScanIcon", (d) => (
  <>
    {d && <rect x="5" y="5" width="5" height="5" rx="1" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <rect x="4.5" y="4.5" width="5.5" height="5.5" rx="1" />
    <rect x="14" y="4.5" width="5.5" height="5.5" rx="1" />
    <rect x="4.5" y="14" width="5.5" height="5.5" rx="1" />
    <path d="M14 14h2v2h-2zM17.5 14h2M14 19.5h5.5M19.5 17v2.5" />
  </>
));

export const JudeRegexMatchIcon = createIcon("JudeRegexMatchIcon", (d) => (
  <>
    {d && <circle cx="7" cy="16.5" r="2.5" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <circle cx="7" cy="16.5" r="2.2" />
    <path d="M15.5 5v10M11.2 7.5l8.6 5M19.8 7.5l-8.6 5" />
  </>
));

export const JudeServerRackIcon = createIcon("JudeServerRackIcon", (d) => (
  <>
    {d && <rect x="3.5" y="4.5" width="17" height="6" rx="1.8" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3.5" y="4.5" width="17" height="6" rx="1.8" />
    <rect x="3.5" y="13.5" width="17" height="6" rx="1.8" />
    <path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6" />
  </>
));

export const JudeStorageBucketIcon = createIcon("JudeStorageBucketIcon", (d) => (
  <>
    {d && <path d="M5 7h14l-1.5 12a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8L5 7Z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <ellipse cx="12" cy="6.5" rx="7" ry="2.5" />
    <path d="M5 6.5 6.5 18.8a2 2 0 0 0 2 1.7h7a2 2 0 0 0 2-1.7L19 6.5" />
  </>
));

export const JudeWebhookHookIcon = createIcon("JudeWebhookHookIcon", (d) => (
  <>
    {d && <circle cx="12" cy="7" r="2.5" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <circle cx="12" cy="7" r="2.3" />
    <circle cx="6.5" cy="17" r="2.3" />
    <circle cx="17.5" cy="17" r="2.3" />
    <path d="M10.8 9.1 7.7 14.9M13.2 9.1l3.1 5.8M8.8 17h6.4" />
  </>
));

const RAW_JUDE_ICONS: JudeIconMeta[] = [
  // AI & Motion
  { slug: "orbit", name: "Orbit", componentName: "JudeOrbitIcon", category: "AI & Motion", tags: ["planet", "motion", "ring"], component: JudeOrbitIcon },
  { slug: "neural", name: "Neural", componentName: "JudeNeuralIcon", category: "AI & Motion", tags: ["ai", "nodes", "network"], component: JudeNeuralIcon },
  { slug: "beam", name: "Beam", componentName: "JudeBeamIcon", category: "AI & Motion", tags: ["border", "glow", "card"], component: JudeBeamIcon },
  { slug: "bot-visor", name: "Bot Visor", componentName: "JudeBotVisorIcon", category: "AI & Motion", tags: ["robot", "assistant", "avatar"], component: JudeBotVisorIcon },
  { slug: "wave-pulse", name: "Wave Pulse", componentName: "JudeWavePulseIcon", category: "AI & Motion", tags: ["voice", "audio", "sound"], component: JudeWavePulseIcon },
  { slug: "prompt", name: "Prompt", componentName: "JudePromptIcon", category: "AI & Motion", tags: ["chat", "input", "cli"], component: JudePromptIcon },
  { slug: "magic-wand", name: "Magic Wand", componentName: "JudeMagicWandIcon", category: "AI & Motion", tags: ["generate", "wand", "ai"], component: JudeMagicWandIcon },

  // Interface
  { slug: "bento", name: "Bento", componentName: "JudeBentoIcon", category: "Interface", tags: ["grid", "layout", "cards"], component: JudeBentoIcon },
  { slug: "inset-tray", name: "Inset Tray", componentName: "JudeInsetTrayIcon", category: "Interface", tags: ["surface", "frame", "panel"], component: JudeInsetTrayIcon },
  { slug: "dock", name: "Dock", componentName: "JudeDockIcon", category: "Interface", tags: ["floating", "nav", "bar"], component: JudeDockIcon },
  { slug: "stack-deck", name: "Stack Deck", componentName: "JudeStackDeckIcon", category: "Interface", tags: ["cards", "layers", "deck"], component: JudeStackDeckIcon },
  { slug: "command-key", name: "Command Key", componentName: "JudeCommandKeyIcon", category: "Interface", tags: ["shortcut", "cmd", "keyboard"], component: JudeCommandKeyIcon },
  { slug: "theme-prism", name: "Theme Prism", componentName: "JudeThemePrismIcon", category: "Interface", tags: ["dark", "light", "contrast"], component: JudeThemePrismIcon },
  { slug: "slider-pill", name: "Slider Pill", componentName: "JudeSliderPillIcon", category: "Interface", tags: ["switch", "toggle", "control"], component: JudeSliderPillIcon },
  { slug: "focus-ring", name: "Focus Ring", componentName: "JudeFocusRingIcon", category: "Interface", tags: ["a11y", "target", "frame"], component: JudeFocusRingIcon },

  // Dev & Registry
  { slug: "terminal-box", name: "Terminal Box", componentName: "JudeTerminalBoxIcon", category: "Dev & Registry", tags: ["cli", "shell", "code"], component: JudeTerminalBoxIcon },
  { slug: "package-cube", name: "Package Cube", componentName: "JudePackageCubeIcon", category: "Dev & Registry", tags: ["registry", "npm", "module"], component: JudePackageCubeIcon },
  { slug: "branch-flow", name: "Branch Flow", componentName: "JudeBranchFlowIcon", category: "Dev & Registry", tags: ["git", "version", "merge"], component: JudeBranchFlowIcon },
  { slug: "code-brackets", name: "Code Brackets", componentName: "JudeCodeBracketsIcon", category: "Dev & Registry", tags: ["tsx", "source", "dev"], component: JudeCodeBracketsIcon },
  { slug: "api-node", name: "API Node", componentName: "JudeApiNodeIcon", category: "Dev & Registry", tags: ["endpoint", "server", "hub"], component: JudeApiNodeIcon },
  { slug: "shield-key", name: "Shield Key", componentName: "JudeShieldKeyIcon", category: "Dev & Registry", tags: ["auth", "license", "security"], component: JudeShieldKeyIcon },
  { slug: "webhook-bolt", name: "Webhook Bolt", componentName: "JudeWebhookBoltIcon", category: "Dev & Registry", tags: ["event", "trigger", "fast"], component: JudeWebhookBoltIcon },
  { slug: "database-stack", name: "Database Stack", componentName: "JudeDatabaseStackIcon", category: "Dev & Registry", tags: ["postgres", "storage", "sql"], component: JudeDatabaseStackIcon },

  // Product
  { slug: "crown-pro", name: "Crown Pro", componentName: "JudeCrownProIcon", category: "Product", tags: ["premium", "pro", "tier"], component: JudeCrownProIcon },
  { slug: "rocket-launch", name: "Rocket Launch", componentName: "JudeRocketLaunchIcon", category: "Product", tags: ["deploy", "ship", "release"], component: JudeRocketLaunchIcon },
  { slug: "chart-peak", name: "Chart Peak", componentName: "JudeChartPeakIcon", category: "Product", tags: ["analytics", "revenue", "growth"], component: JudeChartPeakIcon },
  { slug: "credit-card", name: "Credit Card", componentName: "JudeCreditCardIcon", category: "Product", tags: ["billing", "checkout", "pay"], component: JudeCreditCardIcon },
  { slug: "lightning-fast", name: "Lightning Fast", componentName: "JudeLightningFastIcon", category: "Product", tags: ["speed", "perf", "60fps"], component: JudeLightningFastIcon },
  { slug: "globe-edge", name: "Globe Edge", componentName: "JudeGlobeEdgeIcon", category: "Product", tags: ["cdn", "global", "web"], component: JudeGlobeEdgeIcon },
  { slug: "badge-verified", name: "Badge Verified", componentName: "JudeBadgeVerifiedIcon", category: "Product", tags: ["check", "trust", "valid"], component: JudeBadgeVerifiedIcon },
  { slug: "compass-north", name: "Compass North", componentName: "JudeCompassNorthIcon", category: "Product", tags: ["explore", "guide", "docs"], component: JudeCompassNorthIcon },

  // Web & UI Essentials
  { slug: "search", name: "Search", componentName: "JudeSearchIcon", category: "Web & UI", tags: ["find", "magnifier", "query"], component: JudeSearchIcon },
  { slug: "bell", name: "Bell", componentName: "JudeBellIcon", category: "Web & UI", tags: ["notification", "alert", "ping"], component: JudeBellIcon },
  { slug: "user", name: "User", componentName: "JudeUserIcon", category: "Web & UI", tags: ["account", "profile", "member"], component: JudeUserIcon },
  { slug: "settings-gear", name: "Settings Gear", componentName: "JudeSettingsGearIcon", category: "Web & UI", tags: ["config", "preferences", "gear"], component: JudeSettingsGearIcon },
  { slug: "mail", name: "Mail", componentName: "JudeMailIcon", category: "Web & UI", tags: ["email", "inbox", "message"], component: JudeMailIcon },
  { slug: "lock-key", name: "Lock Key", componentName: "JudeLockKeyIcon", category: "Web & UI", tags: ["auth", "private", "secure"], component: JudeLockKeyIcon },
  { slug: "eye-view", name: "Eye View", componentName: "JudeEyeViewIcon", category: "Web & UI", tags: ["preview", "visible", "watch"], component: JudeEyeViewIcon },
  { slug: "upload-cloud", name: "Upload Cloud", componentName: "JudeUploadCloudIcon", category: "Web & UI", tags: ["upload", "file", "cloud"], component: JudeUploadCloudIcon },
  { slug: "download-cloud", name: "Download Cloud", componentName: "JudeDownloadCloudIcon", category: "Web & UI", tags: ["download", "export", "cloud"], component: JudeDownloadCloudIcon },
  { slug: "trash-bin", name: "Trash Bin", componentName: "JudeTrashBinIcon", category: "Web & UI", tags: ["delete", "remove", "archive"], component: JudeTrashBinIcon },
  { slug: "copy-layers", name: "Copy Layers", componentName: "JudeCopyLayersIcon", category: "Web & UI", tags: ["clipboard", "duplicate", "copy"], component: JudeCopyLayersIcon },
  { slug: "external-link", name: "External Link", componentName: "JudeExternalLinkIcon", category: "Web & UI", tags: ["open", "url", "redirect"], component: JudeExternalLinkIcon },
  { slug: "api-endpoint", name: "API Endpoint", componentName: "JudeApiEndpointIcon", category: "Dev & Registry", tags: ["rest", "api", "http", "backend"], component: JudeApiEndpointIcon },
  { slug: "auth-passkey", name: "Auth Passkey", componentName: "JudeAuthPasskeyIcon", category: "Web & UI", tags: ["passkey", "webauthn", "login", "auth"], component: JudeAuthPasskeyIcon },
  { slug: "branch-merge", name: "Branch Merge", componentName: "JudeBranchMergeIcon", category: "Dev & Registry", tags: ["git", "pr", "merge", "vcs"], component: JudeBranchMergeIcon },
  { slug: "cache-bolt", name: "Cache Bolt", componentName: "JudeCacheBoltIcon", category: "Dev & Registry", tags: ["redis", "cache", "edge", "kv"], component: JudeCacheBoltIcon },
  { slug: "calendar-clock", name: "Calendar Clock", componentName: "JudeCalendarClockIcon", category: "Web & UI", tags: ["cron", "schedule", "timer", "date"], component: JudeCalendarClockIcon },
  { slug: "cloud-deploy", name: "Cloud Deploy", componentName: "JudeCloudDeployIcon", category: "Dev & Registry", tags: ["deploy", "cloud", "ci", "cd"], component: JudeCloudDeployIcon },
  { slug: "container-cube", name: "Container Cube", componentName: "JudeContainerCubeIcon", category: "Dev & Registry", tags: ["docker", "container", "k8s", "runtime"], component: JudeContainerCubeIcon },
  { slug: "cookie-shield", name: "Cookie Shield", componentName: "JudeCookieShieldIcon", category: "Web & UI", tags: ["privacy", "gdpr", "security", "verified"], component: JudeCookieShieldIcon },
  { slug: "diff-split", name: "Diff Split", componentName: "JudeDiffSplitIcon", category: "Dev & Registry", tags: ["diff", "compare", "review", "code"], component: JudeDiffSplitIcon },
  { slug: "domain-globe", name: "Domain Globe", componentName: "JudeDomainGlobeIcon", category: "Web & UI", tags: ["dns", "domain", "web", "url"], component: JudeDomainGlobeIcon },
  { slug: "env-secret", name: "Env Secret", componentName: "JudeEnvSecretIcon", category: "Dev & Registry", tags: ["env", "secrets", "vault", "keys"], component: JudeEnvSecretIcon },
  { slug: "file-json", name: "File JSON", componentName: "JudeFileJsonIcon", category: "Dev & Registry", tags: ["json", "config", "manifest", "file"], component: JudeFileJsonIcon },
  { slug: "filter-funnel", name: "Filter Funnel", componentName: "JudeFilterFunnelIcon", category: "Web & UI", tags: ["filter", "query", "table", "sort"], component: JudeFilterFunnelIcon },
  { slug: "graphql-node", name: "GraphQL Node", componentName: "JudeGraphQlNodeIcon", category: "Dev & Registry", tags: ["graphql", "schema", "api", "query"], component: JudeGraphQlNodeIcon },
  { slug: "keyboard-shortcut", name: "Keyboard Shortcut", componentName: "JudeKeyboardShortcutIcon", category: "Web & UI", tags: ["hotkeys", "keyboard", "cmd", "a11y"], component: JudeKeyboardShortcutIcon },
  { slug: "layout-sidebar", name: "Layout Sidebar", componentName: "JudeLayoutSidebarIcon", category: "Interface", tags: ["sidebar", "shell", "dashboard", "nav"], component: JudeLayoutSidebarIcon },
  { slug: "log-stream", name: "Log Stream", componentName: "JudeLogStreamIcon", category: "Dev & Registry", tags: ["logs", "observability", "telemetry", "debug"], component: JudeLogStreamIcon },
  { slug: "mail-inbox", name: "Mail Inbox", componentName: "JudeMailInboxIcon", category: "Web & UI", tags: ["inbox", "email", "notifications", "messages"], component: JudeMailInboxIcon },
  { slug: "mobile-responsive", name: "Mobile Responsive", componentName: "JudeMobileResponsiveIcon", category: "Interface", tags: ["responsive", "mobile", "viewport", "breakpoints"], component: JudeMobileResponsiveIcon },
  { slug: "package-box", name: "Package Box", componentName: "JudePackageBoxIcon", category: "Dev & Registry", tags: ["npm", "pnpm", "package", "bundle"], component: JudePackageBoxIcon },
  { slug: "qr-scan", name: "QR Scan", componentName: "JudeQrScanIcon", category: "Web & UI", tags: ["qr", "2fa", "totp", "scan"], component: JudeQrScanIcon },
  { slug: "regex-match", name: "Regex Match", componentName: "JudeRegexMatchIcon", category: "Dev & Registry", tags: ["regex", "pattern", "search", "parse"], component: JudeRegexMatchIcon },
  { slug: "server-rack", name: "Server Rack", componentName: "JudeServerRackIcon", category: "Dev & Registry", tags: ["server", "compute", "infra", "hosting"], component: JudeServerRackIcon },
  { slug: "storage-bucket", name: "Storage Bucket", componentName: "JudeStorageBucketIcon", category: "Dev & Registry", tags: ["s3", "bucket", "blob", "storage"], component: JudeStorageBucketIcon },
  { slug: "webhook-hook", name: "Webhook Hook", componentName: "JudeWebhookHookIcon", category: "Dev & Registry", tags: ["webhook", "events", "callback", "stripe"], component: JudeWebhookHookIcon },

  // Crypto & Web3
  { slug: "wallet", name: "Wallet", componentName: "JudeWalletIcon", category: "Crypto & Web3", tags: ["web3", "crypto", "connect", "balance"], component: JudeWalletIcon },
  { slug: "token-coin", name: "Token Coin", componentName: "JudeTokenCoinIcon", category: "Crypto & Web3", tags: ["eth", "token", "asset", "coin"], component: JudeTokenCoinIcon },
  { slug: "swap-arrows", name: "Swap Arrows", componentName: "JudeSwapArrowsIcon", category: "Crypto & Web3", tags: ["dex", "trade", "exchange", "swap"], component: JudeSwapArrowsIcon },
  { slug: "chain-link", name: "Chain Link", componentName: "JudeChainLinkIcon", category: "Crypto & Web3", tags: ["onchain", "blockchain", "network"], component: JudeChainLinkIcon },
  { slug: "block-cube", name: "Block Cube", componentName: "JudeBlockCubeIcon", category: "Crypto & Web3", tags: ["block", "ledger", "hash", "web3"], component: JudeBlockCubeIcon },
  { slug: "vault-safe", name: "Vault Safe", componentName: "JudeVaultSafeIcon", category: "Crypto & Web3", tags: ["treasury", "multisig", "vault", "defi"], component: JudeVaultSafeIcon },
  { slug: "gas-pump", name: "Gas Pump", componentName: "JudeGasPumpIcon", category: "Crypto & Web3", tags: ["gwei", "fee", "gas", "tx"], component: JudeGasPumpIcon },
  { slug: "bridge-arc", name: "Bridge Arc", componentName: "JudeBridgeArcIcon", category: "Crypto & Web3", tags: ["crosschain", "l2", "bridge", "rollup"], component: JudeBridgeArcIcon },
  { slug: "candles-chart", name: "Candles Chart", componentName: "JudeCandlesChartIcon", category: "Crypto & Web3", tags: ["trading", "ohlc", "market", "dex"], component: JudeCandlesChartIcon },
  { slug: "key-seed", name: "Key Seed", componentName: "JudeKeySeedIcon", category: "Crypto & Web3", tags: ["private-key", "seed", "signer"], component: JudeKeySeedIcon },
  { slug: "nft-diamond", name: "NFT Diamond", componentName: "JudeNftDiamondIcon", category: "Crypto & Web3", tags: ["nft", "collectible", "mint", "gem"], component: JudeNftDiamondIcon },
  { slug: "stake-flame", name: "Stake Flame", componentName: "JudeStakeFlameIcon", category: "Crypto & Web3", tags: ["staking", "yield", "apy", "burn"], component: JudeStakeFlameIcon },

  // Brands (Real Official Colors)
  { slug: "apple", name: "Apple", componentName: "JudeAppleBrandIcon", category: "Brands", tags: ["brand", "ios", "macos", "tech"], component: JudeAppleBrandIcon, isBrand: true, brandColor: "#A3AAAE" },
  { slug: "claude", name: "Claude", componentName: "JudeClaudeBrandIcon", category: "Brands", tags: ["brand", "ai", "llm", "anthropic"], component: JudeClaudeBrandIcon, isBrand: true, brandColor: "#D97757" },
  { slug: "cloudflare", name: "Cloudflare", componentName: "JudeCloudflareBrandIcon", category: "Brands", tags: ["brand", "cdn", "edge", "workers"], component: JudeCloudflareBrandIcon, isBrand: true, brandColor: "#F38020" },
  { slug: "discord", name: "Discord", componentName: "JudeDiscordBrandIcon", category: "Brands", tags: ["brand", "chat", "community", "social"], component: JudeDiscordBrandIcon, isBrand: true, brandColor: "#5865F2" },
  { slug: "docker", name: "Docker", componentName: "JudeDockerBrandIcon", category: "Brands", tags: ["brand", "container", "devops", "cloud"], component: JudeDockerBrandIcon, isBrand: true, brandColor: "#2496ED" },
  { slug: "drizzle", name: "Drizzle ORM", componentName: "JudeDrizzleBrandIcon", category: "Brands", tags: ["brand", "orm", "sql", "database"], component: JudeDrizzleBrandIcon, isBrand: true, brandColor: "#C5F74F" },
  { slug: "figma", name: "Figma", componentName: "JudeFigmaBrandIcon", category: "Brands", tags: ["brand", "design", "ui", "prototype"], component: JudeFigmaBrandIcon, isBrand: true, brandColor: "#F24E1E" },
  { slug: "github", name: "GitHub", componentName: "JudeGitHubBrandIcon", category: "Brands", tags: ["brand", "git", "code", "repo"], component: JudeGitHubBrandIcon, isBrand: true, brandColor: "#181717" },
  { slug: "google", name: "Google", componentName: "JudeGoogleBrandIcon", category: "Brands", tags: ["brand", "search", "cloud", "oauth"], component: JudeGoogleBrandIcon, isBrand: true, brandColor: "#4285F4" },
  { slug: "instagram", name: "Instagram", componentName: "JudeInstagramBrandIcon", category: "Brands", tags: ["brand", "social", "photo", "media"], component: JudeInstagramBrandIcon, isBrand: true, brandColor: "#E1306C" },
  { slug: "linear", name: "Linear", componentName: "JudeLinearBrandIcon", category: "Brands", tags: ["brand", "issues", "roadmap", "product"], component: JudeLinearBrandIcon, isBrand: true, brandColor: "#5E6AD2" },
  { slug: "linkedin", name: "LinkedIn", componentName: "JudeLinkedInBrandIcon", category: "Brands", tags: ["brand", "social", "network", "career"], component: JudeLinkedInBrandIcon, isBrand: true, brandColor: "#0A66C2" },
  { slug: "metamask", name: "MetaMask", componentName: "JudeMetaMaskBrandIcon", category: "Brands", tags: ["brand", "wallet", "web3", "eth"], component: JudeMetaMaskBrandIcon, isBrand: true, brandColor: "#F6851B" },
  { slug: "motion", name: "Motion", componentName: "JudeMotionBrandIcon", category: "Brands", tags: ["brand", "animation", "spring", "react"], component: JudeMotionBrandIcon, isBrand: true, brandColor: "#FFF312" },
  { slug: "nextjs", name: "Next.js", componentName: "JudeNextjsBrandIcon", category: "Brands", tags: ["brand", "react", "framework", "web"], component: JudeNextjsBrandIcon, isBrand: true, brandColor: "#111111" },
  { slug: "openai", name: "OpenAI", componentName: "JudeOpenAIBrandIcon", category: "Brands", tags: ["brand", "ai", "gpt", "llm"], component: JudeOpenAIBrandIcon, isBrand: true, brandColor: "#10A37F" },
  { slug: "postgres", name: "PostgreSQL", componentName: "JudePostgresBrandIcon", category: "Brands", tags: ["brand", "sql", "database", "postgres"], component: JudePostgresBrandIcon, isBrand: true, brandColor: "#336791" },
  { slug: "react", name: "React", componentName: "JudeReactBrandIcon", category: "Brands", tags: ["brand", "ui", "frontend", "library"], component: JudeReactBrandIcon, isBrand: true, brandColor: "#61DAFB" },
  { slug: "slack", name: "Slack", componentName: "JudeSlackBrandIcon", category: "Brands", tags: ["brand", "chat", "team", "workspace"], component: JudeSlackBrandIcon, isBrand: true, brandColor: "#36C5F0" },
  { slug: "spotify", name: "Spotify", componentName: "JudeSpotifyBrandIcon", category: "Brands", tags: ["brand", "music", "audio", "stream"], component: JudeSpotifyBrandIcon, isBrand: true, brandColor: "#1DB954" },
  { slug: "stripe", name: "Stripe", componentName: "JudeStripeBrandIcon", category: "Brands", tags: ["brand", "payments", "billing", "saas"], component: JudeStripeBrandIcon, isBrand: true, brandColor: "#635BFF" },
  { slug: "supabase", name: "Supabase", componentName: "JudeSupabaseBrandIcon", category: "Brands", tags: ["brand", "postgres", "auth", "backend"], component: JudeSupabaseBrandIcon, isBrand: true, brandColor: "#3ECF8E" },
  { slug: "tailwindcss", name: "Tailwind CSS", componentName: "JudeTailwindBrandIcon", category: "Brands", tags: ["brand", "css", "styling", "ui"], component: JudeTailwindBrandIcon, isBrand: true, brandColor: "#06B6D4" },
  { slug: "typescript", name: "TypeScript", componentName: "JudeTypeScriptBrandIcon", category: "Brands", tags: ["brand", "ts", "javascript", "types"], component: JudeTypeScriptBrandIcon, isBrand: true, brandColor: "#3178C6" },
  { slug: "vercel", name: "Vercel", componentName: "JudeVercelBrandIcon", category: "Brands", tags: ["brand", "deploy", "hosting", "edge"], component: JudeVercelBrandIcon, isBrand: true, brandColor: "#000000" },
  { slug: "x", name: "X", componentName: "JudeXBrandIcon", category: "Brands", tags: ["brand", "twitter", "social", "post"], component: JudeXBrandIcon, isBrand: true, brandColor: "#000000" },
  { slug: "youtube", name: "YouTube", componentName: "JudeYouTubeBrandIcon", category: "Brands", tags: ["brand", "video", "media", "stream"], component: JudeYouTubeBrandIcon, isBrand: true, brandColor: "#FF0000" },

  // Blockchains (33 Real-Color Networks)
  { slug: "aptos", name: "Aptos", componentName: "JudeAptosChainIcon", category: "Blockchains", tags: ["blockchain", "apt", "move", "l1"], component: JudeAptosChainIcon, isBrand: true, brandColor: "#111111" },
  { slug: "arbitrum", name: "Arbitrum", componentName: "JudeArbitrumChainIcon", category: "Blockchains", tags: ["blockchain", "arb", "l2", "ethereum"], component: JudeArbitrumChainIcon, isBrand: true, brandColor: "#28A0F0" },
  { slug: "avalanche", name: "Avalanche", componentName: "JudeAvalancheChainIcon", category: "Blockchains", tags: ["blockchain", "avax", "l1", "evm"], component: JudeAvalancheChainIcon, isBrand: true, brandColor: "#E84142" },
  { slug: "base", name: "Base", componentName: "JudeBaseChainIcon", category: "Blockchains", tags: ["blockchain", "base", "l2", "coinbase"], component: JudeBaseChainIcon, isBrand: true, brandColor: "#0052FF" },
  { slug: "berachain", name: "Berachain", componentName: "JudeBerachainIcon", category: "Blockchains", tags: ["blockchain", "bera", "l1", "defi"], component: JudeBerachainIcon, isBrand: true, brandColor: "#F59E0B" },
  { slug: "bitcoin", name: "Bitcoin", componentName: "JudeBitcoinBrandIcon", category: "Blockchains", tags: ["blockchain", "btc", "crypto", "l1"], component: JudeBitcoinBrandIcon, isBrand: true, brandColor: "#F7931A" },
  { slug: "blast", name: "Blast", componentName: "JudeBlastChainIcon", category: "Blockchains", tags: ["blockchain", "blast", "l2", "yield"], component: JudeBlastChainIcon, isBrand: true, brandColor: "#FCFC03" },
  { slug: "bnb-chain", name: "BNB Chain", componentName: "JudeBnbChainIcon", category: "Blockchains", tags: ["blockchain", "bnb", "bsc", "evm"], component: JudeBnbChainIcon, isBrand: true, brandColor: "#F0B90B" },
  { slug: "cardano", name: "Cardano", componentName: "JudeCardanoChainIcon", category: "Blockchains", tags: ["blockchain", "ada", "l1", "pos"], component: JudeCardanoChainIcon, isBrand: true, brandColor: "#0033AD" },
  { slug: "celestia", name: "Celestia", componentName: "JudeCelestiaChainIcon", category: "Blockchains", tags: ["blockchain", "tia", "modular", "da"], component: JudeCelestiaChainIcon, isBrand: true, brandColor: "#7B2BF9" },
  { slug: "chainlink-network", name: "Chainlink", componentName: "JudeChainlinkChainIcon", category: "Blockchains", tags: ["blockchain", "link", "oracle", "ccip"], component: JudeChainlinkChainIcon, isBrand: true, brandColor: "#375BD2" },
  { slug: "cosmos", name: "Cosmos", componentName: "JudeCosmosChainIcon", category: "Blockchains", tags: ["blockchain", "atom", "ibc", "l0"], component: JudeCosmosChainIcon, isBrand: true, brandColor: "#2E3148" },
  { slug: "cronos", name: "Cronos", componentName: "JudeCronosChainIcon", category: "Blockchains", tags: ["blockchain", "cro", "evm", "chain"], component: JudeCronosChainIcon, isBrand: true, brandColor: "#002D74" },
  { slug: "ethereum", name: "Ethereum", componentName: "JudeEthereumBrandIcon", category: "Blockchains", tags: ["blockchain", "eth", "l1", "evm"], component: JudeEthereumBrandIcon, isBrand: true, brandColor: "#627EEA" },
  { slug: "fantom", name: "Fantom", componentName: "JudeFantomChainIcon", category: "Blockchains", tags: ["blockchain", "ftm", "sonic", "evm"], component: JudeFantomChainIcon, isBrand: true, brandColor: "#1969FF" },
  { slug: "gnosis", name: "Gnosis", componentName: "JudeGnosisChainIcon", category: "Blockchains", tags: ["blockchain", "gno", "xdai", "evm"], component: JudeGnosisChainIcon, isBrand: true, brandColor: "#04795B" },
  { slug: "hedera", name: "Hedera", componentName: "JudeHederaChainIcon", category: "Blockchains", tags: ["blockchain", "hbar", "hashgraph", "l1"], component: JudeHederaChainIcon, isBrand: true, brandColor: "#111111" },
  { slug: "hyperliquid", name: "Hyperliquid", componentName: "JudeHyperliquidChainIcon", category: "Blockchains", tags: ["blockchain", "hype", "perp", "l1"], component: JudeHyperliquidChainIcon, isBrand: true, brandColor: "#97FCE4" },
  { slug: "linea", name: "Linea", componentName: "JudeLineaChainIcon", category: "Blockchains", tags: ["blockchain", "linea", "zkevm", "l2"], component: JudeLineaChainIcon, isBrand: true, brandColor: "#61DFFF" },
  { slug: "mantle", name: "Mantle", componentName: "JudeMantleChainIcon", category: "Blockchains", tags: ["blockchain", "mnt", "l2", "modular"], component: JudeMantleChainIcon, isBrand: true, brandColor: "#65B3AE" },
  { slug: "monad", name: "Monad", componentName: "JudeMonadChainIcon", category: "Blockchains", tags: ["blockchain", "mon", "parallel", "evm"], component: JudeMonadChainIcon, isBrand: true, brandColor: "#836EF9" },
  { slug: "near", name: "NEAR", componentName: "JudeNearChainIcon", category: "Blockchains", tags: ["blockchain", "near", "l1", "sharded"], component: JudeNearChainIcon, isBrand: true, brandColor: "#00EC97" },
  { slug: "optimism", name: "Optimism", componentName: "JudeOptimismChainIcon", category: "Blockchains", tags: ["blockchain", "op", "superchain", "l2"], component: JudeOptimismChainIcon, isBrand: true, brandColor: "#FF0420" },
  { slug: "polkadot", name: "Polkadot", componentName: "JudePolkadotChainIcon", category: "Blockchains", tags: ["blockchain", "dot", "parachain", "l0"], component: JudePolkadotChainIcon, isBrand: true, brandColor: "#E6007A" },
  { slug: "polygon", name: "Polygon", componentName: "JudePolygonChainIcon", category: "Blockchains", tags: ["blockchain", "pol", "matic", "evm"], component: JudePolygonChainIcon, isBrand: true, brandColor: "#8247E5" },
  { slug: "scroll", name: "Scroll", componentName: "JudeScrollChainIcon", category: "Blockchains", tags: ["blockchain", "scr", "zkevm", "l2"], component: JudeScrollChainIcon, isBrand: true, brandColor: "#FFEEDA" },
  { slug: "sei", name: "Sei", componentName: "JudeSeiChainIcon", category: "Blockchains", tags: ["blockchain", "sei", "parallel", "l1"], component: JudeSeiChainIcon, isBrand: true, brandColor: "#9B1C1C" },
  { slug: "solana", name: "Solana", componentName: "JudeSolanaBrandIcon", category: "Blockchains", tags: ["blockchain", "sol", "l1", "svm"], component: JudeSolanaBrandIcon, isBrand: true, brandColor: "#9945FF" },
  { slug: "starknet", name: "Starknet", componentName: "JudeStarknetChainIcon", category: "Blockchains", tags: ["blockchain", "strk", "zk", "cairo"], component: JudeStarknetChainIcon, isBrand: true, brandColor: "#29296E" },
  { slug: "sui", name: "Sui", componentName: "JudeSuiChainIcon", category: "Blockchains", tags: ["blockchain", "sui", "move", "l1"], component: JudeSuiChainIcon, isBrand: true, brandColor: "#4DA2FF" },
  { slug: "ton", name: "TON", componentName: "JudeTonChainIcon", category: "Blockchains", tags: ["blockchain", "ton", "telegram", "l1"], component: JudeTonChainIcon, isBrand: true, brandColor: "#0098EA" },
  { slug: "tron", name: "TRON", componentName: "JudeTronChainIcon", category: "Blockchains", tags: ["blockchain", "trx", "usdt", "l1"], component: JudeTronChainIcon, isBrand: true, brandColor: "#FF0013" },
  { slug: "zksync", name: "zkSync", componentName: "JudeZkSyncChainIcon", category: "Blockchains", tags: ["blockchain", "zk", "rollup", "l2"], component: JudeZkSyncChainIcon, isBrand: true, brandColor: "#1E69FF" },
];

export const JUDE_ICON_REGISTRY: JudeIconMeta[] = [...RAW_JUDE_ICONS].sort((a, b) =>
  a.name.localeCompare(b.name)
);
