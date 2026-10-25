import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GoogleSignInSection } from "@/components/google-sign-in-button";
import { safeCallbackUrl } from "@/lib/auth/callback-url";
import { routeProtectionPolicy } from "@/lib/auth/route-protection-policy";
import { getCurrentUser } from "@/lib/session";

import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Sign up — TextIQ",
};

// coverage-breadth: mapped-e2e ref=e2e/ui-matrix/auth-public-ui.spec.ts
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; error?: string }>;
}) {
  if (await getCurrentUser()) {
    redirect(routeProtectionPolicy.authenticatedHome);
  }

  const { callbackUrl: rawCallbackUrl, error } = await searchParams;
  const callbackUrl = safeCallbackUrl(
    Array.isArray(rawCallbackUrl) ? rawCallbackUrl[0] : rawCallbackUrl,
  );
  const hasAuthError = typeof error === "string" && error.length > 0;

  return (
    <main className="ds-auth-page">
      <div className="ds-auth-panel">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="ds-page-title">Create your account</h1>
          <p className="text-sm text-ds-text-secondary">
            Start turning text into visuals — it&apos;s free.
          </p>
        </div>
        <div className="flex flex-col gap-6">
          {hasAuthError ? (
            <p role="alert" className="text-sm text-ds-danger">
              Google sign-in failed. Please try again or use email and password.
            </p>
          ) : null}
          <SignupForm callbackUrl={callbackUrl} />
          <GoogleSignInSection
            callbackUrl={callbackUrl}
            errorRedirectPath="/signup"
          />
        </div>
      </div>
    </main>
  );
}
