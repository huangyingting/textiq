---
type: "reference"
status: "current — consolidation implemented; evidence limits recorded"
last_updated: "2026-10-25"
description: "Evidence inventory for TextIQ's consolidated UI design: overlay ownership, dialog and panel families, native color inputs, token drift, and verification limits."
---

# UI Design Audit

## Scope And Evidence

This examination covers the current working tree after the primary UI migration
and recovery/history/template consolidation. It is not a review of only the
branch diff. The resulting design and all future work live in the single
[UI system plan](ui-system-plan.md). [Design system](design-system.md) describes
implemented behavior; this inventory records evidence and remaining
inconsistencies, not another set of design rules.

The declaration counts and finding table preserve the **pre-C0 audit baseline**.
The [C0 disposition](#c0-disposition) and [consolidation disposition](#consolidation-disposition)
record the repairs. The [current acceptance ledger](#current-surface-acceptance)
supersedes the historical implementation descriptions below.

The audit combined a TypeScript AST inventory of production `.ts`/`.tsx` files
under `src/app` and `src/components`, parsed CSS token declarations, direct reads
of surface implementations and their callers, schema review, and existing test
contracts. Tests and specimens are excluded from the counts below. These are
**source declarations**, not distinct user journeys or simultaneously mounted
elements; conditional branches, reusable fields, and exported helpers can
multiply or never render a declaration.

| Declaration                                             |  Count | Interpretation                                                                          |
| ------------------------------------------------------- | -----: | --------------------------------------------------------------------------------------- |
| `Dialog`                                                |     21 | Feature call sites using the shared modal wrapper                                       |
| Direct feature `ModalSurface`                           |      1 | Account deletion; the wrapper's own use is excluded                                     |
| Explicit `role="dialog"` outside shared UI              |     15 | Includes editor roots, inline comments, and floating surfaces, not just modal dialogs   |
| `FocusTrapped`                                          |      6 | Presentation-local wrapping sites; separate from shared modal focus management          |
| `Popover` / `FloatingSurface`                           | 12 / 7 | Shared anchored surfaces, with caller-specific placement and layering                   |
| `SelectMenu`                                            |     54 | Shared custom select adoption; no native `select` declarations found in this scope      |
| `ColorPicker` / `EditorColorField`                      |  8 / 9 | Custom picker call sites versus wrappers still backed by native color input             |
| Native `input type="color"`                             |     10 | Five files; a reused declaration can create many visible fields                         |
| Referenced color token names absent from the CSS bridge |     13 | Literal utility references; not an exhaustive audit of dynamic classes or CSS variables |

The original audit was source-based. Subsequent implementation includes source,
secure seeded-route, and actual rendered-module checks recorded below. These
are evidence for named scenarios, not every overlay/content/locale combination.
Historical source risks are not presented as current browser failures.

## What Already Works

The primary layout is no longer the old collection of unrelated dashboard
cards. Route-aware navigation, neutral themes, compact shared controls, the
288px inspector, grouped geometry/typography, flat popup-toolbar treatment,
custom selects, recovery pages, history rows, and the template grid are present.
They are the baseline to preserve, not pending wholesale replacements.

The shared overlay registry already orders Escape handling by registered
parent/child relationships and shares body-scroll locking. Modal focus capture
survives open rerenders and restores on close/unmount. Select menus support
typeahead, disabled-option skipping, Home/End, and focus restoration. These
behaviors have focused tests; consolidation should extend their coverage rather
than replace the foundation.

The custom color picker is real: it already has presets, HSV pointer/keyboard
controls, hex draft validation, busy-state dismissal, and drag-listener cleanup.
The gap is adoption plus value/ownership/transaction contracts, not the absence
of a picker.

## Findings

The table records the initial findings, before C0. **Observed** means directly
established by source or declarations at that baseline.
**Risk** means the mechanism exists but its user-visible outcome still needs a
focused rendered reproduction. Priority and implementation sequencing are in
the plan.

| ID  | Classification  | Finding and consequence                                                                                                                                                                                                                                                                                                                                                           | Source anchors                                                                                                                                                                                                                                                                                                                     |
| --- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01 | Observed        | Token spelling is not consistently tied to actual declarations. Diagnostics, source review, stage backgrounds, and some controls reference missing semantic colors; the guard does not check token existence.                                                                                                                                                                     | [CSS bridge](../../src/app/globals.css#L529), [diagnostics](../../src/components/presentation/deck-diagnostics-review.tsx#L22), [guard](../../scripts/check-design-system.mjs#L12)                                                                                                                                                 |
| F02 | Observed + risk | Escape registration and CSS paint ordering are different systems. `OverlayProvider` does not assign paint order or make the background inert. Each modal still has its own DOM-descendant Tab trap, which does not model owned portals. Shared nesting works for tested Escape cases, but that does not prove nested focus/paint containment.                                     | [registry and traps](../../src/components/ui/overlay-stack.tsx#L25), [existing tests](../../src/components/ui/overlay-stack.test.tsx#L56)                                                                                                                                                                                          |
| F03 | Observed + risk | Hand-built dialogs use local traps, key listeners, backdrops, and scroll locks outside the registry. AI preview renders diagnostics inside its modal without registering a child scope. Visual export has its own window Escape listener.                                                                                                                                         | [AI review](../../src/components/presentation/deck-generation-preview.tsx#L448), [diagnostics](../../src/components/presentation/deck-diagnostics-review.tsx#L57), [export](../../src/components/visual/export-dialog.tsx#L234), [local trap](../../src/lib/a11y/use-focus-trap.ts#L17)                                            |
| F04 | Observed + risk | Several tier assignments warrant hit-testing: mobile document export assigns its scrim `overlay` but its sheet `dropdown`; the slide stage/inspector host conditionally becomes `modal`; selects always portal at `menu`, regardless of owner. Static tier names alone cannot establish which child is actually topmost.                                                          | [document export](../../src/components/editor/document-export-button.tsx#L381), [stage host](../../src/components/presentation/slide-editor.tsx#L2945), [select portal](../../src/components/ui/select-menu.tsx#L458)                                                                                                              |
| F05 | Observed        | Modal anatomy varies substantially. The shared shell contributes `p-6`, while conflict content adds `p-5` and brand deletion adds another `p-6`. Workspace creation puts primary before Cancel; most confirmations do the opposite. Titles, gaps, close controls, and action sizes vary.                                                                                          | [modal default](../../src/components/ui/overlay-stack.tsx#L286), [conflict](../../src/components/presentation/conflict-recovery-dialog.tsx#L173), [brand delete](../../src/app/app/brands/brand-studio.tsx#L970), [workspace creation](../../src/app/app/workspaces/create-workspace-button.tsx#L113)                              |
| F06 | Observed        | Mobile inspector adds a title, panel chips, and close button around `InspectorShell`, which already has identity, view selection, and close controls. The desktop shell is compact, but the mobile host duplicates navigation/header responsibility.                                                                                                                              | [sheet header](../../src/components/presentation/slide-editor-dialogs.tsx#L116), [inspector header](../../src/components/presentation/inspector/inspector-shell.tsx#L1335)                                                                                                                                                         |
| F07 | Observed        | Native color controls remain in slide background/accent, effects/shadows, deck chrome, brand-kit authoring, and the shared inspector field. The custom picker accepts only six-digit hex for its editable model, despite a broader string prop; unsupported values use its fallback.                                                                                              | [color inventory](#native-color-inventory), [picker conversion and props](../../src/components/ui/color-picker.tsx#L67)                                                                                                                                                                                                            |
| F08 | Observed + risk | `ColorPicker` emits `onChange` during each drag/valid hex edit, with no distinct preview/commit/cancel interface. Presentation handlers forward style updates to `onDeckChange`. Its `preserveSelection` mode deliberately skips focus management. Neither this interface nor its current tests establishes one undo transaction or keyboard access while preserving selection.   | [picker interaction](../../src/components/ui/color-picker.tsx#L283), [style handlers](../../src/components/presentation/inspector-command-handlers.ts#L360), [picker tests](../../src/components/ui/color-picker.test.tsx#L66)                                                                                                     |
| F09 | Observed + risk | Portal containment follows `aria-labelledby` back to a trigger. Selects supply that relationship; `FloatingSurface` does not expose it and color pickers label their panel with `aria-label`. The color picker's comment about a `data-ds-floating` exception is broader than the actual containment implementation. A nested picker needs an ownership-specific click-away case. | [containment](../../src/components/ui/floating-target.ts#L1), [surface](../../src/components/ui/floating-surface.tsx#L146), [picker portal](../../src/components/ui/color-picker.tsx#L498)                                                                                                                                         |
| F10 | Observed        | `EditorSidePanel` supplies a portal, dialog role, header, and width, but no initial-focus, Escape, or return-focus behavior. The history caller does not add those hooks. The right-surface reducer only suppresses visual controls while the slide editor is open; it does not coordinate all history/comment/share surfaces.                                                    | [side panel](../../src/components/editor/side-panel.tsx#L8), [history caller](../../src/app/app/documents/[id]/version-history-panel.tsx#L175), [reducer](../../src/lib/right-surface-coordinator.ts#L16)                                                                                                                          |
| F11 | Observed + risk | Placement implementations overlap: shared anchored geometry exists, while popover/color/select/tooltip modules have their own measurement rules. Clamping a position does not make an oversized surface fit. Several popovers have fixed widths, and tooltips use `whitespace-nowrap`.                                                                                            | [popover](../../src/components/ui/popover.tsx#L136), [floating clamp](../../src/components/ui/floating-surface.tsx#L111), [tooltip](../../src/components/ui/tooltip.tsx#L135), [slide master](../../src/components/presentation/slide-editor-top-toolbar.tsx#L247)                                                                 |
| F12 | Observed + risk | Dense/touch/state contracts are uneven. The custom color grid is eight columns in 216px, without the `ds-option` coarse-target hook; ghost selects do not receive the explicit focus token used by field/flat selects. Discard uses on-accent text on a danger fill, and Undo toast uses ordinary secondary/accent colors on an inverse surface.                                  | [picker grid](../../src/components/ui/color-picker.tsx#L587), [select trigger](../../src/components/ui/select-menu.tsx#L408), [discard](../../src/components/presentation/use-slide-editor-shell-controller.tsx#L106), [toast](../../src/app/app/document-list-undo-toast.tsx#L11), [coarse rules](../../src/app/globals.css#L257) |

### C0 Disposition

**F01 is resolved for literal color utilities.** All 13 missing names listed
below have been replaced with existing tokens, not aliases. The guard now parses
actual `@theme` declarations and checks script literals and CSS `@apply`,
including shared UI. The current scan reports zero unknown literal semantic
color utilities. Conflict recovery's obsolete arbitrary text variables and raw
status palette have also been replaced. Dynamic class fragments and arbitrary
CSS variables are not covered by the new rule.

**F12 was partially resolved by C0.** Discard uses on-danger text, and Undo has
matched inverse foreground/background/metadata/border/focus tokens and an
underlined action. Picker touch targets and ghost-select focus were subsequently
completed in consolidation.
Diagnostic badges do not stack a second translucent fill over tinted rows.

The [C0 verification record](ui-system-plan.md#c0-implementation-and-verification)
reports 2,019 passing source/script tests, modified-file formatting/lint, full
typecheck, the guard, and 24 actual-module Chromium cases using the real compiled
stylesheet. Populated before captures were taken first. Sampled ordinary
light/dark text pairs reach at least 4.60:1 contrast; forced-color pairs reach
19.56:1, with keyboard-visible Undo focus. These checks do not approve nested
overlays, seeded route workflows, every theme, mobile, zoom or localization.

### Consolidation Disposition

C1–C6 are implemented. No finding below remains pending code migration; the
verification limits are preserved in the acceptance ledger rather than called
exhaustive visual approval.

| Finding | Current implementation                                                                             | Evidence                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| F02     | Registry-owned paint branches, active-modal inertness and portal-aware focus                       | Overlay tests; Chromium/Firefox nested hit-testing, Tab and one-Escape fixtures               |
| F03     | Task, review, export, public and presenter dialogs use shared owned lifecycle                      | Dialog/review/export source tests; diagnostics and presenter route cases                      |
| F04     | Scrim and surface share an owner; child portals use local stacking                                 | Mobile sheet/export/inspector routes; nested hit-testing and fullscreen fixtures              |
| F05     | Unpadded presets with shared header/body/footer; consistent safe action order                      | Dialog-owner source tests; template/account/workspace/destructive route cases                 |
| F06     | Mobile inspector owns one header and view selector                                                 | Focus/mobile route case across Design/Notes; inspector render tests                           |
| F07     | Zero native color declarations; unsupported authored values are preserved                          | Design-system AST guard; picker/domain adapter tests                                          |
| F08     | Local drafts, explicit Apply/reset, captured text ranges and isolated Yjs capture                  | Picker tests; gradient/stroke preservation tests; real text-color Cancel/Apply/one-Undo route |
| F09     | Explicit owner branch replaces trigger-label heuristics                                            | Containment tests; nested modal/popover/color browser interactions                            |
| F10     | History/side-panel focus, Escape and responsive modality; owned inline comments                    | History/comments secure routes; side-panel and comment lifecycle tests                        |
| F11     | Shared observed geometry and viewport constraints; short-height color sheet                        | Geometry cleanup tests; responsive, fullscreen and simulated keyboard fixtures                |
| F12     | 44px coarse targets, thin hue line, explicit select focus, inverse feedback and forced-color pairs | Touch dimensions/hit-testing; inspected forced-color captures; Undo modal-pause tests         |

The original declaration counts remain historical. The current guard reports
zero unknown literal semantic color utilities and zero feature-level native
color inputs. This is not a census of dynamic CSS fragments or a new color
schema.

### Token Drift Detail

The 13 absent `--color-ds-*` names at the initial audit were:

- `ds-surface-muted`, `ds-surface-2`, `ds-surface-subtle`,
  `ds-surface-recessed`, `ds-border`;
- `ds-status-error-fill`, `ds-status-error-text`, `ds-status-error-subtle`;
- `ds-status-warning-fill`, `ds-status-warning-text`,
  `ds-status-warning-subtle`;
- `ds-status-success-subtle`, `ds-status-success-text`.

Actual declarations use the existing `surface-*`, `border-subtle/strong`, and
`danger/warning/success-{surface,border,text}` families. Representative consumers
included `deck-diagnostics-review.tsx`, `export-preflight-dialog.tsx`,
`source-review-panel.tsx`, and the inspector. C0 repairs these references;
measured contrast is limited to the sampled states above. The obsolete conflict
recovery `text-[--ds-text]` variables were outside the original count and have
also been repaired.

## Surface Ledger

The descriptions in this section are the **historical audit baseline**, not
the current implementation. The acceptance ledger below records their current
disposition. These rows identify dialog, panel, and transient families, including
purpose-specific public/presenter surfaces. A shared shell does not imply a
shared layout, and a `role="dialog"` is not evidence of modality.

### Dialogs And Blocking Workflows

| ID  | Surface / source owner                                                                                                                                                                   | Current implementation and distinguishing behavior                                                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| D01 | [Document template picker](../../src/components/template-picker-dialog.tsx)                                                                                                              | Shared Dialog; recently compacted header/footer and scrolling grid; creation busy/restore-focus behavior retained          |
| D02 | [Document delete and rename](../../src/app/app/document-card.tsx)                                                                                                                        | Two shared Dialog sites; delete moves to trash, rename is a form; 36px/large actions and substantial footer gaps remain    |
| D03 | [Trash restore and permanent delete](../../src/app/app/trash/trash-list.tsx)                                                                                                             | One shared confirmation declaration with action-specific copy, retry and return focus                                      |
| D04 | [Create workspace](../../src/app/app/workspaces/create-workspace-button.tsx)                                                                                                             | Shared Dialog; large title/input/action sizing; primary-first equal-width actions                                          |
| D05 | [Remove member and transfer ownership](../../src/app/app/workspaces/[id]/members-list.tsx)                                                                                               | Two shared dialogs; distinct consequences, mutation locks, retry and explicit restore targets                              |
| D06 | [Delete or leave workspace](../../src/app/app/workspaces/[id]/workspace-settings.tsx)                                                                                                    | Shared role-dependent confirmation; preserves authored documents; busy/error handling                                      |
| D07 | [Revoke invitation](../../src/app/app/workspaces/[id]/invite-link-manager.tsx)                                                                                                           | Shared Dialog; explanatory permission consequences, retry and restore target                                               |
| D08 | [Delete account](../../src/app/app/settings/delete-account-form.tsx)                                                                                                                     | Direct ModalSurface; typed confirmation and duplicate-submission protection                                                |
| D09 | [Delete brand](../../src/app/app/brands/brand-studio.tsx)                                                                                                                                | Shared Dialog with independently padded content; busy/error handling                                                       |
| D10 | [Replace imported content](../../src/app/app/documents/[id]/import-plugin.tsx)                                                                                                           | Shared Dialog with mobile bottom alignment and sticky action row; parsed import held until confirmation                    |
| D11 | [Global shortcuts](../../src/components/keyboard-shortcuts.tsx)                                                                                                                          | Shared Dialog; scrolling grouped catalog and local close glyph                                                             |
| D12 | [Canvas shortcuts](../../src/components/presentation/keyboard-shortcut-help-dialog.tsx)                                                                                                  | Shared Dialog; two-column groups, separate focus fallback logic, no shared body-height contract                            |
| D13 | [Slide command palette](../../src/components/presentation/slide-command-palette.tsx)                                                                                                     | Shared Dialog; combobox/listbox, grouped metadata, disabled reasons and bounded result list                                |
| D14 | [Create slides chooser/progress](../../src/components/editor/slide-editor-open-dialog.tsx)                                                                                               | Shared Dialog; generation/derive choices, cancelable loading, preparation and no-content states                            |
| D15 | [AI slide review](../../src/components/presentation/deck-generation-preview.tsx)                                                                                                         | Shared Dialog; thumbnail comparison, regenerate/derive/apply actions; nested diagnostics is custom                         |
| D16 | [Brand-kit authoring](../../src/components/presentation/brand-kit-authoring-dialog.tsx)                                                                                                  | Wide shared Dialog with content-owned authoring layout and native color/text pairs                                         |
| D17 | [Save conflict](../../src/components/presentation/conflict-recovery-dialog.tsx)                                                                                                          | Shared Dialog plus inner padding; Keep mine / Use server / Keep editing workflow; operation lock and errors                |
| D18 | [Discard unsaved slides](../../src/components/presentation/use-slide-editor-shell-controller.tsx)                                                                                        | Shared Dialog; pill action anatomy remains; on-danger foreground repaired in C0                                            |
| D19 | [Present-open recovery](../../src/components/editor/present-button.tsx)                                                                                                                  | Shared Dialog; explanation, bounded diagnostic count, local Close action                                                   |
| D20 | [Presentation export preflight](../../src/components/presentation/export-preflight-dialog.tsx)                                                                                           | Shared Dialog with own header/body/footer; blockers/warnings and explicit continue gate                                    |
| D21 | [Add slide](../../src/components/presentation/slide-editor.tsx#L2707), [dialog helper](../../src/components/presentation/slide-editor-dialogs.tsx#L193)                                  | Duplicate source compositions of backdrop, local focus wrapper, and wide template chooser; not two assumed runtime dialogs |
| D22 | [Choose visual in document overlay](../../src/components/editor/slide-editor-button.tsx#L138), [slide route](../../src/app/app/documents/[id]/slides/slide-editor-route-client.tsx#L121) | Two custom chooser implementations with different Escape handling; local focus traps                                       |
| D23 | [Deck diagnostics review](../../src/components/presentation/deck-diagnostics-review.tsx)                                                                                                 | Custom dialog; grouped diagnostic cards and navigation/actions; local wrapper in editor, direct nesting in AI review       |
| D24 | [Visual export](../../src/components/visual/export-dialog.tsx), [shell](../../src/components/visual/export-workflow-chrome.tsx)                                                          | Body portal, custom scrim/header, independent Escape, local options/preview, nested custom picker and download busy gate   |
| D25 | [Shared-reading lightbox](../../src/app/share/[shareId]/share-lightbox.tsx)                                                                                                              | Custom portal with SVG cloning, own scroll lock/Tab handling/return focus; reading layout is intentional                   |
| D26 | [Presenter help and slide overview](../../src/components/presentation/present-mode/presenter-tools.tsx)                                                                                  | Two custom local overlays inside presenter UI; inverse palette, independent large cards and headings                       |

### Panels, Menus, And Contextual Tools

| ID  | Surface / source owner                                                                                                                                                                                                                                           | Current implementation and distinguishing behavior                                                                                                          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P01 | [Inspector](../../src/components/presentation/inspector/inspector-shell.tsx) and [desktop/mobile host](../../src/components/presentation/slide-editor-dialogs.tsx)                                                                                               | Desktop region; mobile custom modal sheet. Design, Notes, Source, Layers and Diagnostics remain available; mobile host duplicates header/view navigation    |
| P02 | [Slide master](../../src/components/presentation/inspector/deck-chrome-panel.tsx) / [toolbar host](../../src/components/presentation/slide-editor-top-toolbar.tsx#L247)                                                                                          | 352px portal popover, scrolled content, deck/default/override fields and native colors                                                                      |
| P03 | [Version history](../../src/app/app/documents/[id]/version-history-panel.tsx)                                                                                                                                                                                    | 384px maximum right overlay; flat rows, local restore confirmation and scroll region; not a shared modal lifecycle                                          |
| P04 | [Inline comments](../../src/app/app/documents/[id]/inline-comments-layer.tsx)                                                                                                                                                                                    | Anchored 240px dialog-role card, measured viewport bounds, own Escape capture; threads/edit/reply/resolve state and fixed-size textareas                    |
| P05 | [Visual controls](../../src/app/app/documents/[id]/visual-context-popover.tsx)                                                                                                                                                                                   | Categorized drill-down; canvas FloatingSurface or embedded panel mode; selection/source/generation controls and custom colors                               |
| P06 | [Mobile editing](../../src/app/app/documents/[id]/mobile-editing-sheet.tsx), [text formatting](../../src/app/app/documents/[id]/mobile-text-format-section.tsx)                                                                                                  | Shared BottomSheetSurface; embedded tools and explicit nested-menu color layer                                                                              |
| P07 | [Document style](../../src/app/app/documents/[id]/lexical-editor.tsx#L135) and [share](../../src/app/app/documents/[id]/share-button.tsx#L446)                                                                                                                   | Two anchored form popovers; style is 320px/nonportal, share is 320px/portal with measured height constraint                                                 |
| P08 | [Document export](../../src/components/editor/document-export-button.tsx)                                                                                                                                                                                        | Local desktop menu/mobile sheet with format settings inside menu semantics and independent dismissal                                                        |
| P09 | [Document selection toolbar](../../src/app/app/documents/[id]/floating-text-toolbar.tsx), [table controls](../../src/app/app/documents/[id]/table-controls.tsx)                                                                                                  | Anchored tools preserving editor selection; shared custom picker and table action popover                                                                   |
| P10 | [Insert menu](../../src/app/app/documents/[id]/insert-menu.tsx), [block generation](../../src/app/app/documents/[id]/block-spark.tsx), [icon picker](../../src/app/app/documents/[id]/icon-picker.tsx), [tags](../../src/app/app/documents/[id]/tag-control.tsx) | Command/listbox/contextual input families with feature-owned selection and positioning                                                                      |
| P11 | [Slide selection toolbar](../../src/components/presentation/toolbar/floating-toolbar.tsx), [node context menu](../../src/components/presentation/stage-context-menu.tsx)                                                                                         | Compact actions, font/select/color children, link editor and From document menu; stage selection must survive interaction                                   |
| P12 | [Theme picker](../../src/components/presentation/theme-preview-picker.tsx), [guides](../../src/components/presentation/precision-guides-controls.tsx)                                                                                                            | Searchable preview popover versus editable guide list; different focus/height/width options                                                                 |
| P13 | [Slide toolbar](../../src/components/presentation/slide-editor-top-toolbar.tsx), [footer](../../src/components/presentation/slide-editor-footer.tsx)                                                                                                             | Export, overflow commands, zoom and status popovers; some are actions, others mix information and controls                                                  |
| P14 | [Mobile navigation](../../src/components/mobile-nav-menu.tsx), [user menu](../../src/components/user-menu.tsx), [language](../../src/components/language-switcher.tsx), [theme mode](../../src/components/theme-mode-button.tsx)                                 | Shared drawer plus purpose-specific menu/select controls; account/shortcut ownership already coordinated                                                    |
| P15 | [Editor overlay](../../src/components/editor/slide-editor-button.tsx#L101), [slide editor root](../../src/components/presentation/slide-editor.tsx#L2676)                                                                                                        | Full-workbench dialog roles are distinct from task modals; document overlay also locks root/body independently                                              |
| P16 | [Undo toast](../../src/app/app/document-list-undo-toast.tsx), [Tooltip](../../src/components/ui/tooltip.tsx)                                                                                                                                                     | Body portals at toast/tooltip tiers; toast is pill-shaped/inverse with an interactive action; tooltip is noninteractive, unwrapped and not owner-registered |

### Page And State Families

| Family                                         | Current state and evidence limit                                                                                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library, workspace lists, trash, Brand Studio  | Shared compact frame/page composition is present. Confirmation and authoring interiors remain individually inventoried above                                            |
| Account, billing, member/invite administration | Continuous sections and compact shared controls are present; form/dialog density still varies                                                                           |
| Document and visual editing                    | Task-owned header and content area are present. Contextual tools, comments, export and history do not share a single lifecycle                                          |
| Slide workbench                                | Grouped inspector and improved toolbar are present. Stage-local layers, mobile sheets, custom dialogs and generated/source states need cross-surface ownership evidence |
| Homepage, auth, join, recovery                 | Purpose-specific entry layout is present; not intended to be squeezed into workbench density                                                                            |
| Share, embed, present, visual gallery          | Content-led layouts are retained; lightbox and presenter chrome are separate families, not proof of app-modal consistency                                               |
| Loading, empty, error, read-only, busy         | Recovery/history/template layouts were recently checked; localization, forced colors and zoom are not approved for every remaining surface                              |

## Current Surface Acceptance

All D01–D26 and P01–P16 are implemented. **Unit** below means the named source
tests were executed in the full source suite. **Route** means a secure seeded
production Chromium workflow, not a screenshot-only fixture. **Module** means
actual shared modules rendered with the compiled stylesheet in an isolated
Chromium/Firefox fixture. A unit or shared-module result does not imply a
task-specific visual capture.

Route spec names are relative to `e2e/`; source test names refer to the
corresponding source owner above unless another location is stated. The plan's
[verification record](ui-system-plan.md#c1c6-implementation-and-verification)
records commands/results and remaining environment limits.

| ID  | Implemented composition                                               | Named acceptance evidence and limits                                                                                                                           |
| --- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 | Chooser shell, one scrolling template grid, pinned actions            | Route: `documents/template-creation.spec.ts`, failure/retry/busy, backdrop/Escape focus, 320px and persistence                                                 |
| D02 | Confirm/Form document delete/rename anatomy                           | Unit: `document-card.test.tsx`; route: `ui-matrix/dashboard-document-lifecycle-ui.spec.ts`                                                                     |
| D03 | Shared reversible/permanent-delete confirmation                       | Unit: `trash-list.test.tsx`; route: `ui-matrix/dashboard-document-lifecycle-ui.spec.ts`                                                                        |
| D04 | Compact workspace form, Cancel then primary                           | Unit: `create-workspace-button.test.tsx`; route: `ui-matrix/workspace-lifecycle-ui.spec.ts`                                                                    |
| D05 | Member removal/transfer confirmations retain permission consequences  | Unit: `members-list.test.tsx`; route: `ui-matrix/workspace-lifecycle-ui.spec.ts`                                                                               |
| D06 | Role-dependent delete/leave confirmation                              | Unit: `workspace-settings.test.tsx`; route: `ui-matrix/workspace-lifecycle-ui.spec.ts`                                                                         |
| D07 | Invitation revoke confirmation with retry/restore focus               | Unit: `invite-link-manager.test.tsx`; route: `ui-matrix/workspace-lifecycle-ui.spec.ts`                                                                        |
| D08 | Form shell, typed account confirmation and mutation lock              | Unit: `delete-account-form.test.tsx`; route: `ui-matrix/account-lifecycle-ui.spec.ts`                                                                          |
| D09 | Single-padded brand delete confirmation                               | Unit: `brand-studio.test.tsx`; route: `ui-matrix/workspace-billing-brand-ui.spec.ts`                                                                           |
| D10 | Import confirmation with one body/action region                       | Unit: `import-plugin.test.tsx`; task-specific native file-import browser capture remains G4                                                                    |
| D11 | Shared scrolling shortcut reference                                   | Unit: `keyboard-shortcuts.test.tsx`; route: `ui-matrix/app-shell-ui.spec.ts`                                                                                   |
| D12 | Shared canvas shortcut reference and fallback focus                   | Unit: `keyboard-shortcut-help-dialog.test.ts`; route: `presentation/focus-and-mobile-controls-regression.spec.ts`                                              |
| D13 | Chooser/command shell with semantic combobox/listbox                  | Unit: `slide-command-palette.test.ts`; long-result browser capture remains G4                                                                                  |
| D14 | Owned create/progress task with real cancel policy                    | Unit: `slide-editor-button-lifecycle.test.tsx`; credential-backed generation is G3                                                                             |
| D15 | Shared AI review with registered diagnostics child                    | Unit: `deck-generation-preview.test.ts`; module: nested real diagnostics; complete provider-backed review journey is G3                                        |
| D16 | Studio authoring with raw/token-aware custom color fields             | Unit: `brand-kit-authoring-panel.test.ts`; route: `presentation/presentation-controls.spec.ts` custom-theme authoring                                          |
| D17 | Review/confirmation conflict task, one padding owner                  | Unit: `conflict-recovery-dialog.test.ts`; module: populated failed-save capture; live two-client conflict capture remains G4                                   |
| D18 | Safe destructive discard action and shared shell                      | Unit: `use-slide-editor-shell-controller.test.ts`; module: populated discard and danger contrast                                                               |
| D19 | Shared present-open recovery task                                     | Unit: `present-button.test.tsx`; each malformed-deck browser variant remains G4                                                                                |
| D20 | Review preflight with pinned decision actions                         | Unit: `slide-editor-export-preflight.test.ts`; route: `presentation/present-export.spec.ts`                                                                    |
| D21 | Add-slide Studio inside the owned editor branch                       | Unit: add-slide/inspector render suites; route: `presentation/presentation-controls.spec.ts`                                                                   |
| D22 | Shared chooser shell in document-overlay and slide-route compositions | Unit: `slide-editor-button-lifecycle.test.tsx` and presentation render suites; each chooser/error capture remains G4                                           |
| D23 | Shared diagnostics review with safe focus return                      | Unit: `deck-diagnostics-review.test.ts`; route: `presentation/presentation-controls.spec.ts` navigation/repair/reload and empty state                          |
| D24 | Owned export form, options/preview panes and explicit preview states  | Unit: `export-dialog.test.tsx`, stale completion, URL teardown, failure/entitlement/busy/color cases; each format's visual capture remains G4                  |
| D25 | Owned public media dialog, public restrictions unchanged              | Unit: `share-lightbox.test.tsx`; route: `ui-matrix/public-render-ui.spec.ts`                                                                                   |
| D26 | Inverse shared presenter help/overview lifecycle                      | Unit: presenter-tools/present-mode suites; route: `presentation/present-export.spec.ts`, including owned fullscreen help                                       |
| P01 | Docked inspector or one-header task sheet                             | Unit: inspector render suites; route: `presentation/focus-and-mobile-controls-regression.spec.ts`                                                              |
| P02 | Constrained master form popover, custom domain color fields           | Unit: inspector panel/helper suites and `editor-primitives.test.ts`; task-specific long master capture remains G4                                              |
| P03 | Owned history overlay; narrow modal mode and scroll region            | Unit: `side-panel.test.tsx`; route: `ui-matrix/document-metadata-history-ui.spec.ts` restore/failure/reload                                                    |
| P04 | Owned, focus-restoring anchored comment card                          | Unit: `inline-comments-layer.test.tsx`; route: `ui-matrix/document-comments-lifecycle-ui.spec.ts`, owner/viewer retry/persistence and coarse-pointer placement |
| P05 | Owned canvas tools or embedded visual-control mode                    | Unit: visual-context suites; route: `ui-matrix/document-editor-ui.spec.ts` focus transfer and Escape                                                           |
| P06 | Shared mobile sheet with owned color child                            | Unit: `mobile-text-format-section.test.tsx`; route: `ui-matrix/document-editor-ui.spec.ts`, picker then sheet Escape                                           |
| P07 | Constrained style/share form popovers                                 | Unit: editor/share source suites; route: `ui-matrix/document-sharing-lifecycle-ui.spec.ts`                                                                     |
| P08 | Document export form-dialog/sheet, native format action buttons       | Unit: `document-export-button.test.tsx`; route: `presentation/present-export.spec.ts`                                                                          |
| P09 | Selection-preserving text/table tools                                 | Unit: `floating-text-toolbar.test.tsx`, `table-controls.test.tsx`, `tool-mutations.test.ts`; route: `ui-matrix/document-editor-ui.spec.ts`                     |
| P10 | Flat insertion/tag/icon controls retaining domain selection           | Unit: `insert-menu.test.tsx`, `icon-picker.test.tsx`, `tag-control.test.tsx`; route: slash insertion and metadata/history; icon-grid visual variants remain G4 |
| P11 | Owned slide toolbar/select/color/context branches                     | Unit: toolbar/inspector render suites; route: `presentation/presentation-controls.spec.ts`; module: nested custom colors                                       |
| P12 | Constrained theme/guide task popovers                                 | Unit: `precision-guides-controls.test.tsx` and theme suites; route: `presentation/presentation-controls.spec.ts` theme/guide focus cycles                      |
| P13 | Flat command menus versus form/status popovers                        | Unit: toolbar/footer suites; route: focus/mobile, diagnostics and present/export specs                                                                         |
| P14 | Root-aware drawer/account/locale/theme tools                          | Unit: shell/user/select suites; route: `ui-matrix/app-shell-ui.spec.ts` and `auth-public-ui.spec.ts`                                                           |
| P15 | Full-workbench owner distinct from task modals                        | Unit: `slide-editor-button-lifecycle.test.tsx`; route: focus/mobile editor close and document navigation                                                       |
| P16 | Owner-aware bounded tooltips and inverse, modal-paused Undo           | Unit: shared UI and `use-optimistic-document-trash.test.tsx`; module: inverse contrast/focus; route: dashboard trash/Undo                                      |

### Remaining Validation Limits

| ID  | Limit                                                             | Existing evidence / follow-up                                                                                                    |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Real software keyboard, screen readers and physical touch devices | Chromium touch and VisualViewport simulation pass; manually test OS keyboard/AT combinations                                     |
| G2  | Every locale/theme/content combination                            | Light/dark, forced colors and long Chinese/English labels sampled; broader localization remains release QA                       |
| G3  | Real AI provider generation and resulting full review journey     | Source tests preserve progress/cancel/review behavior; run with an authorized configured provider rather than bypass credentials |
| G4  | Task-specific visual permutations not individually captured       | Named source and route acceptance above is not exhaustive per-format/busy/error/long-content visual approval                     |

Firefox is additional actual-module evidence, not a claim that the secure
production route matrix ran in Firefox or that WebKit was tested. Simulated
keyboard geometry is not a real OS keyboard. Actual Chromium 200% tab zoom
(`getZoom() = 2`, DPR 2) separately verifies long-label dialog and nested-color
footer reachability; it is not inferred from a narrow viewport. Findings fixed during validation
include fullscreen ancestor reparenting, mobile Escape interception, color
capture merging with collaborative initialization, and backdrop pointer focus
overriding restoration. Full-content select measurement prevents bottom-anchored
menus from becoming trapped in a previously clipped height. Short coarse-pointer
viewports retain a scrollable menu even without the normal height cap;
keyboard-active choices stay visible in every select variant.

## Native Color Inventory

This table preserves the original ten native declarations. Current feature
declarations are **zero**; each owner uses the shared custom picker, and the AST
guard rejects reintroduction.

| Owner                                                                                                 | Native declarations | Fields represented                                                       |
| ----------------------------------------------------------------------------------------------------- | ------------------: | ------------------------------------------------------------------------ |
| [editor-primitives.tsx](../../src/components/presentation/inspector/editor-primitives.tsx#L51)        |                   1 | `EditorColorField`, reused at nine JSX sites for domain color fields     |
| [slide-settings-panel.tsx](../../src/components/presentation/inspector/slide-settings-panel.tsx#L300) |                   3 | Background, gradient end, accent override                                |
| [inspector-shell.tsx](../../src/components/presentation/inspector/inspector-shell.tsx#L568)           |                   2 | Glow and shadow color, alongside separate opacity controls               |
| [deck-chrome-panel.tsx](../../src/components/presentation/inspector/deck-chrome-panel.tsx#L306)       |                   3 | Reused override color, default border, default safe-area color           |
| [brand-kit-authoring-panel.tsx](../../src/components/presentation/brand-kit-authoring-panel.tsx#L107) |                   1 | Reused palette/token color field, with editable raw text and diagnostics |

The eight existing custom-picker sites cover Brand Studio palette/style fields,
document desktop/mobile text formatting, visual full/compact fields, slide
toolbar color, and visual export background. They are migration consumers too:
changing the shared picker must not break selection, reset, busy or export
semantics.

### Value Contracts Are Not Interchangeable

- [Presentation style](../../src/lib/presentation/style-schema.ts#L22) uses
  `ColorValue = string | TokenRef`; gradients carry stops, image fills carry
  assets, and shadow/glow/object opacity are separate properties.
- [Visual color validation](../../src/lib/visual/schema-validation/colors.ts#L154)
  accepts more than six-digit hex: short/alpha hex, numeric RGB/HSL functions,
  named colors, transparent and design-token strings. Validation acceptance is
  not equivalent to conversion into a concrete editable sRGB value.
- [Export options](../../src/lib/visual/export-options.ts#L38) have a distinct
  transparent-background mode and a custom CSS-color value.
- [Brand-kit ColorInput](../../src/components/presentation/brand-kit-authoring-panel.tsx#L107)
  preserves the raw text separately from a six-digit native-input fallback.
- [Current picker](../../src/components/ui/color-picker.tsx) edits six-digit
  hex with local drafts and explicit `onCommit`/`onReset`; unsupported authored
  values remain unchanged. Domain adapters own binding/reset and opacity.

Displaying a resolved swatch is different from replacing a stored token or
normalizing authored content. Opening a picker must not be treated as a schema
conversion.

## Verification Provenance And Limits

The following table is the original audit's evidence baseline. It is retained
for provenance, not to supersede the executed consolidation evidence above.

| Existing evidence                                                                                                                                                                                | What it establishes                                                                                                            | What it does not establish                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| [Overlay tests](../../src/components/ui/overlay-stack.test.tsx), [popover tests](../../src/components/ui/popover.test.tsx), [containment tests](../../src/components/ui/floating-target.test.ts) | Registered Escape order, body-lock lifecycle, configured focus restoration, related versus unrelated select portal containment | Browser paint order, assistive-technology isolation, custom dialog participation, nested color ownership  |
| [Picker tests](../../src/components/ui/color-picker.test.tsx), [select tests](../../src/components/ui/select-menu.test.tsx)                                                                      | Busy dismissal, pointer cleanup, invalid-hex guidance; select keyboard/typeahead/disabled behavior                             | Color transaction/undo semantics, all color formats, touch swatch sizing, all nested keyboard paths       |
| [UI-matrix inventory](../../e2e/ui-matrix/inventory.ts) and its named specs                                                                                                                      | Runnable flows with declared roles, fixtures, devices and CI tiers                                                             | A generated catalog entry is not an executed case; the full-500 mapping gap remains explicitly catalogued |
| Previous primary migration                                                                                                                                                                       | Recorded 8,114 unit tests and 72 secure production Chromium tests, with selected desktop/mobile/theme screenshots              | Not a fresh run for this audit; not exhaustive secondary-dialog or localization approval                  |
| Previous recovery/history/template batch                                                                                                                                                         | Recorded 33 focused unit tests and 11 secure production Chromium tests; selected 320px and desktop screenshots                 | Does not approve every modal, picker, 200% zoom case, or alternate browser                                |

The accepted [canvas keyboard ADR](slide-canvas-keyboard-accessibility.md) remains
in force. Overlay or picker work cannot consume the same keys and also mutate
the stage, remove keyboard manipulation, or lose the editor's return-focus
target.
