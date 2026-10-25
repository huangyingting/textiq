"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, Users, Palette, LogIn, UserPlus } from "lucide-react";

import {
  SHELL_NAV_ITEM_CHROME,
  type ShellChromeVariant,
} from "@/lib/app-shell/chrome";
import type { ShellNavItem } from "@/lib/app-shell/navigation";

const NAV_ICONS = {
  documents: FileText,
  workspaces: Users,
  brands: Palette,
  login: LogIn,
  signup: UserPlus,
};
function classNameForNavItem(
  item: ShellNavItem,
  variant: ShellChromeVariant,
): string {
  const chrome = SHELL_NAV_ITEM_CHROME[variant];
  return item.emphasis === "primary" ? chrome.primary : chrome.default;
}

export function ShellNavLinks({
  items,
  variant,
}: {
  items: ShellNavItem[];
  variant: ShellChromeVariant;
}) {
  const pathname = usePathname();
  return (
    <>
      {items.map((item) => {
        const Icon = NAV_ICONS[item.id];
        const active =
          item.href === "/app"
            ? pathname === item.href
            : pathname === item.href || pathname?.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.id}
            href={item.href}
            className={classNameForNavItem(item, variant)}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
            title={item.label}
          >
            <Icon
              size={16}
              aria-hidden="true"
              className="ds-nav-icon hidden shrink-0"
            />
            <span className="ds-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </>
  );
}
