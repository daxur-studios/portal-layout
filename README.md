# @daxur-studios/portal-layout

A decoupled layout portal engine for Angular applications, built with a CDK-like approach to give consuming applications maximum freedom over how layout areas, collapsible panels, and content projection behave.

This workspace was generated using Angular CLI `v20.3.4` and uses `@angular/cdk` for template-to-outlet projection.

## Try the player demo

Watch [Drift](demos/player.html), a small Angular music player with a simulated
playback clock, adapt to two screen sizes.

| Narrated walkthrough | What to watch for |
| --- | --- |
| [Desktop · 28 s · 704 KB](demos/media/desktop.mp4) | Open Field notes. The same album cover shrinks into the toolbar beside a Save button that disappears when you leave. |
| [Phone · 21 s · 436 KB](demos/media/phone.mp4) | Fold the queue, open navigation from one icon, then dock the controls below the header while the clock keeps running. |

Both MP4s use HEVC video and AAC audio. If the preview is unavailable, download
the file and open it in a player that supports HEVC.

Run `npm run build:showcase` and serve the local output in
`artifacts/videos/drift/app/browser/` with a static web server. See
[recording instructions](demos/README.md) to reproduce either walkthrough.

---

## Key Core Concepts

### 1. Flexible Portal Projection
Any component in any page can dynamically register and project content into predefined areas of the page shell using:
* `[portalTarget]`: Directive to declare a template to be projected.
* `<portalOutlet>`: Component that queries the registry and renders the active templates.

### 2. Occupied space and floating widgets
* For rows whose contents set their height, use [portalFlowWidget](projects/portal-layout/README.md#content-sized-rows).
* Rendered outlet entries reserve their boxes automatically. Import `PortalReservationDirective` and use `portalReserve="graph.minimap"` on other occupied controls.
* Keep a [persistent widget](projects/portal-layout/README.md#persistent-widgets) mounted while it travels between slots. Use `findFloatingSlot` for custom placement.
* For a collapsible header use [`PortalNavigationComponent`](projects/portal-layout/README.md#collapsible-navigation). Project branding and links, theme the handle or supply your own template.
* Use [`PortalPanelComponent`](projects/portal-layout/README.md#collapsible-sidebars-and-toolbars) for individual sidebars and toolbars or opt areas into the standard shell's `panels` input.
* Place a [`PortalEdgeHandleComponent`](projects/portal-layout/README.md#draggable-edge-handles) on a positioned edge for a draggable notch or pill with keyboard control.
* On the Æ host run `ae app layout <app> --route /path --viewport 390x844 --slot 48x48 --check`. See the [package guide](projects/portal-layout/README.md#occupied-space-and-floating-controls) for coverage and limitations.

### 3. Responsive "Fit-to-Area" Auto-Scale (Conceptual)
* Supports scaling components dynamically when their default dimensions exceed the available width/height of the layout slot.
* By applying `transform: scale()` via ResizeObserver and container queries, components can gracefully shrink-to-fit without breaking overall page flow.

### 4. Premade Layouts
* Provides `<standardShellLayout>` representing a typical application grid layout containing `topToolbar`, `leftSidebar`, `rightSidebar`, `bottomToolbar`, and a main content slot.

### 5. Nested Custom Areas
* Outlets can be nested inside projected templates, allowing pages to register custom nested layouts (e.g. adding a custom "actions area" nested inside a standard "top header" layout).

---

## Getting Started

For Angular apps created with Æ, `ae repo new my-app --visibility private` previews
the Portal Layout starter. Use `--plain-angular` to opt out. For an existing app
review `ae repo check --capabilities angular-app` from its package root first.
See the [agent skill](projects/portal-layout/.agents/skills/portal-layout/SKILL.md)
for choosing between route actions, persistent widgets and content-sized rows.

### 1. Define the Shell Layout (App Level)
```html
<standardShellLayout>
  <!-- Main content goes here -->
  <router-outlet></router-outlet>
</standardShellLayout>
```

### 2. Project Content (Page/Component Level)
Project custom panels, actions, or views from anywhere in your page's template tree:
```html
<!-- Inside any page or subcomponent -->
<ng-template portalTarget="rightSidebar" lane="panel">
  <div class="production-preview-panel">
    <h3>Preview with real data</h3>
    <p>Context-aware tools rendered automatically in the sidebar.</p>
  </div>
</ng-template>

<ng-template portalTarget="topToolbar">
  <button (click)="save()">Save Action</button>
</ng-template>
```

---

## CLI Commands

### Build the Library
To compile the library in partial compilation mode (ready to publish or consume locally):
```bash
npm run build
```
Build output is saved to `dist/portal-layout/`.

### Restore a local snapshot

Daemon and Æ pin a local archive by the first 12 hex digits of its SHA-256 digest.
From the matching source revision, use the following PowerShell commands. Compare the
resulting name with the consumer lockfile before restoring dependencies. Keep a different
digest as a new snapshot and leave the existing pin intact.

```powershell
npm run build:portal-layout
if ($LASTEXITCODE) { throw 'Build failed' }
$stage = New-Item -ItemType Directory -Path "ignore/packages/$([guid]::NewGuid())"
$pack = npm pack ./dist/portal-layout --pack-destination $stage.FullName --json | ConvertFrom-Json
if ($LASTEXITCODE) { throw 'Pack failed' }
$archive = Join-Path $stage.FullName $pack.filename
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $archive).Hash.Substring(0, 12).ToLowerInvariant()
$target = "ignore/packages/$([IO.Path]::GetFileNameWithoutExtension($pack.filename))-$hash.tgz"
if (!(Test-Path -LiteralPath $target)) { Move-Item -LiteralPath $archive -Destination $target }
Write-Output $target
```

### Publish to npm

The workspace root is private; publish the built library with these commands:

```powershell
npm run publish:check
npm login --auth-type=web --registry=https://registry.npmjs.org/
npm run publish:portal-layout
npm view @daxur-studios/portal-layout version --registry=https://registry.npmjs.org/
```

Complete npm's browser/2FA prompts locally with an account allowed to publish under `@daxur-studios`. The script rebuilds the production distribution and publishes it publicly. Change `projects/portal-layout/package.json` for later release versions; an existing published version cannot be reused. See the [package usage guide](projects/portal-layout/README.md) and [publishing plan](docs/plans/00_npm-publishing.md).

### Run Unit Tests
```bash
ng test
```
