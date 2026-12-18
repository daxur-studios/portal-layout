---
name: portal-layout-usage
description: Use @daxur-studios/portal-layout for Angular shell actions, collapsible navigation, themed handles, persistent or moving widgets, overlay collisions and resize flicker.
---

# Portal Layout

## When to apply

Use this skill when a page contributes to another part of the shell, a control
moves between panels, or a floating widget needs to avoid a minimap or toolbar.
On an existing app start with one outlet. Preserve its routing, styling and state.

## Install and peers

Check the app's declared package and lockfile first. This build needs Angular
core and common `^20.3.0` and CDK `^20.0.0`. Use the project's approved package
source. A local `file:` archive must exist before installation.

## Public entry points

Import standalone directives, components and services from
`@daxur-studios/portal-layout`. The package root `README.md` has complete
examples, handle tokens, placement requests and custom measurement hooks.

## API reference

- **Page actions** — `PortalTargetDirective` registers an `ng-template` after render.
  It reads `portalTarget`, `lane` (default `default`), `order` (ascending, default 0)
  and optional `portalTargetWidth` once. Destruction unregisters the entry.
  `PortalOutletComponent` takes `area` and optional `[lanes]`. Use a shared
  `PortalRegistryService`. `StandardShellLayoutComponent` offers topToolbar,
  bottomToolbar, leftSidebar and rightSidebar around the main content.
- **Collapsible areas** — use `PortalNavigationComponent` on a header with a unique
  `portalNavigation` ID and `portalBrand` on persistent branding. A
  `PortalPanelComponent` needs `portalPanel`, `edge` and `handleLabel`.
  Choose button, pill or icon. Theme `--portal-handle-*` on the host or provide
  a non-interactive `[handleTemplate]`. Keep the native button and accessible name.
  `PortalEdgeHandleComponent` offers draggable notch or pill grips. The app owns
  expanded state and can save `(offsetChange)`.
- **Persistent character or player** — keep one `PortalWidgetDirective` at the
  shell root outside routes, transformed ancestors and panels. A matching
  `PortalWidgetSlotDirective` needs visible dimensions. Highest visible
  `widgetPriority` wins. The host follows the slot visually, then floats or
  hides if no space fits. `[widgetExpanded]` fills the viewport. For temporary
  requests use `PortalWidgetPlacements.requestPlacement(id, placement, destroyRef)`
  on a shared instance. The owner releases its request on destruction.
- **Content-sized controls** — `PortalFlowWidgetDirective` moves the same element
  into the empty slot named by `[widgetDestination]`. Let the row size itself.
  Reinsertion on older browsers may restart native animations. Both widget types
  accept `[widgetAnimate]="false"` and respect reduced motion.
- **Obstacles** — outlet entries, navigation, panels and handles reserve their
  bounds automatically. Use `PortalReservationDirective` on the visible box of
  other controls. Give it a structural name without user data. For custom overlays
  use `PortalReservations`, `measureReservations` and `findFloatingSlot`.

## Examples

```html
<!-- Shell -->
<portalOutlet area="toolbar" />
<!-- Routed page -->
<ng-template portalTarget="toolbar"><button type="button">Save</button></ng-template>
```

```html
<!-- Shell with two docks and one persistent instance -->
<header><div portalWidgetSlot="face" style="width:40px;height:40px"></div></header>
@if (open()) {
  <aside><div portalWidgetSlot="face" [widgetPriority]="1" style="height:140px"></div></aside>
}
<app-character portalWidget="face" />
<mr-minimap portalReserve="graph.minimap" />
```

## Troubleshooting

- Missing or stale actions — check the shared registry and lane filter. Recreate
  the template registration when the target changes. Test navigation away.
- Flickering footer — use an in-flow row and remove height feedback between
  widget and placeholder. Test first paint and resize, including the return trip.
- Overlap — on an Æ development host, adapt this probe to the actual app and selectors.

```sh
ae app layout my-app --route /graph --track app-character --expect-from mr-minimap --avoid mr-minimap --viewport 1280x800 --resize 390x844,1280x800 --check
```

Require zero flagged frames and no unexpected overlaps. Exit 2 reports a conflict,
1 an inspection error. Check collapse and reopen separately. Samples can miss
flashes. A clean reservation list cannot cover unregistered controls or canvas pixels.

## Version notes

Local builds can share version 0.0.1. Verify exports against the pinned archive
before using newer widgets. The package root is the only public code entry point.
