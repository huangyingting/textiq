import Link from "next/link";

import {
  MobileNavMenu,
  MobileNavNonClosing,
} from "@/components/mobile-nav-menu";
import { ShellNavLinks } from "@/components/shell-nav-links";
import {
  ShellCreditsSlot,
  ShellKeyboardShortcutsSlot,
  ShellLanguageSwitcherSlot,
  ShellUserMenuSlot,
} from "@/components/shell-utility-slots";
import { ThemeModeButton } from "@/components/theme-mode-button";
import type { ShellAction } from "@/lib/app-shell/chrome";
import type { AppShellViewModel } from "@/lib/app-shell/view-model";

export function SiteHeaderView({
  viewModel,
}: {
  viewModel: AppShellViewModel;
}) {
  const {
    auth,
    brandLabel,
    displayIdentity,
    enabledUtilities,
    navItems,
    planCreditSummary,
  } = viewModel;
  const languageAction: ShellAction = {
    id: "language",
    auth: "all",
    slot: (
      <ShellLanguageSwitcherSlot enabled={enabledUtilities.languageSwitcher} />
    ),
  };
  const desktopShortcutAction: ShellAction = {
    id: "keyboard-shortcuts",
    auth: "authenticated",
    closeDrawerOnClick: false,
    slot: (
      <ShellKeyboardShortcutsSlot
        enabled={enabledUtilities.keyboardShortcuts}
      />
    ),
  };
  const mobileShortcutAction: ShellAction = {
    id: "keyboard-shortcuts",
    auth: "authenticated",
    closeDrawerOnClick: false,
    slot: (
      <ShellKeyboardShortcutsSlot
        enabled={enabledUtilities.keyboardShortcuts}
        listenForGlobalShortcut={false}
      />
    ),
  };
  const userAction: ShellAction = {
    id: "user-menu",
    auth: "authenticated",
    slot: (
      <ShellUserMenuSlot
        enabled={enabledUtilities.userMenu}
        identity={displayIdentity}
      />
    ),
  };

  return (
    <header className="ds-site-header relative z-header flex min-h-12 w-full items-center justify-between gap-2 border-b border-ds-border-subtle bg-ds-surface-base px-3 py-1.5 sm:px-4">
      <Link
        href="/"
        className="ds-shell-brand shrink-0 rounded-ds-sm text-base font-semibold tracking-tight text-ds-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
      >
        {brandLabel}
      </Link>

      <nav
        aria-label="Main navigation"
        className="ds-shell-desktop hidden items-center gap-2 md:flex"
      >
        {auth.isAuthenticated ? (
          <>
            <div className="ds-shell-links flex items-center gap-1">
              <ShellNavLinks items={navItems} variant="desktop" />
            </div>
            <div className="ds-shell-utilities flex items-center gap-1">
              <ShellCreditsSlot
                enabled={enabledUtilities.credits}
                summary={planCreditSummary}
                variant="desktop"
              />
              {desktopShortcutAction.slot}
              <ThemeModeButton variant="desktop" />
              {languageAction.slot}
              {userAction.slot}
            </div>
          </>
        ) : (
          <>
            <ThemeModeButton variant="desktop" />
            {languageAction.slot}
            <ShellNavLinks items={navItems} variant="desktop" />
          </>
        )}
      </nav>

      <div className="flex items-center gap-1 md:hidden">
        {auth.isAuthenticated ? (
          <>
            {userAction.slot}

            <MobileNavMenu>
              <ShellNavLinks items={navItems} variant="mobileDrawer" />
              <ShellCreditsSlot
                enabled={enabledUtilities.credits}
                summary={planCreditSummary}
                variant="mobileDrawer"
              />

              <div className="my-2 border-t border-ds-border-strong" />

              <MobileNavNonClosing className="flex flex-col gap-0.5">
                <ThemeModeButton variant="mobileDrawer" />
                {languageAction.slot}
                {mobileShortcutAction.slot}
              </MobileNavNonClosing>
            </MobileNavMenu>
          </>
        ) : (
          <>
            <ThemeModeButton variant="mobileInline" />
            {languageAction.slot}
            <ShellNavLinks items={navItems} variant="mobileInline" />
          </>
        )}
      </div>
    </header>
  );
}
