import { MediaMatcher } from '@angular/cdk/layout';
import { PortalHandleComponent, PortalHandleContext, PortalHandleStyle } from './portal-handle.component';
import {
  ChangeDetectionStrategy, Component, ElementRef, TemplateRef, computed, effect, inject,
  input, linkedSignal, viewChild,
} from '@angular/core';
import { PortalReservations } from './portal-reservations';

/** Use compact defaults on phones and small tablets unless the shell chooses another query. */
const DEFAULT_COMPACT_QUERY = '(max-width: 820px)';

/** Let a consumer draw the inside of the button without reimplementing keyboard interaction. */
export type PortalNavigationHandleContext = PortalHandleContext;

/** Keep links mounted in a responsive, in-flow header and report its footprint to layout tools. */
@Component({
  selector: '[portalNavigation]',
  exportAs: 'portalNavigation',
  imports: [PortalHandleComponent],
  templateUrl: './portal-navigation.component.html',
  styleUrl: './portal-navigation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-compact]': 'compact()',
    '[attr.data-expanded]': 'expanded()',
    '(keydown.escape)': 'close()',
  },
})
export class PortalNavigationComponent {
  /** Each menu needs a unique DOM id for the handle's aria-controls relationship. */
  readonly navigationId = input.required<string>({ alias: 'portalNavigation' });
  readonly region = input('navigation');
  readonly navigationLabel = input('Main Navigation');
  readonly section = input<string>();
  readonly compactQuery = input(DEFAULT_COMPACT_QUERY);
  readonly handleLabel = input('Menu');
  readonly handleStyle = input<PortalHandleStyle>('button');
  readonly handleTemplate = input<TemplateRef<PortalNavigationHandleContext>>();

  private readonly matcher = inject(MediaMatcher);
  private readonly media = computed(() => this.matcher.matchMedia(this.compactQuery()));
  private readonly isCompact = linkedSignal(() => this.media().matches);
  readonly compact = this.isCompact.asReadonly();
  private readonly open = linkedSignal(() => !this.compact());
  readonly expanded = this.open.asReadonly();
  private readonly button = viewChild.required('handle', { read: ElementRef<HTMLButtonElement> });
  private readonly links = viewChild.required<ElementRef<HTMLElement>>('links');

  constructor() {
    const registry = inject(PortalReservations);
    const element = inject(ElementRef<HTMLElement>).nativeElement;
    effect(cleanup => cleanup(registry.reserve({
      name: this.region(), element,
      placement: () => this.expanded() ? 'expanded' : 'collapsed',
    })));
    effect(cleanup => {
      const media = this.media();
      const resize = () => {
        if (media.matches && this.links().nativeElement.contains(element.ownerDocument.activeElement)) {
          this.button().nativeElement.focus();
        }
        this.isCompact.set(media.matches);
      };
      // CDK's server-side matcher only supplies an initial value and legacy listeners.
      media.addEventListener?.('change', resize);
      cleanup(() => media.removeEventListener?.('change', resize));
    });
  }

  /** Fold the links away and keep focus on a visible control. */
  close(): void {
    if (!this.expanded()) return;
    this.open.set(false);
    this.button().nativeElement.focus();
  }

  /** Preserve the user's choice until the screen crosses the breakpoint. */
  toggle(): void {
    this.open.update(open => !open);
  }

  /** Handle projected links, including clicks on their icons, without depending on a router. */
  protected onSelection(event: MouseEvent): void {
    if (!this.compact() || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    if (link && !link.hasAttribute('download') && (!link.getAttribute('target') || link.getAttribute('target') === '_self')) {
      this.close();
    }
  }
}
