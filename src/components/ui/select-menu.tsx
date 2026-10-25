"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { OverlayScope } from "./overlay-stack";
import { computeAnchoredPosition } from "@/lib/anchored-position";
import { floatingViewport, useFloatingPosition } from "./use-floating-position";

import { EDITOR_FOCUS_RING, FOCUS_RING, MENU_CHROME, cx } from "./tokens";
import { Tooltip } from "./tooltip";

const MENU_GAP = 8;
const MENU_MAX_HEIGHT = 288;
const VIEWPORT_INSET = 8;

export type SelectMenuOption = {
  value: string;
  label: ReactNode;
  textValue?: string;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /** Optional trailing keyboard-shortcut chip (compact-list spec). */
  shortcut?: ReactNode;
};

export type SelectMenuProps = {
  value: string;
  options: readonly SelectMenuOption[];
  onChange: (value: string) => void;
  "aria-label": string;
  buttonClassName?: string;
  menuClassName?: string;
  placeholder?: ReactNode;
  showSelectedLabel?: boolean;
  showChevron?: boolean;
  showCheck?: boolean;
  /** Cap long menus at 288px; all menus still scroll to fit the viewport. */
  scrollable?: boolean;
  textSize?: "xs" | "sm";
  align?: "start" | "center" | "end";
  anchor?: "trigger" | "toolbar";
  /**
   * Visual style of the trigger. `ghost` (default) is a compact borderless
   * button for toolbars; `field` renders a full-width bordered form control
   * for forms; `flat` uses compact, borderless editor fields. All variants
   * open below the anchor, flipping above only when the menu does not fit
   * below and more space is available above.
   */
  variant?: "ghost" | "field" | "flat";
  disabled?: boolean;
  onOpenChange?: (open: boolean) => void;
  tooltipLabel?: ReactNode;
  triggerIcon?: ReactNode;
};

export function SelectMenu({
  value,
  options,
  onChange,
  "aria-label": ariaLabel,
  buttonClassName,
  menuClassName,
  placeholder = "Select",
  showSelectedLabel = true,
  showChevron = true,
  showCheck = true,
  scrollable = true,
  textSize = "xs",
  align = "start",
  anchor = "trigger",
  variant = "ghost",
  disabled = false,
  onOpenChange,
  tooltipLabel,
  triggerIcon,
}: SelectMenuProps) {
  const buttonId = useId();
  const listboxId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  const openRef = useRef(false);
  const searchRef = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);
  if (disabled && open) setOpen(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const active = options[activeIndex];
  const activeId = active ? `${listboxId}-${active.value}` : undefined;
  const displayIcon = triggerIcon ?? selected?.icon;
  const triggerTextClass = textSize === "sm" ? "text-sm" : "text-xs";
  const optionTextClass = textSize === "sm" ? "text-sm" : "text-xs";
  const descriptionTextClass = textSize === "sm" ? "text-xs" : "text-[11px]";
  const [coords, setCoords] = useState({
    top: -1000,
    left: -1000,
    width: 0,
    maxWidth: 0,
    maxHeight: 0,
  });

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  useEffect(() => {
    if (!disabled || !openRef.current) return;
    openRef.current = false;
    onOpenChangeRef.current?.(false);
  }, [disabled]);

  useEffect(
    () => () => {
      if (!openRef.current) return;
      openRef.current = false;
      onOpenChangeRef.current?.(false);
    },
    [],
  );

  const enabledIndexFrom = useCallback(
    (start: number, delta: 1 | -1) => {
      if (options.length === 0) return -1;
      for (let offset = 0; offset < options.length; offset += 1) {
        const next = (start + offset * delta + options.length) % options.length;
        if (!options[next]?.disabled) return next;
      }
      return -1;
    },
    [options],
  );

  const setMenuOpen = useCallback((nextOpen: boolean) => {
    openRef.current = nextOpen;
    setOpen(nextOpen);
    onOpenChangeRef.current?.(nextOpen);
  }, []);

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      setMenuOpen(false);
      if (restoreFocus) {
        buttonRef.current?.focus();
      }
    },
    [setMenuOpen],
  );

  const selectIndex = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option || option.disabled) return;
      onChange(option.value);
      closeMenu(true);
    },
    [closeMenu, onChange, options],
  );

  const selectActiveOption = useCallback(() => {
    selectIndex(activeIndex);
  }, [activeIndex, selectIndex]);

  const openMenu = () => {
    if (disabled) return;
    searchRef.current = { text: "", time: 0 };
    setActiveIndex(
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : Math.max(0, enabledIndexFrom(0, 1)),
    );
    setMenuOpen(true);
  };

  const reposition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const buttonRect = button.getBoundingClientRect();
    const anchorEl =
      anchor === "toolbar"
        ? ((button.closest(
            '[data-stage-floating-toolbar="true"]',
          ) as HTMLElement | null) ?? button)
        : button;
    const anchorRect = anchorEl.getBoundingClientRect();
    const viewport = floatingViewport();
    const maxWidth = Math.max(0, viewport.width - VIEWPORT_INSET * 2);
    const menuWidth = Math.min(
      maxWidth,
      Math.max(buttonRect.width, menuRef.current?.offsetWidth ?? 0),
    );
    const menuHeight = Math.min(
      // A previous max-height must not make a clipped menu appear to fit below.
      Math.max(
        menuRef.current?.scrollHeight ?? 0,
        menuRef.current?.offsetHeight ?? 0,
      ),
      viewport.height - VIEWPORT_INSET * 2,
      scrollable ? MENU_MAX_HEIGHT : Infinity,
    );
    const positioned = computeAnchoredPosition({
      anchor: anchorRect,
      float: { width: menuWidth, height: menuHeight },
      viewport,
      placement: "bottom",
      align,
      gap: MENU_GAP,
      padding: VIEWPORT_INSET,
    });
    const maxHeight = Math.max(
      0,
      positioned.placement === "top"
        ? anchorRect.top - viewport.offsetTop - MENU_GAP - VIEWPORT_INSET
        : viewport.offsetTop +
            viewport.height -
            anchorRect.bottom -
            MENU_GAP -
            VIEWPORT_INSET,
    );
    const preferredTop =
      positioned.placement === "top"
        ? anchorRect.top - MENU_GAP - Math.min(menuHeight, maxHeight)
        : positioned.top;
    const top = Math.max(
      viewport.offsetTop + VIEWPORT_INSET,
      Math.min(
        preferredTop,
        viewport.offsetTop +
          viewport.height -
          Math.min(menuHeight, maxHeight) -
          VIEWPORT_INSET,
      ),
    );
    const next = {
      top,
      left: positioned.left,
      width: Math.min(buttonRect.width, maxWidth),
      maxWidth,
      maxHeight,
    };
    setCoords((previous) =>
      previous.top === next.top &&
      previous.left === next.left &&
      previous.width === next.width &&
      previous.maxWidth === next.maxWidth &&
      previous.maxHeight === next.maxHeight
        ? previous
        : next,
    );
  }, [align, anchor, scrollable]);

  const attachMenu = useCallback(
    (menu: HTMLUListElement | null) => {
      menuRef.current = menu;
      if (menu) reposition();
    },
    [reposition],
  );

  useFloatingPosition(open, reposition, buttonRef, menuRef);

  // Resolve delayed portal mounts and size constraints before the next paint.
  useLayoutEffect(() => {
    if (open && menuRef.current) reposition();
  }, [coords, open, reposition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () =>
      document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, setMenuOpen]);

  useEffect(() => {
    if (open && variant === "flat") {
      menuRef.current?.focus({ preventScroll: true });
    }
  }, [open, variant]);

  useEffect(() => {
    if (!open || !activeId) return;
    document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [activeId, open]);

  const handleNavigationKey = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Tab") {
      if (open) closeMenu(true);
      return true;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setMenuOpen(true);
      setActiveIndex(
        event.key === "Home"
          ? enabledIndexFrom(0, 1)
          : enabledIndexFrom(options.length - 1, -1),
      );
      return true;
    }
    if (
      event.key.length !== 1 ||
      event.key === " " ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return false;
    }
    const now = Date.now();
    const previous = searchRef.current;
    const text =
      now - previous.time < 700
        ? previous.text + event.key.toLowerCase()
        : event.key.toLowerCase();
    searchRef.current = { text, time: now };
    const query = [...text].every((letter) => letter === text[0])
      ? text[0]
      : text;
    const start = query.length === 1 ? activeIndex + 1 : activeIndex;
    for (let offset = 0; offset < options.length; offset += 1) {
      const index = (start + offset + options.length) % options.length;
      const option = options[index];
      const label =
        option.textValue ??
        (typeof option.label === "string" ? option.label : option.value);
      if (!option.disabled && label.toLowerCase().startsWith(query)) {
        event.preventDefault();
        setMenuOpen(true);
        setActiveIndex(index);
        return true;
      }
    }
    return false;
  };

  const handleButtonKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (disabled || handleNavigationKey(event)) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu();
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && open) {
      event.preventDefault();
      selectActiveOption();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setMenuOpen(true);
      if (open) {
        setActiveIndex((current) =>
          enabledIndexFrom(current + direction, direction),
        );
        return;
      }
      const selectedEnabled =
        selectedIndex >= 0 && !options[selectedIndex]?.disabled;
      setActiveIndex(
        enabledIndexFrom(selectedEnabled ? selectedIndex : 0, direction),
      );
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLUListElement>) => {
    event.stopPropagation();
    if (handleNavigationKey(event)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectActiveOption();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) =>
        enabledIndexFrom(current + direction, direction),
      );
    }
  };

  const trigger = (
    <button
      ref={buttonRef}
      id={buttonId}
      type="button"
      disabled={disabled}
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listboxId : undefined}
      onClick={() => {
        if (open) {
          setMenuOpen(false);
        } else {
          openMenu();
        }
      }}
      onKeyDown={handleButtonKeyDown}
      className={cx(
        "ds-control",
        variant === "flat"
          ? "flex h-7 w-full min-w-0 items-center justify-between gap-1 rounded-ds-sm border-0 bg-ds-surface-sunken px-1.5 text-[11px] font-normal text-ds-text-primary transition-colors hover:bg-ds-state-hover aria-expanded:bg-ds-state-hover disabled:cursor-not-allowed disabled:opacity-40"
          : variant === "field"
            ? "flex h-auto w-full items-center justify-between gap-1.5 rounded-ds-md border border-ds-border-subtle bg-ds-surface px-2 py-1.5 text-[13px] font-normal text-ds-text-primary transition-colors hover:bg-ds-state-hover"
            : cx(
                "inline-flex h-7 max-w-40 items-center gap-1.5 rounded-ds-sm px-2 font-medium text-ds-text-primary outline-none transition-colors hover:bg-ds-state-hover aria-expanded:bg-ds-state-active",
                triggerTextClass,
              ),
        variant === "flat" ? EDITOR_FOCUS_RING : FOCUS_RING,
        buttonClassName,
      )}
    >
      {displayIcon ? <span className="shrink-0">{displayIcon}</span> : null}
      {showSelectedLabel ? (
        <span
          className={cx(
            "min-w-0 truncate",
            variant !== "ghost" ? "flex-1 text-left" : undefined,
          )}
        >
          {selected?.label ?? placeholder}
        </span>
      ) : null}
      {showChevron ? (
        <ChevronDown
          size={13}
          aria-hidden="true"
          className="shrink-0 text-ds-text-muted"
        />
      ) : null}
    </button>
  );

  return (
    <>
      {tooltipLabel ? (
        <Tooltip label={tooltipLabel} side="bottom">
          {trigger}
        </Tooltip>
      ) : (
        trigger
      )}
      {open && typeof document !== "undefined" ? (
        <OverlayScope open={open} onEscape={() => closeMenu(true)} layer="menu">
          <ul
            ref={attachMenu}
            id={listboxId}
            data-floating-panel="true"
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-labelledby={buttonId}
            aria-activedescendant={activeId}
            onKeyDown={handleMenuKeyDown}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerMove={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
            onMouseMove={(event) => event.stopPropagation()}
            style={{
              top: coords.top,
              left: coords.left,
              minWidth: coords.width,
              maxWidth: coords.maxWidth,
              maxHeight: scrollable
                ? Math.min(MENU_MAX_HEIGHT, coords.maxHeight)
                : coords.maxHeight,
            }}
            className={cx(
              "fixed",
              "pointer-events-auto overflow-y-auto p-1",
              scrollable && "max-h-72",
              variant === "flat"
                ? "rounded-ds-lg bg-ds-surface-overlay shadow-ds-popover"
                : MENU_CHROME,
              menuClassName,
            )}
          >
            {options.map((option, index) => {
              const selectedOption = option.value === value;
              const activeOption = index === activeIndex;
              return (
                <li
                  key={option.value}
                  id={`${listboxId}-${option.value}`}
                  role="option"
                  aria-selected={selectedOption}
                  aria-disabled={option.disabled || undefined}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={option.disabled}
                    onMouseEnter={() => {
                      if (!option.disabled) setActiveIndex(index);
                    }}
                    onClick={() => selectIndex(index)}
                    className={cx(
                      "ds-option flex min-h-7 w-full items-center gap-1.5 rounded-ds-sm py-1 pr-1.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-40",
                      showCheck ? "pl-1" : "pl-2",
                      optionTextClass,
                      selectedOption
                        ? "bg-ds-state-selected text-ds-text-primary"
                        : activeOption
                          ? "bg-ds-state-hover text-ds-text-primary"
                          : "text-ds-text-secondary hover:bg-ds-state-hover hover:text-ds-text-primary",
                      FOCUS_RING,
                    )}
                  >
                    {showCheck ? (
                      <span className="flex w-4 shrink-0 items-center justify-center text-ds-accent">
                        {selectedOption ? (
                          <Check
                            size={12}
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>
                    ) : null}
                    {option.icon ? (
                      <span className="shrink-0">{option.icon}</span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.description ? (
                        <span
                          className={cx(
                            "block truncate font-normal text-ds-text-muted",
                            descriptionTextClass,
                          )}
                        >
                          {option.description}
                        </span>
                      ) : null}
                    </span>
                    {option.shortcut ? (
                      <span className="shrink-0 rounded-ds-sm border border-ds-border-subtle bg-ds-surface-sunken px-[5px] py-px font-mono text-[10px] text-ds-text-muted">
                        {option.shortcut}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </OverlayScope>
      ) : null}
    </>
  );
}
