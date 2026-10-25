"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { cx, FOCUS_RING } from "@/components/ui/tokens";

/**
 * App Router error boundary. Wraps every route segment below the root layout in
 * a React error boundary and renders this fallback when a runtime error is
 * thrown. Must be a Client Component.
 *
 * `reset()` clears the error state and re-renders the segment's children, which
 * is the "Try again" recovery action. The route-owned application frame stays
 * outside this boundary.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main aria-labelledby="error-title" className="ds-auth-page">
      <div className="ds-auth-panel">
        <TriangleAlert
          aria-hidden="true"
          className="h-5 w-5 text-ds-text-muted"
        />
        <div className="flex flex-col gap-2">
          <h1 id="error-title" className="ds-page-title">
            Something went wrong
          </h1>
          <p className="text-sm leading-6 text-ds-text-secondary">
            An unexpected error occurred. You can try again, or head back to the
            home page.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="solid" onClick={() => reset()}>
            Try again
          </Button>
          <Link
            href="/"
            className={cx(
              "ds-control inline-flex min-h-8 items-center justify-center rounded-ds-sm px-3 text-xs font-medium text-ds-text-secondary transition-colors hover:bg-ds-state-hover hover:text-ds-text-primary",
              FOCUS_RING,
            )}
          >
            Go home
          </Link>
        </div>
        {error.digest ? (
          <p className="break-all font-mono text-xs text-ds-text-muted">
            Error ID: {error.digest}
          </p>
        ) : null}
      </div>
    </main>
  );
}
