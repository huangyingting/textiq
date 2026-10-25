"use client";

import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type JSX,
  type MouseEvent,
  type ReactNode,
} from "react";

import { EDITOR_FOCUS_RING } from "@/components/ui/tokens";
import { ColorPicker } from "@/components/ui/color-picker";
import type { TokenRef } from "@/lib/presentation/style-schema";
import { clampToRange, parseFiniteNumberInput } from "./numeric-sanitization";

type FieldMessage = ReactNode | undefined;

export type EditorActionDescriptor = {
  id: string;
  label: string;
  description?: string;
  disabledReason?: string;
  shortcut?: string;
  liveMessage?: string;
};

export type EditorActionGroup = {
  label?: string;
  actions: readonly EditorActionDescriptor[];
};

export const EDITOR_CONTROL_CLASS = `ds-control presentation-control min-w-0 resize-none rounded-ds-sm border-0 bg-ds-surface-sunken px-1.5 py-1 font-sans text-[11px] text-ds-text-primary transition-colors hover:bg-ds-state-hover disabled:cursor-not-allowed disabled:opacity-40 ${EDITOR_FOCUS_RING}`;
export const EDITOR_ACTION_CLASS = `ds-control rounded-ds-sm border-0 px-1.5 py-1 text-[11px] text-ds-text-secondary transition-colors hover:bg-ds-state-hover disabled:cursor-not-allowed disabled:opacity-40 ${EDITOR_FOCUS_RING}`;
export const EDITOR_PROPERTY_ROW_CLASS =
  "grid min-h-7 min-w-0 grid-cols-[minmax(0,5rem)_minmax(0,1fr)] items-center gap-1.5 text-[11px] text-ds-text-secondary";
export const EDITOR_FIELD_STACK_CLASS =
  "flex min-w-0 flex-col gap-1 text-[11px] text-ds-text-secondary";
export const EDITOR_FIELD_GRID_CLASS =
  "grid min-w-0 grid-cols-2 items-end gap-1.5";

export function editorClassName(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}

export function editorControlClass(className?: string): string {
  return editorClassName(EDITOR_CONTROL_CLASS, className);
}

export function editorActionClass(className?: string): string {
  return editorClassName(EDITOR_ACTION_CLASS, className);
}

export function EditorColorField({
  label,
  value,
  onChange,
  disabled,
  className,
  targetKey,
  resolvedValue,
  valueLabel,
}: {
  label: string;
  value: string | Partial<TokenRef>;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  targetKey?: string;
  resolvedValue?: string;
  valueLabel?: string;
}): JSX.Element {
  const displayValue =
    valueLabel ??
    (typeof value === "string"
      ? value || "None"
      : `Theme: ${value.token ?? "unavailable binding"}`);
  return (
    <div className={editorClassName(EDITOR_PROPERTY_ROW_CLASS, className)}>
      <span className="truncate" title={label}>
        {label}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 rounded-ds-sm bg-ds-surface-sunken px-1.5 py-1">
        <ColorPicker
          aria-label={label}
          color={typeof value === "string" ? value : (resolvedValue ?? "")}
          valueLabel={displayValue}
          targetKey={`${targetKey ?? label}:${typeof value === "string" ? "" : value.token}`}
          disabled={disabled}
          onCommit={onChange}
          size="sm"
        />
        <span
          aria-hidden="true"
          title={displayValue}
          className="min-w-0 truncate text-[11px] uppercase text-ds-text-primary"
        >
          {displayValue}
        </span>
      </span>
    </div>
  );
}

export function EditorRangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  display?: (value: number) => string;
}): JSX.Element {
  return (
    <label className="grid min-h-7 min-w-0 grid-cols-[minmax(0,5rem)_minmax(0,1fr)_2.5rem] items-center gap-1.5 text-[11px] text-ds-text-secondary">
      <span className="truncate" title={label}>
        {label}
      </span>
      <input
        aria-label={label}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className={`presentation-range min-w-0 w-full ${EDITOR_FOCUS_RING}`}
      />
      <span
        aria-hidden="true"
        className="text-right text-[11px] tabular-nums text-ds-text-muted"
      >
        {display ? display(value) : value}
      </span>
    </label>
  );
}

export function parseEditorNumberInput(value: string): number | undefined {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export interface EditorNumberInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "min" | "max"
> {
  value: number;
  min?: number;
  max?: number;
  onValueChange: (value: number) => void;
}

export function EditorNumberInput({
  value,
  min,
  max,
  className,
  onValueChange,
  onBlur,
  onKeyDown,
  onMouseDown,
  ...inputProps
}: EditorNumberInputProps): JSX.Element {
  const [input, setInput] = useState<{
    source: number;
    committed: number;
    draft: string | null;
  }>({
    source: value,
    committed: value,
    draft: null,
  });
  const pendingDraft = useRef<string | null>(null);
  if (!Object.is(input.source, value)) {
    setInput({ source: value, committed: value, draft: null });
  }

  function commit() {
    if (input.draft === null) return;
    const draft = pendingDraft.current;
    // Inline formatting may synchronously blur this field during commit.
    pendingDraft.current = null;
    if (draft === null) return;
    const parsed = parseFiniteNumberInput(draft);
    const next =
      parsed === undefined
        ? input.committed
        : clampToRange(parsed, min ?? -Infinity, max ?? Infinity);
    setInput({ source: value, committed: next, draft: null });
    if (next !== input.committed) onValueChange(next);
  }

  return (
    <input
      {...inputProps}
      type="number"
      value={input.draft ?? input.committed}
      min={min}
      max={max}
      onChange={(event) => {
        const draft = event.currentTarget.value;
        pendingDraft.current = draft;
        setInput({ ...input, draft });
      }}
      onBlur={(event) => {
        commit();
        onBlur?.(event);
      }}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.key === "Escape" && input.draft === null) return;
        if (event.key === "Enter" || event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (event.key === "Enter") commit();
          else {
            pendingDraft.current = null;
            setInput({ ...input, draft: null });
          }
        } else if (
          ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
        ) {
          event.stopPropagation();
        }
      }}
      className={editorControlClass(className)}
    />
  );
}

function fieldMessageIds({
  id,
  description,
  helpText,
  errorText,
}: {
  id: string;
  description?: FieldMessage;
  helpText?: FieldMessage;
  errorText?: FieldMessage;
}): string | undefined {
  return [
    description ? `${id}-description` : undefined,
    helpText ? `${id}-help` : undefined,
    errorText ? `${id}-error` : undefined,
  ]
    .filter(Boolean)
    .join(" ");
}

function actionTitle(action: EditorActionDescriptor): string | undefined {
  return [
    action.description,
    action.disabledReason ? `Disabled: ${action.disabledReason}` : undefined,
    action.shortcut ? `Shortcut: ${action.shortcut}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
}

export interface EditorFieldProps {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  helpText?: ReactNode;
  errorText?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function EditorField({
  id,
  label,
  description,
  helpText,
  errorText,
  className,
  children,
}: EditorFieldProps): JSX.Element {
  return (
    <label
      htmlFor={id}
      className={editorClassName(EDITOR_FIELD_STACK_CLASS, className)}
      data-invalid={errorText ? "true" : undefined}
    >
      <span>{label}</span>
      {description ? (
        <span
          id={`${id}-description`}
          className="text-[11px] text-ds-text-muted"
        >
          {description}
        </span>
      ) : null}
      {children}
      {helpText ? (
        <span id={`${id}-help`} className="text-[11px] text-ds-text-muted">
          {helpText}
        </span>
      ) : null}
      {errorText ? (
        <span id={`${id}-error`} className="text-[11px] text-ds-danger-text">
          {errorText}
        </span>
      ) : null}
    </label>
  );
}

export interface EditorNumberFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "type" | "value" | "onChange" | "children"
> {
  id: string;
  label: ReactNode;
  value: number | undefined;
  description?: ReactNode;
  helpText?: ReactNode;
  errorText?: ReactNode;
  fieldClassName?: string;
  inputClassName?: string;
  onValueChange: (value: number | undefined) => void;
}

export function EditorNumberField({
  id,
  label,
  value,
  description,
  helpText,
  errorText,
  fieldClassName,
  inputClassName,
  onValueChange,
  ...inputProps
}: EditorNumberFieldProps): JSX.Element {
  const describedBy = fieldMessageIds({
    id,
    description,
    helpText,
    errorText,
  });
  return (
    <EditorField
      id={id}
      label={label}
      description={description}
      helpText={helpText}
      errorText={errorText}
      className={fieldClassName}
    >
      <input
        {...inputProps}
        id={id}
        type="number"
        value={value ?? ""}
        aria-describedby={describedBy || undefined}
        aria-invalid={errorText ? true : undefined}
        onChange={(event) =>
          onValueChange(parseEditorNumberInput(event.currentTarget.value))
        }
        className={editorControlClass(inputClassName)}
      />
    </EditorField>
  );
}

export interface EditorActionButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "children"
> {
  action: EditorActionDescriptor;
  children?: ReactNode;
  variant?: "secondary" | "ghost";
  onAnnounce?: (message: string) => void;
}

export function EditorActionButton({
  action,
  children,
  className,
  disabled,
  variant = "secondary",
  onAnnounce,
  onClick,
  ...buttonProps
}: EditorActionButtonProps): JSX.Element {
  const isDisabled = disabled === true || action.disabledReason !== undefined;

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    onClick?.(event);
    if (!event.defaultPrevented && action.liveMessage) {
      onAnnounce?.(action.liveMessage);
    }
  }

  return (
    <button
      {...buttonProps}
      type="button"
      disabled={isDisabled}
      aria-label={buttonProps["aria-label"] ?? action.label}
      data-command-id={action.id}
      data-disabled-reason={action.disabledReason}
      data-live-message={action.liveMessage}
      title={actionTitle(action)}
      onClick={handleClick}
      className={editorClassName(
        EDITOR_ACTION_CLASS,
        "inline-flex items-center justify-center gap-2 font-medium",
        variant === "ghost"
          ? "text-ds-text-secondary hover:bg-ds-state-hover"
          : "bg-ds-surface text-ds-text-secondary hover:bg-ds-state-hover",
        className,
      )}
    >
      <span>{children ?? action.label}</span>
      {action.shortcut ? (
        <kbd className="rounded-ds-sm bg-ds-surface-sunken px-1 font-sans text-[10px] font-medium text-ds-text-muted">
          {action.shortcut}
        </kbd>
      ) : null}
    </button>
  );
}

export interface EditorActionMenuProps {
  label: string;
  groups: readonly EditorActionGroup[];
  className?: string;
  onAction: (action: EditorActionDescriptor) => void;
  onAnnounce?: (message: string) => void;
}

export function EditorActionMenu({
  label,
  groups,
  className,
  onAction,
  onAnnounce,
}: EditorActionMenuProps): JSX.Element {
  return (
    <div
      role="menu"
      aria-label={label}
      className={editorClassName(
        "flex min-w-44 flex-col gap-1 rounded-ds-md bg-ds-surface p-1 shadow-ds-popover",
        className,
      )}
    >
      {groups.map((group, groupIndex) => (
        <div
          key={group.label ?? groupIndex}
          role="group"
          aria-label={group.label}
          className="flex flex-col gap-1"
        >
          {group.label ? (
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.06em] text-ds-text-muted">
              {group.label}
            </div>
          ) : null}
          {group.actions.map((action) => (
            <EditorActionButton
              key={action.id}
              action={action}
              role="menuitem"
              variant="ghost"
              className="w-full justify-between text-left"
              onClick={() => onAction(action)}
              onAnnounce={onAnnounce}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
