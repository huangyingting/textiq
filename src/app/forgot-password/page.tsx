import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";

import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Reset your password — TextIQ",
};

export default async function ForgotPasswordPage() {
  if (await getCurrentUser()) {
    redirect("/app");
  }

  return (
    <main className="ds-auth-page">
      <div className="ds-auth-panel">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="ds-page-title">Forgot your password?</h1>
          <p className="text-sm text-ds-text-secondary">
            Enter your email and we&apos;ll send you a link to set a new one.
          </p>
        </div>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
