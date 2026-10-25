import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";

import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Set a new password — TextIQ",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  if (await getCurrentUser()) {
    redirect("/app");
  }

  const { token: rawToken } = await searchParams;
  const token = Array.isArray(rawToken) ? rawToken[0] : (rawToken ?? "");

  return (
    <main className="ds-auth-page">
      <div className="ds-auth-panel">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="ds-page-title">Set a new password</h1>
          <p className="text-sm text-ds-text-secondary">
            Choose a new password for your TextIQ account.
          </p>
        </div>
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="flex w-full flex-col gap-4">
            <p role="alert" className="text-sm text-ds-danger">
              This reset link is invalid or incomplete. Please request a new
              one.
            </p>
            <Link
              href="/forgot-password"
              className="ds-control flex h-8 items-center justify-center rounded-ds-sm bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition hover:bg-ds-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-focus-ring"
            >
              Request a new link
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
