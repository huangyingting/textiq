import type { ReactNode } from "react";

import type { ShellNavItem } from "./navigation";

export type ShellChromeVariant = "desktop" | "mobileDrawer" | "mobileInline";

export type ShellAction = {
  id: string;
  slot: ReactNode;
  auth: "authenticated" | "guest" | "all";
  closeDrawerOnClick?: boolean;
};

export type ShellNavGroup = {
  id: string;
  items: ShellNavItem[];
  variant: ShellChromeVariant;
};

export const SHELL_NAV_ITEM_CHROME: Record<
  ShellChromeVariant,
  { default: string; primary: string }
> = {
  desktop: {
    default:
      "ds-control flex min-h-8 items-center justify-center gap-2 rounded-ds-sm px-3 text-xs font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary aria-[current=page]:bg-ds-state-selected aria-[current=page]:text-ds-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
    primary:
      "ds-control flex min-h-8 items-center justify-center gap-2 rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
  },
  mobileDrawer: {
    default:
      "ds-control flex min-h-11 items-center gap-2 rounded-ds-sm px-3 text-sm font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary aria-[current=page]:bg-ds-state-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
    primary:
      "ds-control flex min-h-11 items-center gap-2 rounded-ds-sm px-3 text-sm font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
  },
  mobileInline: {
    default:
      "ds-control flex min-h-8 items-center justify-center gap-1.5 rounded-ds-sm px-2.5 text-xs font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
    primary:
      "ds-control flex min-h-8 items-center justify-center gap-1.5 rounded-ds-sm bg-ds-accent px-2.5 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring",
  },
};
