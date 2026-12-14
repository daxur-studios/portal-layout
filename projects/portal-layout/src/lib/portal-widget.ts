import {
  afterRenderEffect, DestroyRef, Directive, effect, ElementRef, inject, Injectable, input, signal,
} from '@angular/core';
import {
  findFloatingSlot, FloatingSize, measureReservations, observePortalLayout, PortalReservations,
} from './portal-reservations';

interface WidgetSlot {
  readonly name: string;
  readonly priority: number;
  readonly element: HTMLElement;
}

/** Keep all candidate docks alive during overlapping route and panel changes. */
@Injectable({ providedIn: 'root' })
class WidgetSlots {
  readonly entries = signal<readonly WidgetSlot[]>([]);

  register(slot: WidgetSlot): () => void {
    this.entries.update(items => [slot, ...items].sort((a, b) => b.priority - a.priority));
    return () => this.entries.update(items => items.filter(item => item !== slot));
  }
}

/** A sized placeholder. Highest visible priority wins, then the most recent registration. */
@Directive({ selector: '[portalWidgetSlot]' })
export class PortalWidgetSlotDirective {
  readonly name = input.required<string>({ alias: 'portalWidgetSlot' });
  readonly widgetPriority = input(0);
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly slots = inject(WidgetSlots);

  constructor() {
    effect(cleanup => cleanup(this.slots.register({
      name: this.name(), priority: this.widgetPriority(), element: this.element,
    })));
  }
}

/** Read options reactively so a widget can switch motion or expand without remounting. */
export interface PortalWidgetOptions {
  readonly expanded?: () => boolean;
  readonly animate?: () => boolean;
  readonly floatingSize?: () => number | FloatingSize;
  /** Optionally predict the final viewport bounds of a slot inside a sliding panel. */
  readonly measureSlot?: (element: HTMLElement) => DOMRectReadOnly;
}

/** A touch-sized fallback when the app has no usable dock. */
const DEFAULT_FLOATING_SIZE = 48;

function visibleDock(slots: readonly WidgetSlot[], measure: PortalWidgetOptions['measureSlot']) {
  for (const { element } of slots) {
    if (!element.isConnected || getComputedStyle(element).visibility !== 'visible') continue;
    const rect = measure ? measure(element) : element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.top >= 0 &&
        rect.right <= window.innerWidth && rect.bottom <= window.innerHeight) {
      return { element, rect };
    }
  }
  return null;
}

/**
 * Mount once in a stable shell and move the host visually. The DOM, focus and
 * child animations survive changes of page, destination and size.
 */
export function injectPortalWidget(name: () => string, options: PortalWidgetOptions = {}): void {
  const host = inject(ElementRef<HTMLElement>).nativeElement;
  const slots = inject(WidgetSlots);
  const reservations = inject(PortalReservations);
  let dock: HTMLElement | null = null;

  effect(cleanup => cleanup(reservations.reserve({
    name: name(), element: host, dock: () => dock, placement: () => host.dataset['placement'],
  })));

  afterRenderEffect(cleanup => {
    const id = name();
    const candidates = slots.entries().filter(slot => slot.name === id);
    const regions = reservations.entries().filter(region => region.element !== host);
    const expanded = options.expanded?.() ?? false;
    const animate = options.animate?.() ?? true;
    const size = options.floatingSize?.() ?? DEFAULT_FLOATING_SIZE;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const style = host.style;
    style.position = 'fixed';
    style.boxSizing = 'border-box';
    style.left = 'var(--portal-widget-x)';
    style.top = 'var(--portal-widget-y)';
    style.width = 'var(--portal-widget-width)';
    style.height = 'var(--portal-widget-height)';

    const place = (allowTravel: boolean) => {
      const target = expanded ? null : visibleDock(candidates, options.measureSlot);
      dock = target?.element ?? null;
      const rect = expanded
        ? new DOMRectReadOnly(0, 0, window.innerWidth, window.innerHeight)
        : target?.rect ?? findFloatingSlot(window.innerWidth, window.innerHeight, size,
            measureReservations(regions).map(region => region.rect));
      const previous = host.dataset['placement'];
      const placement = expanded ? 'expanded' : dock ? 'docked' : rect ? 'floating' : 'unavailable';
      host.dataset['placement'] = placement;
      style.visibility = rect ? '' : 'hidden';
      // Move clear of new obstructions immediately. Never fly in from a stale hidden position.
      const travel = allowTravel && animate && !motion.matches && previous && previous !== 'unavailable' &&
        (placement === 'docked' || placement === 'expanded');
      style.transitionProperty = travel ? 'left, top, width, height' : 'none';
      style.transitionDuration = 'var(--portal-widget-duration, 340ms)';
      style.transitionTimingFunction = 'var(--portal-widget-easing, cubic-bezier(.2,.85,.3,1))';
      if (!rect) return;
      style.setProperty('--portal-widget-x', rect.x + 'px');
      style.setProperty('--portal-widget-y', rect.y + 'px');
      style.setProperty('--portal-widget-width', rect.width + 'px');
      style.setProperty('--portal-widget-height', rect.height + 'px');
    };

    const sync = () => place(true);
    motion.addEventListener('change', sync);
    cleanup(() => motion.removeEventListener('change', sync));
    const elements = candidates.map(slot => slot.element);
    if (!expanded) elements.push(...regions.map(region => region.element));
    // A dock near the old viewport edge may now be offscreen. Snap before the next paint.
    cleanup(observePortalLayout(elements, sync, () => place(false)));
  });
}

/** Use on a stable root element, outside any routed or collapsible view. */
@Directive({ selector: '[portalWidget]' })
export class PortalWidgetDirective {
  readonly name = input.required<string>({ alias: 'portalWidget' });
  readonly widgetExpanded = input(false);
  readonly widgetAnimate = input(true);
  readonly widgetFloatingSize = input<number | FloatingSize>(DEFAULT_FLOATING_SIZE);

  constructor() {
    injectPortalWidget(this.name, {
      expanded: this.widgetExpanded, animate: this.widgetAnimate, floatingSize: this.widgetFloatingSize,
    });
  }
}

/** Default time for an explicit move between two in-flow destinations. */
const FLOW_TRAVEL_MS = 340;

/** Use native state-preserving moves where available. Older engines need focus restored. */
function moveWidget(host: HTMLElement, parent: HTMLElement, before: Node | null) {
  const destination = parent as HTMLElement & { moveBefore?: (node: Node, reference: Node | null) => void };
  if (destination.moveBefore && host.isConnected && parent.isConnected) {
    destination.moveBefore(host, before);
    return;
  }
  const focused = host.ownerDocument.activeElement;
  parent.insertBefore(host, before);
  if (focused instanceof HTMLElement && host.contains(focused)) focused.focus({ preventScroll: true });
}

/**
 * Move a content-sized row between empty slots. The browser lays out the row and its siblings
 * together, so the size of a placeholder never depends on a previous frame's widget size.
 */
@Directive({ selector: '[portalFlowWidget]' })
export class PortalFlowWidgetDirective {
  readonly name = input.required<string>({ alias: 'portalFlowWidget' });
  readonly widgetDestination = input.required<string>();
  readonly widgetAnimate = input(true);
  readonly widgetDuration = input(FLOW_TRAVEL_MS);
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly slots = inject(WidgetSlots);
  private readonly reservations = inject(PortalReservations);

  constructor() {
    const host: HTMLElement = this.host;
    let home: Comment | undefined;
    let current: HTMLElement | undefined;
    let animation: Animation | undefined;
    const stop = () => animation?.cancel();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', stop);
    window.addEventListener('resize', stop);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', stop);
      motion.removeEventListener('change', stop);
      stop();
      if (current && host.parentElement === current) host.remove();
      home?.remove();
    });
    effect(cleanup => cleanup(this.reservations.reserve({
      name: this.name(), element: host, placement: () => current ? 'docked' : 'inline',
    })));

    afterRenderEffect(() => {
      const name = this.widgetDestination();
      const target = this.slots.entries().find(slot => slot.name === name && slot.element.isConnected)?.element;
      const animate = this.widgetAnimate() && !motion.matches;
      const duration = this.widgetDuration();
      if (!animate) stop();
      if (target === current) return;
      if (!home) {
        home = host.ownerDocument.createComment('portalFlowWidget');
        host.before(home);
      }
      const parent = target ?? home.parentElement;
      if (!parent || host.contains(parent)) return;
      const previous = animate && current && target && host.isConnected ? host.getBoundingClientRect() : null;
      stop();
      moveWidget(host, parent, target ? null : home.nextSibling);
      current = target;
      if (!previous || !duration) return;
      const next = host.getBoundingClientRect();
      const x = previous.left - next.left;
      const y = previous.top - next.top;
      if (x || y) {
        animation = host.animate([{ translate: `${x}px ${y}px` }, { translate: '0px 0px' }],
          { duration, easing: 'cubic-bezier(.2,.85,.3,1)' });
      }
    });
  }
}
