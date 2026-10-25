---
type: "design"
status: "current"
last_updated: "2026-10-25"
description: "TextIQ app chrome uses the --ds-* tokens in src/app/globals.css as the source of truth. Visual-content palettes and themes remain separate in src/lib/visual/themes.ts."
---

# Design System Boundary

TextIQ app chrome uses the `--ds-*` tokens in `src/app/globals.css` as the
source of truth. Visual-content palettes and themes remain separate in
`src/lib/visual/themes.ts`.

The app-wide target visual language, compact layout grammar, control
composition, and staged adoption gates are specified in
[ui-system-plan.md](ui-system-plan.md). The plan records implemented adoption
and remaining manual validation. The [UI design audit](ui-design-audit.md)
preserves the historical findings and maps each current dialog, panel, and
transient family to acceptance evidence. Neither is exhaustive rendered approval
of every content, locale, or device combination.

## Implemented Workbench Language

The shared foundation uses warm neutral surfaces, graphite text, and restrained
indigo selection/action states. Light and dark palettes live in `globals.css`;
other existing theme choices remain available. Danger actions use a separate
`--ds-danger-contrast` token so dark-theme accent text never becomes the
foreground of a red destructive button.

Diagnostic/source badges use the declared danger, warning, success and neutral
families. Diagnostic rows carry a single tinted fill, avoiding stacked alpha
backgrounds under small severity text. The document-list Undo toast uses matched
inverse surface/text/metadata colors and an underlined, explicitly focused action.

`AppFrame` selects layout from the current route without changing navigation
destinations. Library and management pages use a sticky 192px navigation column
at 1200px and above, a 48px labelled icon rail from 768px, and the existing
navigation drawer below that width. Document and slide editors own their task
headers rather than stacking the global header above them. Share pages retain
public navigation; embed and presentation routes remain frameless.

Page composition uses the shared `ds-page`, `ds-page-content`, `ds-page-header`,
and `ds-page-title` classes. Account/billing sections use
`ds-settings-section`: continuous rows separated by hairlines, not nested
padded cards. Authentication uses the unboxed `ds-auth-page` and
`ds-auth-panel` layout. Collection previews retain their own content surfaces.
Loading shells use the same page anatomy as loaded pages.

Recovery pages use the unboxed entry layout, compact recovery actions, and
keyboard-visible focus rather than oversized warning cards. Document loading
reserves the editor-owned 48px task header without subtracting a global header.
Editor side panels use a 384px maximum width, a compact shared header, and flat
history rows; restore confirmation wraps when space is limited. The template
picker uses a separated header/footer and a scrolling, borderless choice grid.
Its dismissal, focus restoration, busy state, and retry behavior are unchanged.

Shared buttons, fields, menus, and dense editor actions use 28–32px desktop
controls. `ds-control` and `ds-option` enforce at least 44px hit targets on
coarse pointers; inspector fields, summaries, and checkbox labels follow the
same touch contract. Typography for editable documents remains independent of
chrome density. Keyboard-visible focus, forced-colors outlines, reduced motion,
and existing overlay dismissal/focus ownership remain part of the interface.

The slide inspector uses a 288px desktop column, one combined identity/view
header, section hairlines, paired geometry, segmented text formatting, one-row
range controls, and compact color/hex fields. Popup toolbar glyphs distinguish
text alignment from object alignment, layer steps from front/back, and table
row actions from column actions.

Inspector labels, controls, font names, color values and source metadata share
the app's `font-sans` family; choosing a content font does not restyle inspector
chrome. Font-size and contextual-toolbar number inputs retain local text drafts,
commit a finite bounded value on Enter or blur, and cancel on Escape. Clearing
a field never writes zero, and bounds apply at commit rather than between typed
digits. A target or model-value change discards stale drafts. Inputs receive
pointer focus without disturbing the toolbar's selection-preserving buttons,
and caret-navigation keys stay inside the field.

Inspector alignment is shared by the property-row, field-stack, and paired-grid
classes in `inspector/editor-primitives.tsx`. Property rows use an 80px label
column, a 6px gap, and a remaining-width control column; selects never size
themselves to their current text. Paired fields have equal widths and
bottom-aligned controls with a 6px gap. Colors, long text, and identifiers span
the group width; Reset actions do not consume a column beside property rows.
All field containers can shrink without horizontal overflow. See the
[inspector row budget](ui-system-plan.md#inspector-row-budget) for the complete
alignment contract.

Inspector, text/visual, brand, and export colors use the shared `ColorPicker`;
there are no feature-level native color inputs. HSV, hex, and preset changes are
local drafts. Apply or valid Enter calls `onCommit` once; Cancel, Escape, outside
dismissal, owner disposal, or target/read-only changes discard the draft.
Invalid and unsupported values remain unchanged and are explained, not saved as
a plausible fallback. Editing guarantees six-digit opaque hex, not arbitrary
CSS-color conversion.

Domain adapters retain binding identity, gradient stops/geometry, pattern/image
discriminants, and separate opacity. Text tools capture a logical Lexical range
and validate it at commit; cancel restores selection without changing content.
Explicit commits split the active Yjs capture group before and after the
mutation; Undo therefore does not merge a color change with initialization or
adjacent collaborative edits. Native Lexical history uses the same explicit
push transaction.
Reset remains an explicit domain action. Numeric saturation/brightness fields
complement the keyboard HSV controls. Coarse-pointer swatches and the thin hue
track have 44px hit targets. A visible viewport below 480px switches the picker
to an owned sheet without dropping its draft.

Task dialogs use Confirm (384px), Form (448px), Chooser (640px), Review (896px),
or Studio (1152px) presets. The shell is unpadded: `DialogHeader`, `DialogBody`,
and `DialogFooter` own spacing, one scrolling body, and wrapping pinned actions.
Public lightbox and presenter reference dialogs share this lifecycle while
preserving their content-led and inverse presentation.

## Source Anchors

| Area                         | Source                                                      |
| ---------------------------- | ----------------------------------------------------------- |
| Global tokens                | `src/app/globals.css`                                       |
| UI class tokens              | `src/components/ui/tokens.ts`                               |
| UI primitives                | `src/components/ui/`                                        |
| Responsive application frame | `src/components/app-frame.tsx`                              |
| App shell view model         | `src/lib/app-shell/view-model.ts`                           |
| App shell navigation         | `src/lib/app-shell/navigation.ts`                           |
| App shell chrome/theme       | `src/lib/app-shell/chrome.ts`, `src/lib/app-shell/theme.ts` |
| Header visibility gate       | `src/lib/app-shell/header-gate.ts`                          |
| Right-surface reducer        | `src/lib/right-surface-coordinator.ts`                      |
| Anchored float geometry      | `src/lib/anchored-position.ts`                              |
| Pointer/viewport helpers     | `src/lib/pointer.ts`, `src/lib/mobile-viewport.ts`          |

## Layers

- `src/app/globals.css` owns app-chrome tokens, the Tailwind `@theme` bridge,
  base typography/prose, layout utilities, dark-mode overrides, and semantic
  z-index utilities.
- `src/components/ui/tokens.ts` owns reusable class tokens such as focus rings,
  gutter buttons, menu/panel chrome, and toolbar control states.
- `src/components/ui/` owns reusable primitives for toolbar buttons, panel
  surfaces, popover sections, field rows, icon action clusters, and status pills.
- Feature components compose these primitives with local layout only.

Transient primitive state follows the visible surface lifecycle. In particular,
`ColorPicker` treats a parent `disabled` transition as dismissal rather than
temporarily hiding an open picker, and its custom-color pointer listeners exist
only while that picker is visible. Clearing a form's busy state therefore never
reopens stale color UI or resumes a drag that began in a closed surface. Invalid
custom hex drafts expose `aria-invalid` plus programmatic format guidance;
blur does not silently validate, commit, or replace an invalid draft.
`Tooltip` remains visible while either pointer hover or keyboard focus owns it,
ignores focus movement within its trigger wrapper, and clears delayed show work
when detached. Escape remains an immediate dismissal regardless of ownership.
Interactive `Popover` focus capture runs once per opening, not once per render;
closing or detaching an open instance restores the configured target or the
original opener so focus cannot remain in removed panel content.
Nested `Tooltip`, `Popover`, and `FloatingSurface` layers consume Escape after
dismissing themselves, and the modal overlay stack honors that handled event so
one keypress unwinds exactly one layer. Stack ownership is queried from the
synchronous registry rather than a render-time snapshot, so a fresh Escape
immediately after nested teardown reaches the still-visible parent surface.
Modal focus capture likewise runs once per opening and restores only on close or
teardown, never on an open rerender. Initial capture precedes child portal
focus effects. Blocking scrims prevent their native pointer-down focus change
from overriding the restored opener.
`OverlayProvider` coordinates paint, dismissal, focus, inertness, and shared
body-scroll locking. Owned portals mount under their explicit parent branch and
use local stacking; an unrelated popup cannot out-rank an active modal. Tab
enumerates the participating branch, including child portals. Busy children
consume Escape rather than closing a parent. Focus restoration rejects
disconnected, disabled, and inert targets and can defer until closing inertness
is released. Stable portal mounts preserve drafts through fullscreen transitions;
an ancestor of the fullscreen element is never moved into its own descendant.
`SelectMenu` uses the semantic menu layer and releases parent-owned open-state
coordination when detached, including responsive toolbar replacement.
Placement measures full scroll content rather than a previous constrained
height, so a clipped menu cannot incorrectly stay below a bottom-edge trigger.
Every variant scrolls within its available viewport, even when the normal
288px menu cap is disabled, and keeps the keyboard-active option visible.
Portaled selects resolve their measured width and constrained height before
painting, including first mount and reopen, rather than visibly correcting an
initial trigger-only estimate. Every select variant opens below its anchor,
flips above only when it cannot fit below and the upper side has more room,
and scrolls within the chosen side's available height. The selected option affects internal scrolling only, never
the popup's position; changing the selection cannot move an unchanged anchor's
menu or make it overlap its trigger.
`SegmentedControl` keeps one enabled option in the tab order even when its
controlled value is missing or disabled, and arrow/Home/End navigation skips
disabled options while moving focus and selection together. `Switch` composes
caller click behavior before its controlled transition, honors cancellation,
and keeps `aria-checked` owned by controlled state. Likewise, an `IconButton`
with an explicit `active` state owns the matching `aria-pressed` value; callers
may supply `aria-pressed` directly only when `active` is omitted.
The same controlled-state rule applies to `ToolbarButton` and `Swatch`.
Swatches merge additive caller styles while keeping their `color` prop as the
rendered fill. `LoadingRegion` owns `role=status`, its busy state, and the
accessible label derived from `label`, so its visible contract and live
announcement cannot diverge through passthrough HTML attributes.

## App Shell And Responsive Surfaces

The app shell owns navigation, header visibility, account/workspace chrome, and
global utility slots such as keyboard shortcuts. Shell view models are derived
in `src/lib/app-shell/` so pages and components receive UI-ready state instead
of duplicating navigation or account logic.

The desktop shortcut-help instance owns the single global `?` listener. The
mobile drawer renders a trigger-only instance, so opening the drawer never
duplicates the help dialog or Escape handling. App-shell menus close on Escape
and restore focus to their opener. The user menu moves focus into its first
enabled action when opened, supports wrapping Arrow navigation plus Home/End,
opens at the last action with ArrowUp, and releases Tab without trapping focus.
Nested drawer, theme-listbox, and help-dialog surfaces unwind one layer at a
time.

The pure `rightSurfaceReducer` records when the slide editor is open, and
`shouldSuppressFloatPopover` hides the floating visual popover while the slide
editor owns the screen. This is a specific coordination rule, not a general
registry for history, inline comments, sharing or every right-side surface.

Document selection/table tools, visual controls, and shared anchored surfaces use
`computeAnchoredPosition` for DOM-free flip/shift/clamp rules.
`useFloatingPosition` observes delayed refs, anchor/content changes, scroll,
resize, and the visual viewport, releasing observers, listeners, and scheduled
frames on teardown. Surfaces retain purpose-specific placement preferences, not
independent observer lifecycles.

The inspector preserves its selected view and scroll position across docked and
sheet modes, selected from usable workbench width. Mobile has one identity/view
header and one close control. Version history is modal on narrow screens and a
nonmodal overlay on wide screens. Inline comments retain anchored, nonmodal
interaction while using the shared ownership and focus lifecycle. Document export
is a form popover/sheet, not a command menu; visual export uses Review anatomy
with explicit loading, unavailable, and error preview states.

Interactive Undo feedback hides while a modal owns interaction, and its remaining
six-second opportunity pauses rather than expiring behind that modal.

Pointer and viewport helpers are shared runtime utilities:

- `queryIsPointerFine` defaults to `true` on the server so first paint shows the
  full control set, then narrows after client pointer detection.
- `queryIsPointerCoarse` and `queryIsWideViewport` keep coarse-pointer and wide
  viewport decisions out of individual components.
- `resolveMobileViewportSize` and `mobileViewportCssVars` expose visual viewport
  dimensions and offsets as CSS variables for mobile browser chrome.

## Guardrails

Run `npm run design-system:check` before UI refactors. It is also part of
`npm run lint`.

The check rejects:

- raw numeric z-index utilities like `z-10` or `z-[999]`; use semantic utilities
  from the Tailwind bridge, such as `z-raised`, `z-canvas`, `z-dropdown`,
  `z-panel`, `z-modal`, `z-menu`, or `z-toast`;
- raw arbitrary hex color classes in feature components, such as
  `bg-[#ffffff]`; add or reuse a semantic token/theme utility instead.
- unknown literal semantic color utilities, such as `bg-ds-surface-muted`.
  The check parses script string/template literals and CSS `@apply` against
  `--color-ds-*` declarations in `globals.css`, including the shared UI layer,
  variants, directional borders and opacity modifiers. It covers background,
  text, border, ring, outline, divide, fill/stroke, accent/caret, decoration and
  gradient-stop colors. Comments, test files and incomplete dynamic fragments
  are excluded; dynamic class assembly and arbitrary CSS variables still need
  caller-level verification. Fix consumers rather than adding spelling aliases.
- native `<select>` elements in `src/app` and `src/components` feature code; use
  the shared `SelectMenu` primitive from `@/components/ui` so every dropdown
  shares one style, font, and keyboard/pointer behavior. The rule skips test
  files and the `src/components/ui/` primitives layer.
- static native JSX `<input type="color">` declarations in feature code,
  including multiline and string-expression attributes; use `ColorPicker` with
  the appropriate domain adapter. This AST guard does not claim coverage of
  dynamically constructed input types.

Pick the z tier by **what the surface is**, not by "what it must beat":
canvas/selection-anchored editing overlays use `canvas`; side panels use `panel`;
dialogs use `modal`; menus opened from inside a panel/dialog use `menu`; and
`tooltip` is reserved for the `Tooltip` primitive. The landed scale and its
historical migration live in [z-order-plan.md](z-order-plan.md). Owner-aware
paint/focus/portal ownership follows
[ui-system-plan.md](ui-system-plan.md#ownership-and-z-order). Global tier names
apply at roots; owned children use local stacking inside that root branch.

Raw palette values are allowed only in token/theme-owned files and visual-content
theme definitions.

High-contrast and forced-colors support is part of the chrome token contract:
critical editor affordances must keep visible outlines, borders, or system-color
fills when `forced-colors: active` disables shadows and translucent surfaces.

Reduced-motion support is also part of the shared chrome contract. Framer Motion
surfaces resolve their normal and reduced variants through
`src/components/motion/presets.ts`; CSS-only movement uses Tailwind
`motion-reduce:*` utilities. Reduced mode removes spatial movement, pulsing, and
smooth scrolling while preserving visible state changes and status content.

## Invariants

1. App chrome uses `--ds-*` tokens; visual content themes stay separate.
2. Shared primitives live under `src/components/ui/`; feature components compose
   them rather than redefining chrome styles.
3. Anchored surfaces share pure placement rules and observed floating geometry;
   ownership, not a globally privileged z-index, determines child interaction.
4. The right-surface reducer suppresses the visual popover while the slide
   editor is open; unrelated surfaces have their own state.
5. Pointer and viewport SSR defaults prefer complete controls on first paint and
   progressively adapt after mount.
6. Forced-colors/high-contrast modes use system colors for app/editor chrome
   tokens, with explicit outlines for focus, selection frames, handles, guides,
   filmstrip active states, mobile sheets, diagnostics, and present-mode HUDs.
7. Shared overlays, loading feedback, and spatial control transitions collapse
   to instant, static states when the user requests reduced motion.

## Primary Tests

- `scripts/check-design-system.test.mjs`
- `src/lib/app-shell/view-model.test.ts`
- `src/lib/app-shell/navigation.test.ts`
- `src/lib/app-shell/header-gate.test.ts`
- `src/lib/app-shell/theme.test.ts`
- `src/components/keyboard-shortcuts.test.tsx`
- `src/components/user-menu.test.tsx`
- `src/components/ui/color-picker.test.tsx`
- `src/components/ui/action-button.test.tsx`
- `src/components/ui/button.test.tsx`
- `src/components/ui/overlay-stack.test.tsx`
- `src/components/ui/use-floating-position.test.tsx`
- `src/lib/a11y/tabbable.test.ts`
- `src/lib/lexical/tool-mutations.test.ts`
- `src/app/app/use-optimistic-document-trash.test.tsx`
- `src/components/ui/popover.test.tsx`
- `src/components/ui/segmented-control.test.tsx`
- `src/components/ui/skeleton.test.tsx`
- `src/components/ui/swatch.test.tsx`
- `src/components/ui/switch.test.tsx`
- `src/components/ui/tooltip.test.tsx`
- `e2e/ui-matrix/app-shell-ui.spec.ts`
- `src/lib/right-surface-coordinator.test.ts`
- `src/lib/anchored-position.test.ts`
- `src/lib/pointer.test.ts`
- `src/lib/mobile-viewport.test.ts`
