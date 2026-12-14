import {
  afterRenderEffect, Directive, effect, ElementRef, inject, Injectable, input, signal,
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

    const sync = () => {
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
      const travel = animate && !motion.matches && previous && previous !== 'unavailable' &&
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

    motion.addEventListener('change', sync);
    cleanup(() => motion.removeEventListener('change', sync));
    const elements = candidates.map(slot => slot.element);
    if (!expanded) elements.push(...regions.map(region => region.element));
    cleanup(observePortalLayout(elements, sync));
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
