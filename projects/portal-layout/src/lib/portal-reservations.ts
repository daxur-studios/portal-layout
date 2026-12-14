import { DestroyRef, Directive, DOCUMENT, ElementRef, Injectable, effect, inject, input, isDevMode, signal } from '@angular/core';

/** A named region in viewport coordinates. Keep the label independent of page content. */
export interface PortalReservation {
  readonly name: string;
  readonly element: HTMLElement;
  /** A root-mounted widget belongs to its dock even though it sits outside the dock's DOM. */
  readonly dock?: () => HTMLElement | null;
  /** Report the current mode of a moving widget without coupling it to a particular shell. */
  readonly placement?: () => string | undefined;
}

/** Share occupied space across independently scoped outlets without sharing their portals. */
@Injectable({ providedIn: 'root' })
export class PortalReservations {
  private readonly regions = signal<readonly PortalReservation[]>([]);
  readonly entries = this.regions.asReadonly();

  constructor() {
    const view: PortalLayoutDebugWindow | null = inject(DOCUMENT).defaultView;
    if (!isDevMode() || !view) return;
    const inspect = (slot?: FloatingSize) => inspectPortalLayout(this.entries(), slot);
    view.inspectShellLayout = inspect;
    inject(DestroyRef).onDestroy(() => {
      if (view.inspectShellLayout === inspect) delete view.inspectShellLayout;
    });
  }

  /** Release only the registering instance, including during overlapping route changes. */
  reserve(region: PortalReservation): () => void {
    this.regions.update(current => [...current, region]);
    return () => this.regions.update(current => current.filter(item => item !== region));
  }
}

/** Mark a layout box so floating widgets can avoid it without knowing which library owns it. */
@Directive({ selector: '[portalReserve]' })
export class PortalReservationDirective {
  readonly name = input.required<string>({ alias: 'portalReserve' });
  private readonly regions = inject(PortalReservations);
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;

  constructor() {
    effect(cleanup => cleanup(this.regions.reserve({ name: this.name(), element: this.element })));
  }
}

/** Leave the same separation between floating widgets as between stacked overlay entries. */
const OVERLAY_GAP_PX = 8;

/** Preserve the original inset from the viewport edge when the default corner is free. */
const VIEWPORT_INSET_PX = 16;

/** Ignore empty lanes and offscreen panels when checking for available space. */
export function measureReservations(entries: readonly PortalReservation[], except?: HTMLElement) {
  return entries.flatMap(({ name, element, dock, placement }) => {
    if (element === except || !element.isConnected || getComputedStyle(element).visibility !== 'visible') return [];
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.right <= 0 || rect.bottom <= 0 ||
        rect.left >= window.innerWidth || rect.top >= window.innerHeight) return [];
    return [{ name, rect, element, dock: dock?.(), placement: placement?.() }];
  });
}

/** Check actual overlap for diagnostics or request additional clearance for placement. */
export function intersects(a: DOMRectReadOnly, b: DOMRectReadOnly, gap = 0): boolean {
  return a.left < b.right + gap && a.right > b.left - gap &&
    a.top < b.bottom + gap && a.bottom > b.top - gap;
}

/** Describe measured boxes and conflicting siblings without exporting text, HTML or graph data. */
export function inspectPortalLayout(entries: readonly PortalReservation[], slot?: FloatingSize) {
  const boxes = measureReservations(entries);
  const names = new Map<string, number>();
  const regions = boxes.map(({ name, rect, element, placement }) => {
    const count = (names.get(name) ?? 0) + 1;
    names.set(name, count);
    return {
      name: count === 1 ? name : `${name}#${count}`,
      placement,
      child: element.firstElementChild?.localName,
      xywh: [rect.x, rect.y, rect.width, rect.height].map(Math.round),
    };
  });
  const overlaps: string[][] = [];
  boxes.forEach((a, i) => boxes.forEach((b, j) => {
    if (j <= i || a.element.contains(b.dock ?? b.element) || b.element.contains(a.dock ?? a.element)) return;
    if (intersects(a.rect, b.rect)) overlaps.push([regions[i].name, regions[j].name]);
  }));
  const { innerWidth: width, innerHeight: height } = window;
  const free = slot && findFloatingSlot(width, height, slot, boxes.map(box => box.rect));
  return {
    viewport: [width, height], regions, overlaps,
    slot: free ? [free.x, free.y, free.width, free.height] : free,
  };
}

/** Angular development builds expose measurements for the lifetime of the app. */
export interface PortalLayoutDebugWindow extends Window {
  inspectShellLayout?: (slot?: FloatingSize) => ReturnType<typeof inspectPortalLayout>;
}

/** Rectangular widgets can request their actual footprint instead of a bounding square. */
export interface FloatingSize {
  width: number;
  height: number;
}

/** Refresh placement on layout changes and return one cleanup for the caller's render effect. */
export function observePortalLayout(
  elements: readonly HTMLElement[], sync: () => void, onViewportResize: () => void = sync,
): () => void {
  const observer = new ResizeObserver(sync);
  // A dragged tab moves without changing its dimensions. Observe its inline offset as well.
  const moves = new MutationObserver(sync);
  for (const element of elements) {
    observer.observe(element);
    if (element.matches('portal-edge-handle')) {
      moves.observe(element, { attributes: true, attributeFilter: ['style'] });
    }
    if (element.parentElement) observer.observe(element.parentElement);
  }
  window.addEventListener('resize', onViewportResize);
  document.addEventListener('scroll', sync, true);
  document.addEventListener('transitionend', sync, true);
  sync();
  return () => {
    observer.disconnect();
    moves.disconnect();
    window.removeEventListener('resize', onViewportResize);
    document.removeEventListener('scroll', sync, true);
    document.removeEventListener('transitionend', sync, true);
  };
}

/**
 * Prefer the bottom right, then stack above occupants before moving left.
 * Only try edges where a free rectangle can end. Return null if no safe spot remains.
 */
export function findFloatingSlot(
  width: number, height: number, size: number | FloatingSize, occupied: readonly DOMRectReadOnly[],
): DOMRectReadOnly | null {
  const w = typeof size === 'number' ? size : size.width;
  const h = typeof size === 'number' ? size : size.height;
  if (!(w > 0 && h > 0)) return null;
  const right = width - VIEWPORT_INSET_PX;
  const bottom = height - VIEWPORT_INSET_PX;
  const descending = (a: number, b: number) => b - a;
  const xs = [right, ...occupied.map(box => box.left - OVERLAY_GAP_PX)].sort(descending);
  const ys = [bottom, ...occupied.map(box => box.top - OVERLAY_GAP_PX)].sort(descending);
  for (const x of xs) {
    if (x > right || x - w < VIEWPORT_INSET_PX) continue;
    for (const y of ys) {
      if (y > bottom || y - h < VIEWPORT_INSET_PX) continue;
      const rect = new DOMRectReadOnly(x - w, y - h, w, h);
      if (!occupied.some(box => intersects(rect, box, OVERLAY_GAP_PX))) return rect;
    }
  }
  return null;
}
