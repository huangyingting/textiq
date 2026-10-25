import Link from "next/link";

import { cx, FOCUS_RING } from "@/components/ui/tokens";

export function NotFoundFallback() {
  return (
    <main aria-labelledby="not-found-title" className="ds-auth-page">
      <div className="ds-auth-panel">
        <p className="font-mono text-xs font-medium tabular-nums text-ds-text-muted">
          404
        </p>
        <div className="flex flex-col gap-2">
          <h1 id="not-found-title" className="ds-page-title">
            Page not found
          </h1>
          <p className="text-sm leading-6 text-ds-text-secondary">
            The page you’re looking for doesn’t exist or may have been moved.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className={cx(
              "ds-control inline-flex min-h-8 items-center justify-center rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover",
              FOCUS_RING,
            )}
          >
            Go home
          </Link>
          <Link
            href="/app"
            className={cx(
              "ds-control inline-flex min-h-8 items-center justify-center rounded-ds-sm px-3 text-xs font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary",
              FOCUS_RING,
            )}
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
