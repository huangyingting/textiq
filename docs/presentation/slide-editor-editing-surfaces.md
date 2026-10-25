---
type: "design"
status: "current"
last_updated: "2026-10-25"
description: "Interaction ownership rules for the slide editor canvas popover, element popover toolbar, right inspector panel, right-click menu, and layer management."
---

# Slide Editor Editing Surfaces

The slide editor exposes three editing surfaces with distinct ownership:

- Popover toolbar: nearby, high-frequency edits for the current object.
- Right inspector panel: the complete configuration surface for the current object.
- Right-click menu: object operations such as clipboard, grouping, locking, hiding, and connector detachment.

Canvas is treated as an editable object. Its popover toolbar owns common current-slide actions, while deck-level actions stay in the top toolbar.

## Canvas Popover Toolbar

The canvas popover appears when the slide/canvas is the current object.

It includes:

- Current slide background color.
- Insert text.
- Insert shape, with shape choice handled by the insert flow.
- Insert image.
- Insert visual.
- Insert connector.
- Insert table.
- Insert from document when document source blocks are available.
- A More/Inspector entry that opens the right inspector panel for full canvas configuration.

It excludes:

- Add slide, duplicate slide, and delete slide. These are top-toolbar deck/slide actions.
- Deck theme, brand, global font, master, and deck chrome settings.
- Clipboard, grouping, locking, hiding, and layer ordering operations.

## Element Popover Toolbar

The element popover appears for the current element and only exposes commonly used properties for that element type, plus a More/Inspector entry that opens the right inspector panel.

Shared rules:

- Clipboard, duplicate, delete, group, ungroup, lock, and hide are not element-popover actions.
- Bring forward, send backward, bring to front, and send to back operate within
  the selected objects' sibling context. Single non-connector objects also expose
  left/right 15-degree rotation shortcuts.
- More opens the right inspector panel at the current object's default full-configuration panel. It does not open a popover submenu of panel links.
- The right inspector panel remains the source of complete configuration, including properties duplicated in the popover.
- The toolbar uses a flat borderless surface, quiet icon buttons, and compact custom selects consistent with the inspector fields.
- Number fields accept typed drafts without premature limits. Enter or blur
  commits once within the field's bounds; Escape cancels. Empty drafts restore
  the previous value without changing the object, and moving to another object
  discards the draft.

Text popover:

- Includes bold, italic, underline, strikethrough, text color, font size, and text alignment.
- Includes list, indent, and link controls only while inline text editing supports them.
- Custom text-color editing preserves the selected inline range while typing
  and when focus returns from the picker to its toolbar trigger.
- Excludes role selection, text content editing, font family, line height, and advanced typography.

Shape popover:

- Includes fill color, stroke color, stroke width, opacity, and rotation shortcuts.
- Excludes shape type. Shape choice belongs in the insert flow and the full right panel.

Image popover:

- Includes image fit, crop toggle, reset crop, opacity, and rotation shortcuts.
- Excludes image replacement, numeric crop sides, brightness, contrast, saturation, blur, and source/binding/layer settings.

Visual popover:

- Includes transparent background.
- Live visuals keep their authored background unless content or resolved style
  enables transparency, matching the toggle and exported rendering.
- Excludes visual replacement and visual theme/style selection.

Connector popover:

- Includes routing, line color, line width, start arrow, and end arrow.
- Excludes endpoint detachment and exact endpoint coordinates.

Table popover:

- Includes enter table edit, add row, add column, delete row, delete column, and header row toggle.
- Table row and column commands are allowed here because they are core table content editing, not generic object operations.
- Escape commits the active cell before leaving cell-edit mode and returning
  focus to the table, including when no blur event is emitted.
- Add/insert row and column commands generate collision-free row and column IDs
  even after middle rows or columns are deleted, so repeated table edits do not
  duplicate structural identifiers.

Multi-selection popover:

- Includes align, distribute, and match-size commands.
- Hides single-object text, shape, media, connector, and table property controls;
  selecting multiple text objects does not duplicate text/object alignment icons
  or silently format only the first object.
- Also includes the shared sibling-layer ordering controls.
- Excludes group, ungroup, delete, duplicate, clipboard, lock, and hide.

## Right Inspector Panel

The right inspector panel is hidden by default and opens only through the popover More/Inspector entry, a fixed inspector entry, or a keyboard/command-palette path. Selecting an object does not automatically open it.

Desktop behavior:

- The panel occupies a right-side layout column when open.
- Closing the panel restores the stage width.

Mobile behavior:

- The panel opens as a sheet/drawer.

Panel header:

- Shows the current target: Canvas, Text, Shape, Image, Visual, Connector, Table, Group, Selection, Decoration, or the object's name when available.
- Provides a close button.
- Updates as selection changes while the panel is open.
- Falls back to Canvas when the previous target is deleted.

Panel content:

- The header identifies the current object and its type. The view selector offers Design plus the available Notes, Source, Layers, and Diagnostics views on both desktop and mobile.
- Design groups configuration into collapsible sections. Single objects show Position & size, Content, Appearance, and applicable Image adjustments and Effects sections. Multi-selection shows shared arrangement and effects controls rather than one object's content.
- Position and dimensions use paired compact fields; alignment actions use labelled icons. Content and Appearance start expanded. Image adjustments and Effects start collapsed unless opened directly by an inspector command.
- Sections and controls use borderless chrome with softly shaded fields and visible keyboard focus. Sliders place the label, a thin unboxed track, and the current value on one row. These styles are scoped to presentation controls.
- Labels, fields, font names, hex values and source metadata use the same app UI
  font. The selected content font affects the slide, not the inspector's labels
  or selected font-name control. Font size uses the same draft/commit behavior
  as the popover toolbar.
- Custom editor selects show a check gutter and align the selected row with the trigger where viewport space permits. Menus stay inside the viewport and support arrows, Home/End, type-ahead, Enter/Space, Escape, and Tab; disabled controls and options remain unavailable.
- Slide Design groups Template, Slide controls, Deck chrome, and Background & source. Deck chrome starts collapsed. Theme binding is available within an object's Appearance section.
- Geometry, content, style, and effect changes use the existing editor handlers and undo/autosave path. Supporting views remain separate from Design; Layers retains its selection-mode behavior.
- Table Content uses an editable grid with column labels, row numbers, a sticky
  header, and local scrolling capped at 192px. Columns retain at least 96px
  rather than shrinking every cell to fit a wide table into the inspector.
  Focusing a cell selects its row and column as the structure-operation target.
  Append-row/column actions sit beside the grid count; each target selector has
  one equal-width Before/After/Delete action row. Header and caption settings
  follow in a separate flat group. The last row/column cannot be deleted.
- Includes all popover-exposed properties plus advanced properties.
- Removes editable raw Layer/zIndex fields from ordinary geometry editing.

## Right-Click Menu

The right-click menu owns object operations.

It includes:

- Select overlapping layer/object when multiple candidates are under the pointer.
- Copy.
- Cut.
- Paste.
- Duplicate.
- Delete.
- Group and ungroup.
- Lock and unlock.
- Hide and show.
- Detach connector start/end for connectors attached to nodes.

It excludes:

- Edit text and edit table. Enter editing through double click, Enter, or table-specific editing controls.
- Bring to front, send to back, bring forward, and send backward.
- Style, color, typography, crop, image adjustment, source, binding, diagnostics, and inspector-tab navigation.

## Group Selection And Editing

Grouping is a structural operation, not an editing mode.

Group behavior:

- Grouping selected elements creates a group and selects the new group.
- Grouping does not enter a persistent group editing mode.
- The editor does not show an `Editing group` badge or an `Exit` button.
- Ungrouping finds the selected group at any supported nesting depth, replaces it
  with its direct children at the same parent/sibling position, and selects those
  former children. Nested group children remain grouped until explicitly
  ungrouped.
- Locked or hidden groups cannot be grouped or ungrouped. This prevents a
  structural command from bypassing lock state or making a hidden subtree
  visible.
- Groups are logical selection and stacking containers. Their children retain
  slide-absolute frames and rotations; group move, resize, and rotation commands
  bake geometry changes into descendants.
- Renderers and exporters therefore do not paint group fill/effects or apply a
  nested group transform. Group layout remains authoritative for selection
  bounds, manipulation, hit testing, and placement of the whole subtree among
  the group's siblings.
- Logical groups do not support `style` or `localStyle`. The schema rejects both
  fields, group creation does not write them, and style-binding/local-style
  commands ignore group targets. Visual styling belongs to descendants and keeps
  the normal theme binding, deck override, and node `localStyle` precedence,
  including for source-linked descendants.

Group child selection uses progressive clicks:

- First click on a grouped element selects the parent group.
- When the parent group is already selected, clicking a child selects that child.
- When a group child is selected, its popover toolbar and right inspector panel show the child configuration, not the parent group configuration.
- Clicking empty space inside the selected group keeps the parent group selected.
- Double-clicking a grouped text/table child enters that child editing surface directly; double-clicking grouped shapes, images, visuals, or connectors selects the child.

Group context is visual only:

- When a group child is selected, the parent group may show a lightweight context outline.
- The context outline does not create a mode and does not need an explicit Exit action.
- Escape exits by selection hierarchy: text/table editing first, then child to parent group, then parent group to canvas/no selection.

## Layer Management

Each parent node is an independent stacking context. Direct siblings are sorted
back-to-front by finite `layout.zIndex`; missing, `NaN`, and infinite values
deterministically fall back to zero, and source order is the stable tie-break.
A grouped child's z-index competes only with children of the same group, never
with the group's top-level siblings.

Layer management lives in the right inspector panel's Layers panel.

The Layers panel:

- Shows nested user layers in the same canonical foreground-to-background order
  used by editor, present/public rendering, hit testing, and export.
- Shows generated theme decoration and deck chrome layers as read-only generated groups.
- Supports rename, hide/show, and lock/unlock for user layers.
- Supports move controls only between direct siblings in the same parent.
- Does not move a node across a group boundary or into a different parent.

Popover bring/send shortcuts complement the full Layers controls; they do not
move objects across group boundaries. Layers move controls update and normalize the selected sibling
set only; unrelated parent contexts retain their z-index values. Internal
`zIndex` remains part of the data model and render order but is not an ordinary
user-editable field.

## Browser Regression Coverage

`e2e/presentation/popup-toolbar.spec.ts` exercises the actual authenticated slide
route with isolated canvas, text, inline-text, shape, image, visual, connector,
table, multi-selection, group, and generated-element fixtures. Assertions inspect rendered styles,
content, SVG paths/markers, dimensions, disabled limits, numeric drafts, keyboard
focus, inspector handoffs, undo/redo, and saved reload rather than treating a
successful click as proof of an edit. The inline selection, list, and table
workflows in `slides-smoke.spec.ts` supply additional persistence regressions.
