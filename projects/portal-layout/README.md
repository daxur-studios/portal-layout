# @daxur-studios/portal-layout

Angular template portals for named layout areas. Register a template anywhere in an application's component tree and render it in a matching outlet, with optional lane filtering and ordering.

## Install

```bash
npm install @daxur-studios/portal-layout @angular/cdk@20
```

Required peers are Angular Common/Core `^20.3.0` and Angular CDK `^20.0.0`. Angular Material is not required.

## Use

Import `PortalOutletComponent` and `PortalTargetDirective` in the standalone components using them:

```ts
import {
  PortalOutletComponent,
  PortalTargetDirective,
} from '@daxur-studios/portal-layout';

// @Component({ imports: [PortalOutletComponent, PortalTargetDirective], ... })
```

Place the outlet in the shell and register content from a page/component sharing its registry:

```html
<portalOutlet area="rightSidebar" [lanes]="['panel']" />

<ng-template portalTarget="rightSidebar" lane="panel" [order]="10">
  <p>Page-specific sidebar content</p>
</ng-template>
```

Registration happens after the next render. Destroying the directive unregisters its portal automatically. Area names are application-defined; outlets without a `lanes` filter render every lane in the requested area, sorted by ascending `order`.

The package also exports `PortalRegistryService`, `PortalEntry`, and `StandardShellLayoutComponent`. The optional `standardShellLayout` component provides `topToolbar`, `bottomToolbar`, `leftSidebar`, and `rightSidebar` outlets around projected main content. Its default layout fills the viewport. Applications can compose their own outlets when they need a different shell.

## Collapsible navigation

Import `PortalNavigationComponent` and give each header a unique `portalNavigation` value.
This is the id of the inner navigation landmark, linked to its button. Use `portalBrand`
on each item that stays visible. Project ordinary anchors or Angular router links directly.

```html
<header portalNavigation="docs-links" region="docs.navigation" navigationLabel="Documentation"
  handleStyle="pill" handleLabel="Pages" section="Guide" compactQuery="(max-width: 720px)">
  <strong portalBrand>Docs</strong>
  <a href="/guide">Guide</a>
  <a href="/examples">Examples</a>
</header>
```

The menu starts expanded on wide screens and collapsed through 820px by default.
Crossing the breakpoint resets the choice. Escape closes the menu and focuses the handle.
Compact mode shows a scrollable grid and closes on ordinary same-tab link selection.
The links stay mounted. Pass the current page title to `[section]` for collapsed mode.
Use `#menu="portalNavigation"` for `menu.expanded()`, `menu.compact()`, `menu.toggle()`
and `menu.close()`. The entire header automatically reserves `navigation` (override with
`region`) and reports `expanded` or `collapsed` to `ae app layout`. Reserve it only once.

Choose `handleStyle="button"` (default), `"pill"` or `"icon"`. To draw the contents
yourself, supply a template. Keep it non-interactive and set `handleLabel` to the
accessible name. The library supplies the native button, focus and ARIA state.

```html
<ng-template #chevron let-open="expanded" let-small="compact" let-label="label">
  <span aria-hidden="true">{{ open ? '▴' : '▾' }}</span>
  @if (!small) { {{ label }} }
</ng-template>
<header portalNavigation="tools" handleLabel="Tools" [handleTemplate]="chevron">
  <a href="/editor">Editor</a>
</header>
```

Style the host and projected links in application CSS. The host exposes
`data-compact` and `data-expanded` with values `true` or `false`. Variables inherit per instance.

```css
header[portalNavigation] {
  --portal-handle-background: #172738;
  --portal-handle-color: white;
  --portal-handle-active-background: #224461;
  --portal-handle-active-color: #b8eaff;
  --portal-handle-focus: #60ceff;
  --portal-handle-border: 1px solid #517491;
  --portal-handle-radius: 1.5rem;
  --portal-handle-size: 44px;
  --portal-handle-padding: 0 1rem;
  --portal-handle-gap: 0.5rem;
  --portal-nav-gap: 0.75rem;
  --portal-nav-brand-gap: 0.5rem;
  --portal-nav-section-color: #74cff8;
  --portal-nav-link-gap: 0.4rem;
  --portal-nav-link-width: 9rem;
  --portal-nav-max-height: 40dvh;
}
header[data-compact="true"] a { display: flex; align-items: center; min-height: 44px; }
```

## Collapsible sidebars and toolbars

Import `PortalPanelComponent` to wrap an outlet or ordinary content. Give the body a
unique id via `portalPanel`. Use `edge="left"` or `"right"` for a sidebar and
`"top"` or `"bottom"` for a toolbar. Directional arrows point toward the edge
when open and away from it when closed. The handle stays in the layout.

```html
<ng-template #files let-open="expanded" let-title="label" let-edge="edge">
  <strong>{{ title }}</strong>
  <span aria-hidden="true">{{ open ? '−' : '+' }}</span>
</ng-template>
<aside portalPanel="file-list" region="editor.files" edge="left"
  handleLabel="Files" [handleTemplate]="files" [(expanded)]="filesOpen">
  <portalOutlet area="leftSidebar" />
</aside>
<section portalPanel="editor-tools" edge="top" handleStyle="pill" handleLabel="Tools">
  <portalOutlet area="topToolbar" />
</section>
```

Panels start expanded. Bind a writable signal such as `filesOpen = signal(false)` for
external control, or omit the binding for local state. A template reference
`#panel="portalPanel"` exposes `expanded()`, `toggle()` and `close()`. Escape folds the
nearest open panel and focuses its button. The hidden content stays mounted so inputs
and scroll positions survive reopening. Destroying a target still releases its entry.
The measured host reports `expanded` or `collapsed` to `ae app layout` under the panel
id or optional `region`. Avoid giving the closed host a fixed width or height.

All navigation handle presets, templates and `--portal-handle-*` variables above work here.
Panel templates also receive `edge`. Pass `[compact]` for your template's compact mode.
Custom shells can use `PortalHandleComponent` on a native `button[portalHandle]` with
`controls`, `handleLabel`, `[expanded]` and their own `(click)` handler.

```css
aside[portalPanel] {
  --portal-panel-width: min(18rem, 80vw);
  --portal-panel-gap: .5rem;
  --portal-panel-padding: .25rem;
  --portal-panel-overflow: auto;
  --portal-panel-background: #172738;
  --portal-handle-color: white;
}
aside[data-expanded="false"] { --portal-handle-radius: 100vmax; }
```

With `StandardShellLayoutComponent`, opt in per area. Unconfigured outlets keep their
original behaviour. Configured areas show a handle only while they have entries.
Area names double as body ids, so keep them unique on the page.

```html
<standardShellLayout [panels]="{
  leftSidebar: { handleLabel: 'Files', handleStyle: 'icon' },
  bottomToolbar: { handleLabel: 'Output', handleStyle: 'pill' }
}">
  <router-outlet />
</standardShellLayout>
```

## Draggable edge handles

Use `PortalEdgeHandleComponent` inside a positioned panel when its toggle should sit
outside the panel and slide along the edge. The app owns the panel, including what
stays mounted and where to save the position. Keep the handle mounted with its parent
stretched along the drag axis even when closed. For example, given writable signals
`open = signal(true)` and `offset = signal(50)`:

```html
<header style="position: relative">
  <portal-edge-handle edge="top" controls="tools" region="tools.handle"
    handleLabel="Tools" gripLabel="Move tools handle" [(offset)]="offset"
    [expanded]="open()" (toggled)="open.set(!open())" />
  <div id="tools" [hidden]="!open()"><portalOutlet area="topToolbar" /></div>
</header>
```

The tab points into the workspace from `top`, `bottom`, `left` or `right`. Drag its
grip or use the corresponding arrow keys, Home and End. `offsetChange` reports a
percentage between 10 and 90 on release or a key step. Set `[proximity]="0"` to
disable nearby pointer detection. Reduced motion suppresses zoom. The handle reserves
its own region and reports its state, including while the panel is collapsed.

Choose `handleStyle="notch"` (default) or `"pill"`, project a non-interactive icon
marked `portalGrip`, or supply `[handleTemplate]` for the toggle. The shared handle
colour, active colour, background, active background, focus, padding and gap tokens
apply. Edge handles also accept `--portal-handle-outline`, `--portal-handle-active-outline`,
`--portal-handle-curve`, `--portal-handle-icon-size`, `--portal-handle-shadow`,
`--portal-handle-zoom`, `--portal-handle-z-index` and `--portal-handle-anchor`
(100% outside the panel, 0 at the inside edge of a neighbouring workspace).

## Content-sized rows

For playback controls or a wrapping toolbar, import `PortalFlowWidgetDirective` and
`PortalWidgetSlotDirective`. Give each destination its own empty, visible slot.

```html
<header portalWidgetSlot="controls.top"></header>
<footer portalWidgetSlot="controls.bottom"></footer>
<div portalFlowWidget="controls" [widgetDestination]="compact() ? 'controls.top' : 'controls.bottom'">
  <app-playback />
</div>
```

The same host moves into the named slot. Its content sets the row height in normal
flow, including on resize. Avoid feeding its measured height back into the slot.
The host stays at its declaration site while the destination is absent. It follows
the destination's styles, keyboard order and clipping. Use an untransformed wrapper.
Browsers without `moveBefore` reinsert the element and restore focus, which can
restart native animations. Explicit moves use translation for 340ms by default.
Set `[widgetDuration]` in milliseconds or `[widgetAnimate]="false"` to skip travel.
Initial mounting, resize and reduced motion have no travel.

## Persistent widgets

Import `PortalWidgetDirective` and `PortalWidgetSlotDirective`. Mount one widget at
the shell root, outside the router, collapsing panels and transformed ancestors.
Give each destination a real size. A routed page can supply a slot via `portalTarget`.

```html
<header>
  <div portalWidgetSlot="player" style="width: 40px; height: 40px" aria-hidden="true"></div>
</header>
@if (sidebarOpen()) {
  <aside>
    <div portalWidgetSlot="player" [widgetPriority]="1"
         style="width: 100%; height: 140px" aria-hidden="true"></div>
  </aside>
}
<app-player portalWidget="player" [widgetExpanded]="fullScreen()"
            [widgetAnimate]="animate()" [widgetFloatingSize]="{ width: 96, height: 48 }" />
```

The highest priority visible slot wins. Ties use the newest registration. Removing,
hiding or scrolling a slot outside the viewport lets the next slot take over.
If none fits, the widget floats clear of registered regions (48px square by default).
If space runs out, it stays mounted and hidden until space returns. Its reservation
reports `docked`, `floating` or `expanded` via the layout inspector. Hidden widgets
have `data-placement="unavailable"` and drop out of measurements.

Docking and expansion animate by default. Set `--portal-widget-duration` (default 340ms),
`--portal-widget-easing`, or `[widgetAnimate]="false"` for instant changes. Reduced
motion, viewport resizes and automatic floating corrections always skip travel. A deliberate animated
move to an overlay can use a slot there. The directive owns fixed positioning, size,
visibility and transitions on the host. Style its content and z-index in the app.
Keyboard order stays at the mount point. Apps own focus handling and modal behaviour.
The travel path can cross other controls. Collision avoidance applies to floating
destinations and depends on the reservations below.

For a component that manages its own host, call
`injectPortalWidget(() => 'player', { expanded: this.fullScreen })` during construction.
Use its optional `measureSlot` callback to predict a sliding drawer's final bounds.

For shells that create only the active slot, keep a `PortalWidgetPlacements` instance
in a shell service. Read `placements().player` to decide where to render the slot.
The newest available request wins. The third argument ties it to the page's lifetime.

```ts
// Shell service
readonly widgets = new PortalWidgetPlacements(
  { player: 'toolbar' }, area => area !== 'sidebar' || this.sidebarOpen(),
);
// Routed page constructor
const placement = inject(ShellService).widgets.requestPlacement('player', 'sidebar', inject(DestroyRef));
// Optional early return to the previous placement
placement.release();
```

## Occupied space and floating controls

Each projected entry reserves its rendered wrapper as `area.lane`. Import
`PortalReservationDirective` for other controls, including controls from other packages.
Mark the visible box, for example `<mr-minimap portalReserve="graph.minimap" />`.
Use fixed structural names without user data. Avoid reserving transparent full-screen wrappers.
The directive releases the box when Angular destroys the view.

Inject `PortalReservations` and read `entries()` inside an Angular `afterRenderEffect`.
Use `observePortalLayout(elements, sync)` to remeasure on resize, scroll and transition end.
Pass its return value to the effect's cleanup. In `sync`, measure with
`measureReservations(entries, floatingElement).map(box => box.rect)` to exclude the widget
itself. Pass those rectangles to `findFloatingSlot(innerWidth, innerHeight, { width, height }, rectangles)`.
The result is a viewport rectangle for fixed positioning or `null` if no slot fits.
It prefers the lower right, then above, then left, with a 16px inset and 8px gap.

Development builds expose `window.inspectShellLayout({ width: 48, height: 48 })` while
the reservation service is active. The size is optional. In a registered Æ app use
`ae app layout <name> --route /path --viewport 390x844 --slot 48x48 --json`.
The snapshot contains viewport coordinates, structural labels, child tags, potential
overlap pairs and the optional free slot. Nested elements and their own docks are
intentional. Unregistered elements, clipping and drawing inside a canvas are outside
the check. The CLI uses a fresh browser context for each route.

## AI agent skills

Read `node_modules/@daxur-studios/portal-layout/skills/portal-layout/SKILL.md`
for the installed build's `portal-layout-usage` guide. Include that path in
project instructions for agents that do not read `.agents/skills.json`.
For tools that read the manifest, append this entry alongside other skills.

```json
{
  "entries": [
    { "path": "node_modules/@daxur-studios/portal-layout/skills" }
  ]
}
```

To catch flicker on an Æ development host, adapt the route and selectors below.
Check first appearance, then resize in both directions. A stable control should
have zero flagged frames. Sampling can miss brief changes.

```sh
ae app layout my-app --route /graph --track app-character --expect-from mr-minimap --avoid mr-minimap --viewport 1280x800 --resize 390x844,1280x800 --check
```

## Maintainers

From the repository root:

```powershell
npm run publish:check
npm login --auth-type=web --registry=https://registry.npmjs.org/
npm run publish:portal-layout
```

The publish script builds the production Angular package and publishes `dist/portal-layout`, using the version from `projects/portal-layout/package.json`. Complete npm's browser/2FA prompts locally. The logged-in account must have publish permission for the `@daxur-studios` scope.
