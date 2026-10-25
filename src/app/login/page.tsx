import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { GoogleSignInSection } from "@/components/google-sign-in-button";
import { safeCallbackUrl } from "@/lib/auth/callback-url";
import { routeProtectionPolicy } from "@/lib/auth/route-protection-policy";
import { getCurrentUser } from "@/lib/session";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Log in — TextIQ",
};

// coverage-breadth: mapped-e2e ref=e2e/ui-matrix/auth-public-ui.spec.ts
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    callbackUrl?: string | string[];
    error?: string;
    passwordChanged?: string | string[];
  }>;
}) {
  if (await getCurrentUser()) {
    redirect(routeProtectionPolicy.authenticatedHome);
  }

  const {
    callbackUrl: rawCallbackUrl,
    error,
    passwordChanged,
  } = await searchParams;
  const callbackUrl = safeCallbackUrl(
    Array.isArray(rawCallbackUrl) ? rawCallbackUrl[0] : rawCallbackUrl,
  );
  const hasAuthError = typeof error === "string" && error.length > 0;
  const didChangePassword = passwordChanged === "1";

  return (
    <main className="ds-auth-page">
      <div className="ds-auth-panel">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="ds-page-title">Welcome back</h1>
          <p className="text-sm text-ds-text-secondary">
            Log in to your TextIQ account.
          </p>
        </div>
        <div className="flex flex-col gap-6">
          {didChangePassword ? (
            <p role="status" className="text-sm text-ds-success">
              Password updated. Log in with your new password.
            </p>
          ) : null}
          {hasAuthError ? (
            <p role="alert" className="text-sm text-ds-danger">
              Google sign-in failed. Please try again or use email and password.
            </p>
          ) : null}
          <LoginForm callbackUrl={callbackUrl} />
          <GoogleSignInSection
            callbackUrl={callbackUrl}
            errorRedirectPath="/login"
          />
        </div>
      </div>
    </main>
  );
}
