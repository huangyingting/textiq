"use client";

import {
  BringToFront,
  ArrowUpFromLine,
  ArrowDownFromLine,
  ChartNoAxesCombined,
  Baseline,
  PaintBucket,
  SquarePen,
  Image as ImageIcon,
  SendToBack,
  Spline,
  Square,
  Table2,
  Type as TypeIcon,
} from "lucide-react";
import {
  Children,
  isValidElement,
  type RefObject,
  type ReactNode,
} from "react";

import { ColorPicker } from "@/components/ui/color-picker";
import { SelectMenu, type SelectMenuOption } from "@/components/ui/select-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { cx, EDITOR_FOCUS_RING as FOCUS_RING } from "@/components/ui/tokens";
import type {
  CurrentObjectInsertNodeKind,
  CurrentObjectReorderMode,
} from "@/lib/presentation/current-object-command-descriptors";
import type { TokenRef } from "@/lib/presentation/style-schema";
import { EditorNumberInput } from "../inspector/editor-primitives";

export function renderContextToolbarInsertIcon(
  key: CurrentObjectInsertNodeKind,
) {
  switch (key) {
    case "text":
      return <TypeIcon size={13} aria-hidden />;
    case "shape":
      return <Square size={13} aria-hidden />;
    case "image":
      return <ImageIcon size={13} aria-hidden />;
    case "visual":
      return <ChartNoAxesCombined size={16} aria-hidden />;
    case "connector":
      return <Spline size={13} aria-hidden />;
    case "table":
      return <Table2 size={13} aria-hidden />;
  }
}

export function renderContextToolbarLayerIcon(key: CurrentObjectReorderMode) {
  switch (key) {
    case "forward":
      return <ArrowUpFromLine size={16} aria-hidden />;
    case "backward":
      return <ArrowDownFromLine size={16} aria-hidden />;
    case "front":
      return <BringToFront size={16} aria-hidden />;
    case "back":
      return <SendToBack size={16} aria-hidden />;
  }
}

interface ContextToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  hasPopup?: "menu" | "dialog";
  expanded?: boolean;
  controls?: string;
}

export function ContextToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
  buttonRef,
  hasPopup,
  expanded,
  controls,
}: ContextToolbarButtonProps) {
  return (
    <Tooltip label={label} delay={250}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={active}
        aria-haspopup={hasPopup}
        aria-expanded={hasPopup ? expanded : undefined}
        aria-controls={controls}
        disabled={disabled}
        onClick={onClick}
        className={cx(
          "ds-control flex h-7 w-7 shrink-0 items-center justify-center rounded-ds-sm text-ds-text-secondary transition-colors [&>svg]:size-4",
          "hover:bg-ds-state-hover hover:text-ds-text-primary",
          "disabled:pointer-events-none disabled:opacity-40",
          active ? "bg-ds-accent-surface text-ds-accent-text" : undefined,
          FOCUS_RING,
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function ContextToolbarDivider() {
  return (
    <div aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-ds-border-subtle" />
  );
}

export function ContextToolbarColorInput({
  label,
  value,
  onChange,
  targetKey,
  resolvedValue,
  disabled,
}: {
  label: string;
  value: string | Partial<TokenRef>;
  onChange: (value: string) => void;
  targetKey?: string;
  resolvedValue?: string;
  disabled?: boolean;
}) {
  return (
    <ColorPicker
      color={typeof value === "string" ? value : (resolvedValue ?? "")}
      valueLabel={
        typeof value === "string"
          ? undefined
          : `Theme: ${value.token ?? "unavailable binding"}`
      }
      targetKey={`${targetKey ?? "field"}:${typeof value === "string" ? "literal" : `token:${value.token ?? ""}`}`}
      disabled={disabled}
      onCommit={onChange}
      aria-label={label}
      size="sm"
      triggerChrome="toolbar"
      icon={
        label === "Text color" ? (
          <Baseline size={16} aria-hidden />
        ) : label.includes("Fill") ? (
          <PaintBucket size={16} aria-hidden />
        ) : (
          <SquarePen size={16} aria-hidden />
        )
      }
      layer="dropdown"
      preserveSelection
    />
  );
}

export function ContextToolbarSelect({
  label,
  value,
  onChange,
  children,
  width = "w-20",
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  width?: string;
  disabled?: boolean;
}) {
  const options: SelectMenuOption[] = Children.toArray(children).flatMap(
    (child) => {
      if (!isValidElement(child) || child.type !== "option") return [];
      const optionProps = child.props as {
        value?: string;
        children?: ReactNode;
        disabled?: boolean;
      };
      return [
        {
          value: String(optionProps.value ?? ""),
          label: optionProps.children,
          disabled: optionProps.disabled,
        },
      ];
    },
  );
  return (
    <div className="flex items-center gap-1 text-[11px] text-ds-text-muted">
      <span className="sr-only">{label}</span>
      <SelectMenu
        aria-label={label}
        variant="flat"
        disabled={disabled}
        value={value}
        options={options}
        onChange={onChange}
        buttonClassName={cx("h-7", width)}
      />
    </div>
  );
}

export function ContextToolbarNumberInput({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  inlineCommandSurface = false,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  inlineCommandSurface?: boolean;
}) {
  return (
    <EditorNumberInput
      aria-label={label}
      title={label}
      value={value}
      min={min}
      max={max}
      step={step}
      data-inline-text-command-surface={
        inlineCommandSurface ? "true" : undefined
      }
      onValueChange={onChange}
      className={cx(
        "ds-control presentation-number h-7 w-14 rounded-ds-sm border-0 bg-ds-surface-sunken px-1.5 text-xs tabular-nums text-ds-text-primary outline-none hover:bg-ds-state-hover",
        FOCUS_RING,
      )}
    />
  );
}
