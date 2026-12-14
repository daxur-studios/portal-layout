import {
  ChangeDetectionStrategy, Component, ElementRef, NgZone, TemplateRef, computed, effect, inject,
  input, linkedSignal, output, signal,
} from '@angular/core';
import { PortalHandleComponent, PortalHandleContext, PortalPanelEdge } from './portal-handle.component';
import { PortalReservations } from './portal-reservations';

/** Leave room for corners and adjacent controls at both ends of an edge. */
const MIN_OFFSET = 10;
const MAX_OFFSET = 90;
const CENTER_OFFSET = 50;
const KEYBOARD_STEP = 5;
const PERCENT = 100;
/** Enlarge the handle before the pointer arrives without intercepting adjacent clicks. */
const PROXIMITY_PX = 72;

function clampOffset(value: number): number {
  return Number.isFinite(value) ? Math.min(MAX_OFFSET, Math.max(MIN_OFFSET, value)) : CENTER_OFFSET;
}

/** A draggable disclosure tab for a positioned panel edge. The host app owns visibility and storage. */
@Component({
  selector: 'portal-edge-handle',
  imports: [PortalHandleComponent],
  templateUrl: './portal-edge-handle.component.html',
  styleUrl: './portal-edge-handle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-edge]': 'edge()',
    '[attr.data-handle]': 'handleStyle()',
    '[attr.data-expanded]': 'expanded()',
    '[class.is-dragging]': 'dragging()',
    '[class.is-near-handle]': 'nearby()',
    '[style.left.%]': 'horizontal() ? position() : null',
    '[style.top.%]': 'horizontal() ? null : position()',
    '(window:blur)': 'resetPointer()',
  },
})
export class PortalEdgeHandleComponent {
  readonly edge = input.required<PortalPanelEdge>();
  readonly controls = input.required<string>();
  readonly region = input.required<string>();
  readonly expanded = input.required<boolean>();
  readonly toggled = output<void>();
  readonly handleLabel = input.required<string>();
  readonly handleTemplate = input<TemplateRef<PortalHandleContext>>();
  readonly handleStyle = input<'notch' | 'pill'>('notch');
  readonly gripLabel = input('Move handle');
  readonly proximity = input(PROXIMITY_PX);
  readonly offset = input(CENTER_OFFSET);
  /** Emit once per finished gesture so apps can persist the result without writing on each move. */
  readonly offsetChange = output<number>();

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement;
  private pointer: number | null = null;
  protected readonly min = MIN_OFFSET;
  protected readonly max = MAX_OFFSET;
  protected readonly horizontal = computed(() => this.edge() === 'top' || this.edge() === 'bottom');
  protected readonly position = linkedSignal(() => clampOffset(this.offset()));
  protected readonly dragging = signal(false);
  protected readonly nearby = signal(false);

  constructor() {
    const registry = inject(PortalReservations);
    const zone = inject(NgZone);
    // Only invalidate the view when the pointer crosses the proximity boundary.
    effect(cleanup => {
      const view = this.host.ownerDocument.defaultView;
      const radius = this.proximity();
      if (!view || radius <= 0) {
        this.nearby.set(false);
        return;
      }
      const onMove = (event: PointerEvent) => this.checkProximity(event, radius);
      zone.runOutsideAngular(() => view.addEventListener('pointermove', onMove, { passive: true }));
      cleanup(() => view.removeEventListener('pointermove', onMove));
    });
    effect(cleanup => cleanup(registry.reserve({
      name: this.region(), element: this.host,
      placement: () => this.expanded() ? 'expanded' : 'collapsed',
    })));
  }

  private checkProximity(event: PointerEvent, radius: number): void {
    if (event.pointerType === 'touch') {
      this.nearby.set(false);
      return;
    }
    const box = this.host.getBoundingClientRect();
    this.nearby.set(event.clientX >= box.left - radius && event.clientX <= box.right + radius &&
      event.clientY >= box.top - radius && event.clientY <= box.bottom + radius);
  }

  protected start(event: PointerEvent): void {
    if (event.button !== 0 || this.pointer !== null) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pointer = event.pointerId;
    this.dragging.set(true);
  }

  protected move(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    const parent = this.host.offsetParent;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const size = this.horizontal() ? parent.clientWidth : parent.clientHeight;
    if (!size) return;
    const distance = this.horizontal()
      ? event.clientX - rect.left - parent.clientLeft + parent.scrollLeft
      : event.clientY - rect.top - parent.clientTop + parent.scrollTop;
    this.position.set(clampOffset(distance / size * PERCENT));
  }

  protected finish(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.resetPointer();
    // Browsers release capture on pointerup and pointercancel. Lost capture also ends a drag.
  }

  protected resetPointer(): void {
    this.nearby.set(false);
    if (this.pointer === null) return;
    this.pointer = null;
    this.dragging.set(false);
    this.offsetChange.emit(this.position());
  }

  protected onKey(event: KeyboardEvent): void {
    if (this.dragging()) return;
    const horizontal = this.horizontal();
    let next: number;
    switch (event.key) {
      case 'Home': next = MIN_OFFSET; break;
      case 'End': next = MAX_OFFSET; break;
      case horizontal ? 'ArrowLeft' : 'ArrowUp': next = this.position() - KEYBOARD_STEP; break;
      case horizontal ? 'ArrowRight' : 'ArrowDown': next = this.position() + KEYBOARD_STEP; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.position.set(clampOffset(next));
    this.offsetChange.emit(this.position());
  }
}
