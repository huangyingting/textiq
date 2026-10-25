import type { ComponentProps, ReactNode } from "react";

import { cx, FIELD_CONTROL, FOCUS_RING, RADIUS } from "@/components/ui/tokens";

const fieldClass = FIELD_CONTROL;

const labelClass = "text-xs font-medium text-ds-text-primary";

const submitClass = cx(
  "ds-control flex min-h-8 items-center justify-center bg-ds-accent px-3 text-xs font-medium text-ds-text-on-accent transition-colors hover:bg-ds-accent-hover disabled:opacity-60",
  RADIUS.sm,
  FOCUS_RING,
);

export function AuthField({
  label,
  labelAccessory,
  hint,
  inputClassName = "",
  ...props
}: ComponentProps<"input"> & {
  label: ReactNode;
  labelAccessory?: ReactNode;
  hint?: ReactNode;
  inputClassName?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={props.id} className={labelClass}>
          {label}
        </label>
        {labelAccessory}
      </div>
      <input {...props} className={`${fieldClass} ${inputClassName}`.trim()} />
      {hint ? <p className="text-xs text-ds-text-secondary">{hint}</p> : null}
    </div>
  );
}

export function AuthMessage({
  children,
  kind,
}: {
  children: ReactNode;
  kind: "error" | "success" | "status";
}) {
  const className =
    kind === "error"
      ? "text-sm text-ds-danger"
      : kind === "success"
        ? "text-sm text-ds-success"
        : "rounded-ds-md border border-ds-border-subtle bg-ds-surface-base px-3 py-3 text-sm text-ds-text-secondary";

  return (
    <p role={kind === "error" ? "alert" : "status"} className={className}>
      {children}
    </p>
  );
}

export function AuthSubmitButton({
  children,
  isPending,
  pendingLabel,
  className = "",
}: {
  children: ReactNode;
  isPending: boolean;
  pendingLabel: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="submit"
      disabled={isPending}
      className={cx(submitClass, className)}
    >
      {isPending ? pendingLabel : children}
    </button>
  );
}
