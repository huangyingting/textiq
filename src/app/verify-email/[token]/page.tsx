import type { Metadata } from "next";
import Link from "next/link";

import { consumeEmailVerificationToken } from "@/lib/auth/email-verification-service";

export const metadata: Metadata = {
  title: "Verify your email — TextIQ",
};

export default async function VerifyEmailPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const outcome = await consumeEmailVerificationToken(
    decodeURIComponent(token),
  );

  const verified = outcome.status === "verified";

  return (
    <main className="ds-auth-page">
      <div className="ds-auth-panel">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="ds-page-title">
            {verified ? "Email verified" : "Verification failed"}
          </h1>
          <p
            className={
              verified
                ? "text-sm text-ds-text-secondary"
                : "text-sm text-ds-danger"
            }
            role={verified ? undefined : "alert"}
          >
            {verified
              ? "Thanks — your email address is now verified."
              : outcome.message}
          </p>
        </div>
        <Link
          href="/app/settings"
          className="ds-control flex h-8 items-center justify-center rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition hover:bg-ds-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
        >
          Back to settings
        </Link>
      </div>
    </main>
  );
}
