"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import {
  shouldRenderAppHeader,
  usesWorkspaceFrame,
} from "@/lib/app-shell/header-gate";

export function AppFrame({
  header,
  children,
}: {
  header: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (!shouldRenderAppHeader(pathname)) return <>{children}</>;
  if (!usesWorkspaceFrame(pathname))
    return (
      <>
        {header}
        {children}
      </>
    );

  return (
    <div className="ds-workspace-frame">
      <div className="ds-workspace-navigation">{header}</div>
      <div className="ds-workspace-content">{children}</div>
    </div>
  );
}
