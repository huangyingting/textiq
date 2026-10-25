---
type: "plan"
status: "implemented — C0–C6 adoption and verification limits recorded"
last_updated: "2026-10-25"
description: "Canonical compact UI design and rollout: surface taxonomy, owner-aware z-order, dialog and panel anatomy, custom color editing, control states, and verified adoption."
---

# TextIQ UI System: Editorial Precision

## Scope And Implementation Status

This is the design specification and rollout ledger. C0–C6 are implemented on
the feature branch, including the named secondary dialog, panel, and transient
families. This is not exhaustive visual approval of every content/browser/device
combination. Current implemented
behavior is described in [design-system.md](design-system.md); source, tests,
and schemas remain authoritative.

Apply this specification to new and redesigned UI. Migrate existing surfaces in
the phases below rather than globally shrinking or recoloring unrelated pages.
Do not change permissions, navigation destinations, editor commands, persistence,
or content themes as a side effect of a visual migration.

The 2026-10-25 [UI design audit](ui-design-audit.md) records the current source
inventory and evidence limits. This document is the **single target design**;
the audit is its supporting reference, not a second specification. The completed
[z-order migration](z-order-plan.md) is historical context, not proof that all
nested overlay ownership is solved.

C0–C6 now share owner-aware overlay behavior, transactional custom colors, and
dialog/panel anatomy. The [current acceptance ledger](ui-design-audit.md#current-surface-acceptance)
maps every D/P family to evidence and explicit limits. Saved data and content
themes are unchanged.

Start with [priorities](#current-assessment-and-priorities), then the
[surface model](#consolidated-surface-model), [color contract](#custom-color-editing),
and [consolidation batches](#consolidation-batches-and-dependencies).

## Product Direction

**A precise, compact creation workbench for turning writing into editable
visuals and presentations.** It should feel like a professional creative tool,
not a marketing dashboard, a collection of forms, or a clone of OpenPencil.

Borrow OpenPencil's alignment discipline, quiet controls, contextual grouping,
and efficient use of space. Do not copy its product identity or install a
parallel UI framework. Extend TextIQ's React primitives and semantic tokens.

TextIQ's distinctive visual language comes from its workflow:

- **An editorial center:** readable writing and actual visual previews occupy
  the largest and highest-contrast region, not decorative dashboard cards.
- **A quiet instrument frame:** neutral, flat navigation and property controls
  surround the work. Indigo marks selection and deliberate primary actions,
  not every icon, heading, and container.
- **Visible provenance:** existing source links, local overrides, generated
  content, and save/collaboration states use consistent small labels and
  jump-back actions. They must remain understandable without color alone.

Use the existing product name, Inter font, and indigo identity. Do not add a
display-font download, gradient branding, background blobs, glass panels, large
pill buttons, ornamental shadows, or ubiquitous AI sparkle icons to manufacture
personality.

## Current Assessment And Priorities

The original large dashboard gaps, nested settings cards, duplicated editor
header, and ungrouped inspector were the **pre-migration baseline**. They are
not an accurate description of today's primary surfaces. Keep the implemented
frame and visual identity. The priorities below explain the consolidation work
now implemented; their source observations are the historical audit baseline.

| Priority                      | Evidence                                                                                                | Consolidated decision                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| P0 — correctness foundation   | F01 resolved in C0: all 13 missing names removed from literal utility consumers; guard added            | Existing semantic tokens only; no spelling aliases; measured danger/status/inverse foreground pairs        |
| P0 — interaction foundation   | F02–F04, F09: separate paint, focus, dismissal and portal systems                                       | One owner-aware overlay lifecycle; prove nested focus, hit-testing and Escape before migrating all dialogs |
| P1 — consistent task surfaces | F05–F06, F10: doubled padding, varying action order, duplicated mobile headers, partial panel lifecycle | Shared dialog anatomy and explicit docked/overlay/sheet panel modes                                        |
| P1 — color editing            | F07–F08: 10 native input declarations; current picker lacks value and transaction semantics             | Extend the existing custom picker, preserving tokens, reset, selection and undo through domain adapters    |
| P1 — density and reachability | F11–F12: fixed-size floating surfaces, uneven focus/touch/state treatments                              | Shared placement constraints, compact control grammar and complete state coverage                          |
| P2 — finish and breadth       | Secondary menus, presenter/lightbox chrome, feedback and locale/zoom gaps                               | Migrate named surface families with measured, per-surface approval                                         |

P0 denotes dependency/interaction risk, not a security severity or a claim of
browser-reproduced failure. The [audit](ui-design-audit.md#findings) distinguishes
observations from risks. Each implementation batch must capture its populated
baseline before editing.

## Foundations

### Material And Color

Keep the existing `--ds-*` names and Tailwind bridge. The following values are
implemented light/dark palette references. Other existing theme variants retain
their own token overrides.

| Semantic role  | Light target | Dark target | Use                                       |
| -------------- | ------------ | ----------- | ----------------------------------------- |
| Base           | `#FAFAF8`    | `#17191D`   | Working area around content               |
| Raised         | `#FFFFFF`    | `#1F2227`   | Content surface and dialogs               |
| Sunken         | `#F0F0ED`    | `#141619`   | Quiet inputs and inactive tracks          |
| Primary text   | `#1F2328`    | `#F2F3F5`   | Titles, values, selected actions          |
| Secondary text | `#58606A`    | `#B8BEC7`   | Labels and supporting actions             |
| Muted text     | `#626A73`    | `#949CA8`   | Metadata, never essential text made faint |
| Accent         | `#4F46E5`    | `#A5B4FC`   | Focus, primary action, selection identity |

Overlay surfaces remain opaque and readable. Use existing status-token families
for success, warning, and errors; do not introduce per-feature palettes.
Dark-mode accent fills require their own contrasting on-accent text, not an
assumption that white works on a light indigo fill.

Before changing global values, verify all text/surface pairs, status pairs,
selected states, and existing brand/theme controls in both themes. App chrome
must never recolor document content, slide themes, chart data, or export output.

### Typography

| Role                               | Target size / line height | Rule                                |
| ---------------------------------- | ------------------------- | ----------------------------------- |
| Page title                         | 20 / 28px, semibold       | One clear title, not a hero block   |
| Panel title                        | 12 / 16px, semibold       | Sentence case, aligned with content |
| App navigation and controls        | 12 / 16px                 | Default workbench text              |
| Dense property values and metadata | 11 / 16px                 | Lower bound for functional chrome   |
| Form descriptions and messages     | 13 / 20px                 | Readability over packing            |
| Editable document prose            | 16 / 26px starting point  | Separate from chrome density        |

Do not compress editable prose, slide text, or user content to match the frame.
Use tabular numerals for geometry, percentages, time, and counts. Avoid all-caps,
widely tracked micro-headings. Use the existing font stack with appropriate CJK
fallbacks; test long English labels and Chinese text.

### Spacing, Shape, And Density

Use a 4px base rhythm with a 2px optical adjustment for tightly grouped controls.
Prefer `4, 6, 8, 12, 16, 24px`; a 10px inspector gutter is a documented optical
exception. Do not scatter unrelated one-off values across feature files.

| Element                          | Desktop target                  | Touch/coarse pointer              |
| -------------------------------- | ------------------------------- | --------------------------------- |
| Dense property row / icon action | 28px minimum height             | 44px minimum hit target           |
| General input / button           | 32px minimum height             | 44px minimum hit target           |
| Library/list row                 | 40px minimum, grow for content  | 48px minimum                      |
| Menu item                        | 28px minimum, grow for wrapping | 44px minimum                      |
| App / document header            | 48px minimum, grow if necessary | 48px minimum                      |
| Inspector section header         | 32px minimum                    | 44px target when interactive      |
| Inspector horizontal gutter      | 10px                            | 12px                              |
| Gap inside a control group       | 4px                             | 4–8px without overlapping targets |
| Gap between related rows         | 6px                             | 8px                               |
| Gap between page sections        | 16–24px                         | 16px                              |

These are minimums, not clipping heights. Wrapping labels, validation messages,
localization, and zoom must be allowed to increase height.

Keep the existing semantic radius scale: small for controls, medium for menus,
large for dialogs and actual content previews. Do not round every panel or use
pills for ordinary actions. Persistent workbench regions have no outer card
radius or elevation; menus and dialogs use the existing elevation tokens.

Separate **density** from **emphasis**. A primary action is not taller merely
because it is important. Compact desktop chrome is the default for workbench
surfaces, not a new user preference or an additional settings feature.

## Layout Grammar

### Three Page Families

| Family    | Routes / surfaces                             | Composition                                                                                |
| --------- | --------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Library   | `/app`, workspaces, trash, brand library      | Shared navigation, compact page header, one filter/action row, aligned collection          |
| Workbench | Document editor, slide editor, visual editing | Task header, contextual tools, dominant working surface, coordinated optional panels       |
| Account   | Settings, billing, membership management      | Same navigation frame, restrained content width, in-page sections rather than nested cards |

Public homepage, authentication, and shared reading/present/embed surfaces use
the same brand and control language but retain purpose-specific layouts.
Marketing can breathe; reading can have generous line spacing; fullscreen
presentation must not acquire app navigation.

### Library Frame

```text
+----------------------+-----------------------------------------------+
| Workspace / TextIQ   | Page title       Search        Primary action |
|----------------------|-----------------------------------------------|
| Documents           | View / filters / sort              Item count |
| Workspaces          |-----------------------------------------------|
| Brand Studio        | Name / preview       Workspace       Modified |
| Trash               | Aligned rows or intentional preview grid      |
|                     |                                               |
| Account / utilities |                                               |
+----------------------+-----------------------------------------------+
```

Target a 192px expanded desktop navigation column, with a 48px icon rail when
space is constrained. The rail is for established, labelled destinations only;
workspace selection and secondary utilities move into accessible menus. Do not
add a search feature, navigation destination, or collapsible preference merely
because the sketch includes a slot.

Use 16px content gutters on desktop and 12px on small screens. Collections fill
available width; do not apply a narrow article width to a document table.
Preview grids are appropriate when the preview helps choose content, not as a
universal container pattern. Preserve current sort, filter, permission, and
URL-state behavior.

### Creation Workbench

```text
+---------------------------------------------------------------------+
| Back / title / saved state        Presence       Share / present     |
|---------------------------------------------------------------------|
| Contextual commands grouped by task, not one button per feature      |
|-------------+---------------------------------------+---------------|
| Structure / |                                       | Object / view |
| source      |          Document or slide            |---------------|
| (optional)  |                                       | Property rows |
|             |          Floating selection tools     | and sections  |
|             |                                       |               |
|-------------+---------------------------------------+---------------|
| Slide filmstrip when applicable / compact status and zoom            |
+---------------------------------------------------------------------+
```

Do not stack the global site header above an equivalent editor header. Preserve
the existing header visibility gate, right-surface coordinator, overlay stack,
anchored geometry, keyboard commands, and return-focus behavior.

Target optional structure navigation at 184px and the inspector at 288px on
wide desktops, with a 256px minimum inspector where labels and values still
fit. The working area receives the remaining space. These are rollout targets,
not a mandate to open all panels or add missing structural navigation.

Allocate by actual available content width, not viewport width alone:

| Available width | Workbench behavior                                                           |
| --------------- | ---------------------------------------------------------------------------- |
| At least 1200px | Expanded navigation and docked inspector may coexist                         |
| 960–1199px      | Rail/collapsed secondary navigation; keep one useful docked side panel       |
| 768–959px       | One side surface at a time; overlays must not make the working area unusable |
| Below 768px     | Navigation drawer; task-focused inspector sheet, no squeezed desktop columns |

If a panel's minimum width cannot be met, change the layout mode rather than
shrinking labels or hit targets. At 320px and with 200% browser zoom, all actions
must remain reachable without app-level horizontal scrolling. The canvas may
retain intentional pan/zoom.

### Account And Administration

Use a reading width of roughly 720px for account forms inside the same frame.
Place section heading and concise description above a continuous set of aligned
rows. Use one hairline between sections, not a rounded card around every form.
Keep destructive actions separated and explicitly labelled. Workspace members
and billing histories may use wider collections rather than inheriting the
account form width.

## Control And Composition Rules

| Pattern          | Required composition                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buttons          | One clear primary action per task region; ordinary actions are flat/subtle. Icon-only actions require a meaningful glyph, accessible name, and tooltip.                       |
| Fields           | Full-width rows for long values; two columns only for genuinely related short values. Labels remain visible and consistently aligned.                                         |
| Geometry         | `X / Y`, then `W / H`; rotation pairs with a relevant constraint, not an empty half-row. Six object-alignment actions form one equal-width group.                             |
| Typography       | Font family on its own row; size and weight paired; alignment segmented separately from italic/underline; line height on one row.                                             |
| Color            | Label, small swatch, and readable hex value on one row; width or opacity aligns with its own control, not a giant color block.                                                |
| Range            | Label, thin unboxed track, and right-aligned value on one line. Keyboard arrows and visible focus remain available.                                                           |
| Select           | Existing `SelectMenu`; flat in dense panels, field treatment in forms. Preserve typeahead, disabled items, keyboard selection, focus return, and viewport collision handling. |
| Boolean / choice | Toggle buttons for familiar formatting states; checkbox or switch for a setting. Exclusive choices are not independent toggles.                                               |
| Textarea         | No manual resize handle in property panels. Use a bounded scrolling editor or deliberate expand action; never truncate the underlying value.                                  |
| Section          | Short heading, 6px related-row gaps, hairline only between semantic groups. No card nested inside a card to express hierarchy.                                                |
| Menu / popover   | Opaque surface, restrained elevation, consistent row anatomy: icon, label, optional shortcut/check. Separate groups, not every item.                                          |
| Status           | Small icon plus text when important; no color-only success/error or repeated oversized banners.                                                                               |

Use one Lucide icon language with 16px default glyphs and consistent stroke.
Reserve smaller 14px glyphs for secondary dense controls. Object alignment must
use object-alignment glyphs, not text-line alignment; one-step layer movement
must differ from front/back; table rows/columns must have recognisable icons.
Do not use `AT`, `DH`, `+R`, or similar developer abbreviations as UI glyphs.
Preserve accessible action names when replacing visible labels.

### Inspector Row Budget

Within a 288px inspector, the inner grid has 268px after its gutters. Use two
equal columns with a 6px gap for short numeric values. A standard label/value
row starts with an 80px label column; values take the remaining width and may
wrap or truncate visually with a way to inspect the full value.

Allow three to six controls per row only for short, familiar icon actions with
equal hit targets. Do not squeeze three labelled form fields into that width.
Labels, input text, icon centers, numeric baselines, and right-side values must
align across adjacent rows.

The inspector implements this grammar through `EDITOR_PROPERTY_ROW_CLASS`,
`EDITOR_FIELD_STACK_CLASS`, and `EDITOR_FIELD_GRID_CLASS` in
`inspector/editor-primitives.tsx`:

- **Property row:** an 80px label track, a 6px gap, and one remaining-width
  control track. Every adjacent select, color field, and single property input
  shares those left/right edges, including Slide Controls and slide override
  modes. Do not use content-sized tracks, `justify-between`, or per-select
  widths to position property values.
- **Paired fields:** two equal `minmax(0, 1fr)` columns with a 6px gap. Labels
  sit above controls; align the controls at the bottom of their grid row so a
  wrapping label does not offset its paired input. Font size/weight, X/Y, W/H,
  and connector endpoints use this grammar.
- **Full-width fields:** long text, identifiers, notes, standalone fields, and
  color rows span the full group. Never place an 80px-label color row in a
  half-width cell. A trailing Reset action gets its own row rather than
  narrowing every field above it.
- **Table content:** use one bounded editable grid, not detached cell fields.
  Preserve readable minimum column widths through local scrolling. Row and
  column target selectors use property tracks, each followed by three
  equal-width Before/After/Delete actions. Append actions stay next to the
  grid count; do not repeat a second delete toolbar below the target controls.
- **Fit and density:** every field container can shrink with `min-width: 0`.
  Long labels may wrap and selected values truncate without moving the grid.
  Desktop controls retain a 28px minimum height and coarse-pointer controls
  retain 44px targets. Section gutters stay 10px; nested groups do not add a
  second horizontal gutter.

Only one module owns each gutter and vertical gap. A section wrapper plus its
child panel must not independently add the same padding. Avoid redundant
headings such as an “Arrange” subheading inside “Position & size” when the
control group is already identified accessibly.

### State, Accessibility, And Feedback

Every migrated module must cover default, hover, keyboard focus, pressed,
selected, disabled, busy, empty, error, read-only, and mixed-value states when
applicable. Do not display a made-up default for mixed selections.

Keyboard focus is always visible. A dense inset focus ring is acceptable only
when it remains distinct and unclipped; do not remove outlines globally.
Forced-colors mode needs system-color outlines because shadows may disappear.
Text contrast must meet WCAG AA; functional icons and essential control/state
boundaries need at least 3:1 contrast. Borderless does not mean undiscoverable.

Menus consume their editing keys so those keys cannot also trigger the canvas.
Escape dismisses one active layer; focus returns predictably. Busy actions
prevent duplicate submission and retain their label. Loading placeholders
preserve layout; errors describe recovery and must not become success-shaped
fallbacks. Preserve reduced-motion support.

AI commands belong near the content or selection they affect. Retain explicit
generation progress, cancel/retry where supported, and unsaved/error feedback.
Do not invent new generation or undo semantics during the visual migration.

## Consolidated Surface Model

### Choose The Surface By The Task

| Surface                       | Use                                                                   | Focus and dismissal contract                                                          | Visual treatment                                                                      |
| ----------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Docked panel                  | Persistent inspection while editing the canvas/document               | Nonmodal labelled region; normal Tab flow; opening must not trap the editor           | No scrim, outer radius or shadow; one shared edge hairline                            |
| Overlay panel                 | Temporary history or a task that must leave content usable            | Nonmodal dialog with explicit initial/return focus and Escape; no automatic body lock | Same anatomy as docked panel; one edge and restrained elevation                       |
| Modal dialog                  | A decision, destructive confirmation, blocking review or focused form | Active branch contains focus; outside app is inert; dismissal follows explicit policy | Opaque surface, one scrim per active modal level, compact header/body/footer          |
| Modal sheet                   | The same focused task when a docked/anchored surface cannot fit       | Same modal lifecycle, not a CSS-only relocation                                       | Full available width, safe-area footer, scrollable body, modest top radius            |
| Command menu                  | A list of actions, not a form                                         | Menu keyboard model, enabled-item navigation, one-command dismissal                   | 28px minimum desktop rows, icon/label/shortcut/check slots                            |
| Select/listbox                | Choose one field value                                                | Existing SelectMenu keyboard/typeahead model; selection is distinct from focus        | Flat inspector trigger or field trigger; one selected indicator                       |
| Form popover                  | Short local edit such as color, link, share or guide settings         | Labelled dialog, ordinary form Tab order, owner-aware dismissal and return focus      | Compact opaque surface; no nested menu semantics on form controls                     |
| Tooltip                       | Noninteractive explanation/shortcut hint                              | Describes its actual control; never receives focus; Escape hides it                   | Wrap within viewport; no actions or essential information only here                   |
| Full workbench / present mode | Route or full-screen editing/viewing context                          | Owns a root context, not a confirmation dialog; its task modals follow the same rules | Content-led frame; preserve present-mode inverse palette and public-view restrictions |

Use `role="menu"` only when the content behaves as a menu. Document export's
format settings belong in a form popover/sheet; zoom presets may remain a menu.
Do not add `aria-modal` to persistent panels to obtain a visual style.

### Ownership And Z-Order

Keep the existing global semantic scale as the migration baseline:

| Band                     | Current value | Scope                                      |
| ------------------------ | ------------: | ------------------------------------------ |
| raised / sticky / header |  10 / 20 / 30 | In-content controls and app/task chrome    |
| canvas / dropdown        |       35 / 40 | Selection tools and root anchored controls |
| overlay / panel          |       50 / 60 | Existing scrim and side-surface bands      |
| modal / menu             |       70 / 75 | Existing task-dialog and nested-menu bands |
| toast / tooltip          |       80 / 90 | Existing feedback bands                    |

**Do not solve the next problems by adding larger global numbers.** The target
orders an owner's entire branch, not independent global roles:

```text
App / active workbench
  Content and isolated stage
  Docked or nonmodal panel
    Owned popover / select / tooltip
  Modal A
    A's scrim -> A's surface -> A's owned floating children
  Modal B, opened above A
    B's scrim -> B's surface -> B's owned floating children
```

All of B must cover A's children, even if A had a menu or tooltip. A popover
inside B must clear B without borrowing the app's globally highest tier.

Deepen `OverlayProvider`/`OverlayScope` into the owner of registration, active
branch, portal host, focus and scroll-lock lifetime. Its private registry
tracks parent ownership, open order, modality, anchor/restore target, and
dismissal policy. Feature callers choose task purpose, open state and
`onClose`; they do not choose numeric z-index or reconstruct global listeners.

Use an untransformed, isolated host for each overlay root. Owned floating
children portal into that host, outside the surface's clipping/scrolling box;
animate the inner surface, not the fixed-position host. A root orders its own
scrim, surface and floating children locally. Same-band root paint order follows
the registry, including reopen, rather than incidental React mount order.
Retain semantic bands for root categories during migration; `menu` remains an
existing implementation detail until its callers move to owned placement, not
a new universal escape hatch or a parallel overlay system.

Required invariants:

1. The active modal branch is the only interactive branch. Background content
   and older overlay hosts become inert without hiding the active portal
   subtree. One active modal focus scope includes its owned popovers; a nested
   modal suspends its parent's trap.
2. One Escape performs one eligible dismissal. Busy nondismissible tasks still
   consume the event; they do not let it close the parent/editor. Tooltips may
   dismiss first without letting the same key dismiss their owner.
3. Pointer containment uses explicit registered ownership, not accessibility
   labels or a global “any floating element” exception. Unrelated popovers
   remain outside. A pointer sequence beginning inside a drag must not become
   backdrop dismissal merely because it ends outside.
4. Closing a parent closes descendants, releases listeners/locks exactly once,
   and restores focus only once to a connected, enabled opener or a declared
   editor fallback. Child cleanup must not focus a detached ancestor.
5. Scroll locking is shared across all modal roots and full-workbench overlays,
   restores the previous styles after the final owner closes, and accounts for
   scrollbar width. Exit animation must not leave an interactive ghost or an
   unlocked background beneath a visible modal.
6. Stage content order and `STAGE_CHROME_Z_INDEX` remain local to an isolated
   stage. Opening an inspector must not promote the entire stage to the modal
   band. “Bring forward” changes slide content order, never application chrome.
7. In browser fullscreen, owned portal hosts belong under the fullscreen
   element; a body portal cannot be assumed visible above the browser top layer.
   Public viewer restrictions and presenter shortcuts remain intact.
8. Passive toasts may announce status without stealing focus. Interactive Undo
   feedback belongs to its task context and cannot provide a focusable bypass
   behind a modal. Queue it or host it in the active branch without silently
   expiring an existing undo opportunity.

Keep `FloatingSurface`, `Popover`, and `SelectMenu` as caller-facing modules.
Their implementation should share ownership and the existing
`computeAnchoredPosition` seam rather than acquire another long list of
per-feature layer/focus flags. Coordinates use the visual viewport, safe insets,
and measured surface dimensions; apply flip/shift and a maximum width/height.
Reposition on anchor/viewport/content-size changes. Continuous animation-frame
tracking is justified only while an anchor actually moves.

### Dialog Anatomy And Size Presets

Extend the existing dialog/chrome modules with composable header, body and
footer slots and a small size interface. No JSON-driven dialog builder or
one-off “confirmation framework” is needed.

| Preset  | Maximum width | Actual families                                                      |
| ------- | ------------: | -------------------------------------------------------------------- |
| Confirm |         384px | Trash/delete/discard/revoke and simple consequences                  |
| Form    |         448px | Rename, workspace creation, account confirmation, generation options |
| Chooser |         640px | Templates, visual choice, command palette, shortcut reference        |
| Review  |         896px | AI review, diagnostics, export preview/preflight                     |
| Studio  |        1152px | Existing brand-kit authoring and large slide/media previews          |

Maximums are not forced widths. Short content stays at the smallest useful
size; a simple export preflight can use Chooser rather than fill Review. All
presets clamp to the available viewport minus 16px per side, or 8px on very
small screens. Long content, 200% zoom and the software keyboard must not put
the footer below an unreachable viewport.

```text
+--------------------------------------------------+
| Title / concise context                    Close | 48px minimum
|--------------------------------------------------|
| Optional consequence or operation message        |
| Fields / choices / previews                      | one scrolling body
| Inline field and task errors                     |
|--------------------------------------------------|
| Optional secondary action      Cancel    Primary | 48px minimum
+--------------------------------------------------+
```

- Header/footer: 12px block and 16px inline padding; body: 16px. Dense list
  bodies use 8–12px internally but retain aligned content edges. The shell is
  unpadded when slots own padding; never add `p-6` around a second padded body.
- Title: 14/20px semibold for task dialogs; descriptions: 13/20px; compact
  field labels and list metadata follow the foundations. No oversized warning
  icon or decorative title badge unless it conveys a real state.
- Header and footer stay outside the body scroll region. One vertical
  scrollbar per ordinary dialog; split preview/list studios may have two
  explicitly labelled panes on wide screens and one on narrow screens.
- Dialog chrome may have one subtle outer edge and elevation. Interior groups
  use whitespace or a hairline, not rounded subcards around every paragraph.
  Preview cards are for choosing actual content.
- Actions are 32px minimum on desktop, with equal height regardless of
  emphasis. In LTR layout, secondary actions precede Cancel, then primary;
  logical layout handles directionality. Wrapping or stacking preserves DOM,
  visual and keyboard order. No `row-reverse` workaround.
- Use a named verb: “Delete account”, “Replace content”, “Continue export”.
  Preserve consequences and existing typed confirmation. Reversible trash,
  permanent deletion, and ownership transfer must not share misleading copy.
  Danger fills use on-danger text, not on-accent text.
- Initial focus is the first editable field for a form, search for a chooser,
  and Cancel or a focusable explanatory heading for an irreversible decision.
  Long structured explanations need a labelled heading, not an indiscriminate
  `aria-describedby` over every item.
- Close, Escape and backdrop request the same domain-approved dismissal.
  Busy is not automatically nondismissible: AI generation retains genuine
  cancellation; noncancelable save/delete retains its lock and progress label.
  `aria-busy` alone does not disable buttons or prevent duplicate requests.
- Failure stays next to the affected operation, preserves drafts and supports
  existing retry. A busy task may not dismiss into a success-shaped result.
  The visual-export preview must distinguish loading from unavailable/error.
- Nested diagnostics uses a registered child modal or an in-dialog subview.
  Keep the existing navigation/apply/cancel commands; never create two active
  focus traps over the same content.

### Panel Composition And Responsive Modes

Retain the 288px inspector and 384px maximum history panel. Use 320px for short
form popovers; the existing 352px slide-master surface is a justified dense
authoring width, clamped to the viewport. Do not force every panel to one width.

| Panel part      | Contract                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Identity/header | One title/selection context, one view selector, one close affordance; 48px minimum                                       |
| Views           | Design / Notes / Source / Layers / Diagnostics share the existing view model; no duplicate mobile chip row               |
| Body            | Owns scrolling and the single 10px desktop / 12px touch gutter; children do not add another panel gutter                 |
| Sections        | Short sentence-case headings, 32px minimum disclosure rows, 6px related-field gaps, one separating hairline              |
| Field grid      | 80px label track when useful; flexible value track; paired short geometry/size fields only                               |
| State           | Distinct inherited, local override, generated/read-only, mixed and unavailable presentations; never a fabricated default |
| Footer          | Only for an actual task action or status; immediate property editing does not gain a redundant Save bar                  |

The host owns presentation mode; content owns properties and commands.
Desktop InspectorShell and its mobile sheet must render the same single header
and body. Mode switches preserve selected view, draft, scroll position where
meaningful and a valid return-focus target; they close or reanchor transient
children instead of leaving stale portals.

Choose mode using usable workbench width. Dock the inspector only when at least
640px of useful editing area remains after visible navigation/panels; otherwise
use an overlay or sheet. This is a target capability rule, not a claim that the
current viewport breakpoint already implements it. History can remain a
nonmodal overlay on wide screens; when it covers the full narrow working area,
use modal sheet semantics rather than trap-less `role="dialog"`.

Keep inline comments anchored to their text and visual controls contextual.
Do not convert them into new permanent sidebars. Extend the existing
right-surface coordination only for actual competing large surfaces:
history/full editor/mobile editing views. A small share popover and a
nonoverlapping comment need not be mutually exclusive. Opening a task modal
suspends background transient tools through overlay ownership.

Property editors keep no manual textarea resize handles. Notes/source/text
fields use bounded scrolling or an existing explicit expand action. Six
alignment actions may share a desktop row; at coarse-pointer sizes, reflow
them rather than overlap 44px targets. Preserve layer lock/visibility/reorder
and source-link operations, including their read-only/generated restrictions.

### Custom Color Editing

**Replace all ten native-color declarations through the existing `ColorPicker`,
not a second picker or browser-dialog wrapper.** `EditorColorField` becomes a
compact labelled adapter to it. Reuse the existing HSV conversion, swatch,
validation and lifecycle behavior where correct.

#### Compact Layout

The field is one aligned row: label, square swatch, readable value/binding, and
optional reset. The value is editable through the picker; do not hide the only
meaningful label behind a tooltip. Opaque white has a visible swatch edge;
transparent uses a checkerboard; None uses a slash; mixed uses a neutral mixed
indicator. These states must not all render as black.

Target a 264px popover, clamped to available width. Use a flat header and:

```text
Fill color                           Close
Theme / current palette swatches
Saturation and value plane
Hue track
Hex value          [existing opacity, if applicable]
Inline validation / inherited or local state
Cancel                               Apply
```

Keep the HSV plane approximately 128–144px high. Use square, quietly rounded
palette swatches instead of a dense decorative circle grid. Desktop uses up to
seven columns; touch reflows to at most five 44px targets with nonoverlapping
gaps. Use a sheet if the visible viewport cannot accommodate the form. No
large nested borders or second “card” around the input area.

Theme/brand palettes come from the owner when available, followed by the
existing default palette. Do not invent a persistent recent-color database,
new palette manager, eyedropper permission flow, or external dependency in this
migration.

#### Value And Serialization Contract

| Domain value                                       | Required treatment                                                                                                                                                                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Six-digit opaque hex                               | Editable sRGB value; display consistently, serialize through the current domain setter                                                                                                     |
| Short hex / supported numeric CSS / named color    | Parse explicitly only when the owner accepts it; expand/convert for editing without rewriting on open                                                                                      |
| Alpha-bearing color                                | Preserve alpha. Show/edit it only for an owner whose existing schema and renderer round-trip it; otherwise preserve the raw value and explain that this editor cannot modify it losslessly |
| Presentation token reference / visual token string | Show binding identity and resolved swatch; picking a literal is an explicit local override, reset restores the owner's binding/default                                                     |
| Separate object/shadow/glow opacity                | Keep the existing property, range and semantics; do not silently encode it into the color string or multiply opacity twice                                                                 |
| None / default / transparent                       | Separate domain actions. Text reset removes style; export transparency changes background mode; neither means opaque black                                                                 |
| Mixed / unsupported / invalid                      | Preserve the original values; expose a meaningful state and validation message; never coerce to a plausible fallback and save it                                                           |
| Gradient / pattern / image fill                    | Keep the existing fill discriminant, stops/offsets, angle, image asset and unrelated properties; edit the chosen color slot only                                                           |

The first replacement guarantees opaque hex editing and lossless preservation
of all other accepted values. Any additional format editor must prove parse,
serialize, renderer and export parity before enabling that capability. Use
existing domain validators/resolvers; accepting a color with `CSS.supports`
does not establish that the persisted schema or export renderer accepts it.
Do not introduce wide-gamut or a universal paint schema.

The picker interface stays concerned with concrete editable color and
draft/commit/cancel. Real domain adapters at presentation style, visual/text
style, brand form, and export-options seams own token resolution, reset and
serialization. That is a real variation in behavior, not a reason for a new
generic plugin framework. Preserve the brand author's raw field and diagnostics
where the picker cannot represent the value.

#### Transactions, Selection And Keyboard

Opening takes a snapshot of the addressed property and selection identity.
HSV dragging, hex entry and preset selection update a local draft. Apply or a
valid Enter commits once; Escape, Cancel, outside dismissal, owner close,
disabled transition or selection change discards that uncommitted draft.
Partial/invalid hex never reaches the owner and cannot silently become valid
because the field blurred.

Preview may update the canvas only through a reversible, nonpersistent preview
seam owned by the editor. Do not route each pointer move through ordinary
autosave/history setters and then call that a preview. Where no safe preview
seam exists, use a local swatch preview and one existing domain mutation on
Apply. This explicit commit behavior is an intentional UX change: migrate all
eight existing custom-picker sites as well as the native fields together with
the transaction tests, not by silently changing `onChange`.

A committed color edit is one undoable action where the owner supports undo;
cancel adds no history entry or save. Do not roll back an entire stale Deck to
cancel a preview: preserve unrelated collaboration updates. If the target was
deleted, became read-only, or changed incompatibly, abandon the draft with
visible feedback rather than apply to another object.

Pointer-open may retain editor selection, but keyboard-open must enter the
picker and expose every control. Capture/restore the editor's logical selection;
do not implement keyboard access by swallowing all focus. Arrow keys adjust
the focused channel without nudging slides; Home/End and larger-step modifiers
have documented limits. Provide individually labelled numeric saturation/value
controls or an equivalent one-dimensional alternative to the 2D plane; an
`aria-valuetext` string alone is not full keyboard/assistive access.

The picker participates in its owner's portal branch. It cannot dismiss the
parent while choosing a color, leave pointer listeners behind, or return focus
into an unmounted toolbar. Forced colors keeps labels, channel values, selected
checks and focus visible even when hue/gradient pixels are unavailable.

### Controls, Tokens And Feedback Completion

- Map missing token names to their intended existing semantic families at
  actual consumers. Do not create 13 alias tokens to make the scan green.
  Compile representative utilities and check computed styles, including
  diagnostics, source states, stage backgrounds and inverse/danger feedback.
- Keep borderless **resting** fields, not invisible interaction boundaries.
  Hover is a quiet surface change; keyboard focus is an explicit ring/system
  outline; selected and focused are distinct; disabled remains legible with a
  reason when useful. All select variants receive visible keyboard focus.
- Keep sliders as a single thin line, visible label and numeric value.
  Preserve semantic native range/number inputs with custom CSS; replacing the
  native color popup is not a reason to reimplement every browser control.
- Retain native file dialogs, password/autofill semantics, text editing, and
  accessible checkbox/radio behavior. Only the unwanted native color UI is
  removed; the existing custom select stays the select owner.
- Use one flat menu-row anatomy and consistent group separators. Share keyboard
  behavior among repeated action menus without conflating menus and forms.
  Disabled actions retain their existing permission/entitlement explanation.
- Tooltips describe the actual interactive element, wrap within available
  width, and never remain above a newly opened modal from another owner.
  Essential labels and errors remain visible without hover.
- Toasts use compact rectangular chrome and a matched inverse token set, not
  ordinary muted/accent text assumed to contrast on an inverse background.
  Keep progress, empty, warning, error and read-only treatments consistent;
  one task-level message is preferable to repeated oversized banners.
- Add deterministic guards for unknown literal semantic utilities and new
  feature-level native colors after migration. Exempt actual content/theme
  data, not arbitrary feature chrome. Keep exceptions small and documented.
  Source rules cannot approve alignment, focus order or actual pointer targets.

## Shared Implementation Seam

Reuse these existing owners:

| Owner                         | Responsibility                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `src/app/globals.css`         | Semantic palette, typography, radius, spacing, motion, theme bridge                                             |
| `src/components/ui/tokens.ts` | Shared focus, field, surface, and action class tokens                                                           |
| `src/components/ui/`          | Button, toolbar, field, menu, segmented control, owned overlays, dialog anatomy, color interaction and feedback |
| `src/lib/app-shell/`          | Navigation, theme, header visibility, shell view model                                                          |
| Feature modules               | Domain-specific content and commands, composed into the shared grammar                                          |

Consolidate genuinely repeated density and field behavior in the existing UI
layer before spreading feature-local copies. Introduce a shared layout module
only when at least two real callers need its interface; avoid a universal page
builder or a giant variant matrix. Feature code should choose purpose and
composition, not independently reconstruct focus, menu, and panel behavior.

Keep the existing design-system guardrails. Add automated rules only for
unambiguous violations; visual hierarchy and semantic grouping still require
rendered review, not regex assertions over class strings.

Chosen approach: deepen the existing modules. Pure token recoloring cannot
resolve ownership or undo semantics; a replacement UI library would introduce
parallel behavior and migration risk; a universal surface builder would expose
too much configuration. Shared overlay and color implementations provide
leverage across real callers while domain commands stay local.

## Rollout And Surface Inventory

The target system is not complete until every family below has adopted it.
One phase must demonstrate the system in real populated UI before the next
expands its reach.

| Phase                   | Scope and existing entry points                                                                                                     | Exit condition                                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0 — Baseline            | `/app`, document editor, slide editor, settings; existing UI-matrix inventory                                                       | Capture comparable populated light/dark desktop/mobile states; record layout and focus failures, not only preferences.                                             |
| 1 — Foundation          | Global tokens, shared UI primitives, app-shell composition                                                                          | Tested dense control grammar and shared frame; contrast, focus, menus, responsive behavior, and forced-colors verified. No automatic “whole app redesigned” claim. |
| 2 — Reference surfaces  | `/app`, slide inspector and popup toolbar                                                                                           | A library and a creation workbench both demonstrate the same system; actual alignment and density reviewed in-browser.                                             |
| 3 — Writing and visuals | `/app/documents/[id]`, `/app/documents/[id]/slides`, `/visuals`, visual popovers, comments, history, source and generation surfaces | One contextual action language; no duplicate shell bars or competing right panels; text editing and content rendering preserved.                                   |
| 4 — Management          | Workspaces, workspace detail/members/invites, trash, Brand Studio, account settings and billing                                     | Shared page anatomy and compact lists/forms; permission, destructive-action, and busy/error UX unchanged.                                                          |
| 5 — Entry and public    | Homepage, login/signup/recovery/verification/join, share, embed, present                                                            | Coherent identity without forcing workbench density or navigation onto reading, marketing, or presentation.                                                        |
| 6 — Consolidation       | Loading, not-found/error boundaries, dialogs, notifications, touch sheets, all UI-matrix surfaces                                   | No migrated surface depends on its own conflicting chrome; documented intentional exceptions and cross-surface regression checks pass.                             |

Mark completion per surface with code and browser evidence, not because a shared
token changed. During migration, new UI uses the target rules; unrelated old
screens remain explicitly pending rather than receiving speculative rewrites.

### Implemented Scope

- Foundation: neutral light/dark palette, separate danger foreground, compact
  shared fields/actions/selects, coarse-pointer hit targets, and route-aware
  frame with active navigation, rail, drawer, and upward-opening account menu.
- Library: dashboard header/actions, filters/search, preview grid/cards, empty
  states, trash, workspace collections, and Brand Studio page composition.
- Workbench: document-owned header, flatter article surface, slide inspector
  width/grouping/field composition, compact color and range fields, and
  meaningful popup-toolbar icons without changing command handlers.
- Management: account/billing sections, workspace detail page layout, compact
  actions and field chrome, plus corresponding loading page structures.
- Entry/public: editorial homepage composition and consistent icon language,
  unboxed authentication/recovery/verification, gallery preview chrome, and
  shared-reading surface. Embed and present retain purpose-specific layout.
- Consolidation batch: unboxed error/404 recovery, editor-owned loading layout,
  compact shared editor-panel headers, flat version-history rows with wrapping
  restore actions, and the compact template picker with a scrolling choice grid.

The migration does not replace domain-owned document/visual styles or remove
existing permissions and actions. Arbitrary embedded visuals, all secondary
content combinations and exhaustive localization still require case-by-case
visual review. The named secondary arrangements are now migrated as recorded
below; shared token adoption alone is not their acceptance evidence.

### Previous Migration Verification

The migrated foundation and primary page families pass all 8,114 unit tests,
72 secure production Chromium tests, repository lint and architectural guards,
typechecking, and documentation checks. Browser coverage includes account and
workspace lifecycle, library mutations, document editing, public reading,
presentation controls, keyboard focus, touch, and forced colors.

Screenshots were inspected for the homepage across 320–1440px widths, light/dark
settings, mobile settings/login, document editing, and desktop/tablet/mobile
slide layouts. Responsive checks also cover the 48px navigation rail and
full-width tablet inspector. This is not exhaustive localization, 200% zoom,
or secondary-dialog visual approval.

The recovery/history/template consolidation batch additionally passes 33 focused
unit tests and 11 secure production Chromium tests covering template creation,
comment-panel consumers, history restore/retry, public entry, and 320px recovery
and dialog layouts. This does not mark all secondary surfaces as migrated.

These results precede the consolidated source audit. They were not rerun for the
documentation-only examination and do not approve the new target contracts.

### Consolidation Batches And Dependencies

**C0–C6 are implemented.** The audit's stable D/P/F identifiers connect each
batch to concrete source owners and the current evidence ledger. C6 records
remaining manual/environment validation rather than treating it as passed.

| Batch / owner                          | Scope                                                                                                           | Depends on                                        | Exit evidence                                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| C0 — shared UI and presentation        | Implemented: F01 and F12 foreground repairs; populated baseline captures                                        | None                                              | Zero unknown literal color utilities; light/dark/forced-colors samples pass; evidence below                                               |
| C1 — shared UI and accessibility       | Implemented F02–F04/F09/F11: registry-owned branch, focus/portal/scroll lifecycle and constrained placement     | C0                                                | Nested hit-testing, one-Escape, inertness, portal-aware focus, scroll restoration and fullscreen fixture                                  |
| C2 — shared UI and dialog owners       | Implemented dialog presets/anatomy; D01–D13 and D17–D20 confirmations/forms/help/preflight                      | C1                                                | No doubled padding; safe initial focus; consistent actions; busy/cancel/retry and narrow layouts                                          |
| C3 — presentation/editor/visual owners | Implemented custom color transactions and value adapters at all native and existing custom-picker sites         | C1                                                | Zero native color declarations; binding/gradient preservation; one commit/undo, no cancel save; nested keyboard/touch/forced-colors       |
| C4 — presentation and document editor  | Implemented P01–P08/P12/P15 and D14–D16/D21–D24: panel modes, one mobile header, authoring/review/export        | C2 and C3                                         | Inspector/history/share/master/export routes and authoring/review source tests; credential-backed AI generation remains an explicit limit |
| C5 — shell/public/presenter owners     | Implemented D25–D26 and P09–P11/P13–P14/P16: contextual commands, shell menus, lightbox, presenter and feedback | C1; C2 for dialog families; C3 for color children | Shared interaction grammar; intentional public/presenter styling retained; route and fullscreen coverage                                  |
| C6 — UI matrix and all owners          | Implemented per-surface evidence ledger, responsive/pointer/state checks and current-behavior documentation     | C0–C5                                             | Every D/P family has named evidence and limits; manual device/assistive-technology gaps remain explicit                                   |

Do not block independent consumer preparation unnecessarily: C2 and C3 can be
separate coherent batches after C1. Do not migrate all hand-built dialogs before
the reference nested case works. Prioritize mobile document export, AI
review-to-diagnostics, inspector-to-select/color, and visual export-to-color
because they cross the current ownership mechanisms.

### C0 Implementation And Verification

C0 replaces the 13 undefined semantic color names at their consumers with
existing sunken surfaces, status surfaces/text/borders, and the strong hover
border. It adds no aliases or visual-content theme changes. Diagnostic rows use
one status fill rather than stacking translucent badge and row fills.
Conflict recovery uses semantic primary/secondary/error colors; Discard uses
on-danger text; Undo uses matched inverse surface/text/metadata/border/focus
tokens and an underlined action.

The design-system guard reads the actual `@theme` color declarations, parses
script literals and CSS `@apply`, and rejects unknown literal semantic color
utilities, including shared UI code, variants and opacity modifiers. Comments,
test files and incomplete dynamic fragments are excluded; this is not a proof
of arbitrary CSS-variable or dynamically assembled class correctness.

Verification on 2026-10-25:

- Modified-file Prettier and ESLint, full `npm run typecheck`, and
  `npm run design-system:check` pass.
- `npm run test:subsystem -- presentation` passes 1,988 source tests and six
  mapped script tests; all 22 design-system guard tests and three Undo tests pass.
- Session-local Chromium fixtures render the actual diagnostics panel/review,
  source review, discard dialog, failed conflict save, and Undo toast with the
  actual compiled stylesheet. Twelve populated light/dark baselines precede the
  edits; 24 after-cases cover light/dark with and without forced colors at
  1280x800. Computed, alpha-composited text contrast is at least 4.60:1 in the
  sampled ordinary-theme pairs and 19.56:1 in forced colors. Undo is reachable
  by Tab with a visible 2px outline. Representative screenshots were inspected,
  including the scrolled source list and failed-save state.

These fixtures are isolated rendered-module evidence, not seeded route E2E
coverage or nested-overlay approval. Alternate themes/browsers, localization,
zoom, pointer modes and the full viewport matrix remain C6 gaps. F12's
picker-touch and ghost-select focus findings remain open; C0 does not replace
native color inputs or implement overlay ownership.

### C1–C6 Implementation And Verification

The completed consolidation deepens the existing shared modules rather than
adding another UI framework or changing persisted schemas:

- **C1:** stable owned portal branches coordinate local paint order, active-modal
  inertness, portal-aware Tab, one-layer Escape, initial/return focus, shared
  scroll locking, and fullscreen attachment. Unavailable openers use safe
  fallbacks. Scrim pointer-down prevents the native focus change from overriding
  restored focus. Observed placement follows anchors and visual viewport changes
  without permanent animation-frame polling.
- **C2:** unpadded Confirm/Form/Chooser/Review/Studio shells compose shared
  header/body/footer spacing. Forms, confirmations, shortcuts and preflight
  retain their consequences, permission gates, busy locks, retry and cancel.
- **C3:** every color owner uses explicit local drafts and Apply/reset. Native
  color declarations are gone and guarded against reintroduction. Unsupported
  values stay visible and unchanged; gradients, bindings, raw stroke tokens
  and separate opacity survive unrelated edits. Captured Lexical ranges reject
  stale targets; explicit color commits split the active Yjs capture group so
  one Undo preserves initialization and adjacent edits.
- **C4:** inspectors, history, comments, master/style/share/export surfaces,
  choosers, authoring and review use the shared ownership/anatomy. The mobile
  inspector has one identity/view header. Export options use form-dialog
  semantics, not menu roles on fields; preview missing/error/stale states are
  explicit, with object-URL cleanup.
- **C5:** contextual commands retain selection and route through their owner;
  flat icon/select/tag controls keep visible keyboard focus. Presenter/help and
  public lightbox preserve their intentional content/inverse appearance.
  Tooltips are bounded and owner-aware. Undo feedback pauses while a modal
  makes its action unreachable. Selects measure intrinsic content, scroll within
  short viewports even without the normal height cap, and reveal keyboard-active
  options in every trigger variant.
- **C6:** the audit's [current surface acceptance](ui-design-audit.md#current-surface-acceptance)
  accounts for D01–D26 and P01–P16, separating source tests, secure seeded routes,
  rendered-module captures and remaining manual checks.

Verification on 2026-10-25:

- Full source regression: **8,157/8,157 passing tests**, using
  `node --import tsx --test --test-concurrency=4 'src/**/*.test.ts' 'src/**/*.test.tsx'`.
  Formatting, modified-file ESLint, full typecheck, repository lint,
  architectural/design guards, E2E governance, UI inventory and performance
  budgets pass.
- Secure production Chromium profiles build the actual app and retain HTTPS,
  WSS, certificate validation and authorization. Named route evidence covers
  template creation, destructive/account/workspace/brand lifecycles, history,
  sharing, owner/viewer comments, text color Apply/Cancel/one-Undo, mobile
  two-Escape dismissal, inspector selection, source/diagnostics repair, export,
  public reading and presenter fullscreen. Detailed per-family mapping is in
  the audit; isolated module fixtures are not called route coverage.
  The broad 84-case run passed 83 before the bottom-theme placement repair;
  the subsequent targeted run passed **14/14**, including that case. After the
  short-viewport scrolling and keyboard-visibility repair, all **3/3** shell
  cases passed again. These are combined runs, not a claimed single 84/84 run.
- Actual shared-module Chromium and Firefox runs cover nested hit-testing,
  inertness, portal-aware Tab, ancestor disposal, scroll restoration, external
  and descendant fullscreen, draft persistence, color transactions, invalid
  targets and raw unsupported values. Light/dark widths 320–1440px, short
  viewports, long Chinese/English labels, forced colors and touch targets are
  sampled with the compiled stylesheet. Inspected forced-color captures retain
  matched system foreground/background pairs without obscuring text. A 390x280
  coarse-pointer viewport reproduces the uncapped theme-menu overflow before
  the repair and reaches its final choice afterward in both browsers.
- Actual **200% browser zoom** is verified using Chromium's tab zoom API,
  not viewport emulation: `getZoom() = 2`, device-pixel ratio 2, and 640 CSS
  pixels in the unchanged 1280px viewport. The localized dialog, scrolling
  body and nested color draft keep Cancel/Apply visible and hit-testable.

Remaining validation is not hidden behind a blanket migration claim:

| Gap                                                | Existing evidence                                                                                            | Follow-up                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| Real OS software keyboard and assistive technology | VisualViewport keyboard simulation preserves draft and reachable actions; keyboard and inertness checks pass | Manual iOS/Android keyboard and screen-reader checks                                  |
| Every locale, theme and content combination        | Long Chinese/English strings, light/dark and forced colors sampled                                           | Product-language and long-document acceptance on representative devices               |
| Credential-backed AI generation                    | Authoring/review/progress/cancel source tests and nested real-module diagnostics fixture                     | Run generation against an authorized configured provider; no credentials bypassed     |
| Exhaustive per-dialog visual captures              | Every family has named source/route evidence below                                                           | Sample remaining task-specific busy/error/long-content combinations during release QA |

### Target Adoption Map

| Audit family       | Target composition                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| D01, D13, D21, D22 | Chooser/command anatomy; actual preview grid or result list; Add slide may use Studio for useful previews                |
| D02–D10, D17–D19   | Confirm/Form according to task; preserve reversible versus irreversible consequences and real operation policies         |
| D11–D12            | Shared shortcut-reference anatomy; one scrolling body and catalogue-owned key descriptions                               |
| D14                | Form with in-place operation progress/cancel; no new generation flow                                                     |
| D15, D20, D23, D24 | Review anatomy with one primary decision; registered child diagnostics; export settings as a form                        |
| D16                | Studio with one header, explicit authoring/preview panes and shared color adapters                                       |
| D25, D26           | Media/reference anatomy under public/presenter roots; inverse palette where intentional, same focus/dismissal discipline |
| P01–P06            | Shared panel/header/body grammar with explicit docked, overlay, embedded or sheet modes                                  |
| P07–P08, P12       | Form popover or sheet; constrained placement and domain-owned drafts                                                     |
| P09–P11, P13       | Flat contextual toolbar/menu grammar; retain existing command and selection model                                        |
| P14–P16            | Root-aware shell/workbench/feedback ownership; no globally privileged stale popup                                        |

### Required Interaction And Visual Matrix

Extend existing subsystem and UI-matrix tests instead of creating a second
unmapped catalog. A test must use the real caller composition: a token-string
assertion cannot prove clickability, and a picker-only test cannot prove editor
undo or selection.

| Scenario                                            | Required outcome                                                                                             | Nearest existing evidence seam                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Modal -> select/color -> nested review              | Active child hit-tests above parent; other branches inert; one Escape/one focus return                       | `overlay-stack.test.tsx`, `popover.test.tsx`, `color-picker.test.tsx`; presentation focus/mobile and UI-matrix specs |
| Parent closes while child is open                   | No orphan portal/listener, duplicate focus restoration or residual scroll lock                               | Shared overlay/portal tests plus an actual AI/visual export workflow                                                 |
| Sheet opens over stage / document export            | Surface is above its own scrim; background commands cannot fire                                              | `e2e/presentation/touch-controls.spec.ts`, `e2e/ui-matrix/document-editor-ui.spec.ts`                                |
| Color drag, hex draft, preset, reset, cancel        | One committed domain edit; no cancel autosave/undo entry; formats/binding/opacity preserved                  | Picker tests plus presentation command path, Lexical formatting and visual export tests                              |
| Selection change / remote update during color draft | Never commit to the wrong object or revert unrelated edits                                                   | Presentation/editor owner integration tests                                                                          |
| Mobile inspector and history                        | One header/close control, valid selected view, usable fields and pinned actions                              | `slides-layout-screenshots.spec.ts`, `document-metadata-history-ui.spec.ts`                                          |
| Destructive, busy and failure states                | Correct consequences and initial focus; duplicate submission blocked; real cancel/retry preserved            | Dashboard/trash, workspace/account lifecycle and conflict-recovery specs                                             |
| Wide, narrow, zoom, software keyboard               | Viewport-constrained popover, reachable footer, no app-level horizontal scroll                               | Existing UI-matrix browser profile; visualViewport and actual browser-zoom checks                                    |
| Keyboard, forced colors, light/dark, coarse pointer | Visible focus distinct from selection; readable states; nonoverlapping targets; no keyboard-to-stage leakage | Shared controls, presentation-controls and focus/mobile specs                                                        |
| Presenter fullscreen / public lightbox              | Visible owned portals, correct return focus, unchanged content and public restrictions                       | `present-export.spec.ts`, `public-render-ui.spec.ts`, share-lightbox tests                                           |

For each distinct anatomy, capture populated, long-label, empty/error and busy
examples at 1440x900, 1280x800, 768x1024, 375x812 and 320x720 as applicable.
Also check 200% browser zoom and actual coarse-pointer mode; a narrow screenshot
is not proof of zoom or touch behavior. Include Chinese/long translations,
reduced motion, forced colors, light/dark, and at least a browser smoke outside
Chromium for custom pointer/focus/fullscreen behavior. Record unavailable
environments as gaps, not passed checks.

Definition of done for consolidation: every D/P ledger family is covered;
native color inputs are gone; no unknown chrome tokens remain; modal paint and
interaction ownership agree; dialog/panel anatomy meets the measured grammar;
existing content, permission, persistence, undo and export contracts still
hold. Update current-behavior docs and the migration ledger only after that
family's implementation and evidence land.

## Acceptance Gate For Each Batch

1. Capture the existing layout and important interactions before editing.
2. Preserve all existing actions, visible data, permission gates, URL state,
   editing shortcuts, return focus, and content/export theme boundaries.
3. Format touched files, lint touched lintable files, typecheck the appropriate
   scope, and run the nearest subsystem and shared-primitive tests.
4. Run mapped browser coverage and inspect actual screenshots at 1440×900,
   1280×800, 768×1024, 375×812, and 320×720. Include light/dark, keyboard-only,
   coarse pointer, long content, 200% zoom, and forced colors where relevant.
5. Verify label baselines, equal control heights, shared gutters, semantic row
   grouping, unclipped focus/menu geometry, and no accidental app overflow.
   In the desktop inspector, common geometry and typography must not be pushed
   below redundant headings, oversized swatches, or nested padding.
6. Cover populated, empty, loading, error, disabled/read-only, and destructive
   states. Update UI-matrix registrations only when coverage actually changes.
7. Update current-behavior docs only for implemented changes and record the
   remaining migration work here.

## Non-Goals

No new product features, routing redesign, backend changes, saved-content
migration, visual-content palette changes, new framework, public prototype
routes, automatic commits, or removal of current functionality. This plan does
not authorize replacing the current presentation subsystem with legacy bridges.
