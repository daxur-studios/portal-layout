import {
  ChangeDetectionStrategy, Component, ElementRef, TemplateRef, effect, inject, input, model, viewChild,
} from '@angular/core';
import { PortalHandleComponent, PortalHandleContext, PortalHandleStyle, PortalPanelEdge } from './portal-handle.component';
import { PortalReservations } from './portal-reservations';

/** Fold an edge of the workspace without detaching its outlet or destroying projected controls. */
@Component({
  selector: '[portalPanel]',
  exportAs: 'portalPanel',
  imports: [PortalHandleComponent],
  templateUrl: './portal-panel.component.html',
  styleUrl: './portal-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-edge]': 'edge()',
    '[attr.data-expanded]': 'expanded()',
    '(keydown.escape)': 'onEscape($event)',
  },
})
export class PortalPanelComponent {
  /** Unique DOM id of the controlled content, also the default layout inspection name. */
  readonly panelId = input.required<string>({ alias: 'portalPanel' });
  readonly region = input<string>();
  readonly edge = input.required<PortalPanelEdge>();
  readonly handleLabel = input.required<string>();
  readonly handleStyle = input<PortalHandleStyle>('button');
  readonly handleTemplate = input<TemplateRef<PortalHandleContext>>();
  readonly compact = input(false);
  readonly expanded = model(true);

  private readonly handle = viewChild.required('handle', { read: ElementRef<HTMLButtonElement> });
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');

  constructor() {
    const registry = inject(PortalReservations);
    const element = inject(ElementRef<HTMLElement>).nativeElement;
    effect(cleanup => cleanup(registry.reserve({
      name: this.region() ?? this.panelId(), element,
      placement: () => this.expanded() ? 'expanded' : 'collapsed',
    })));
    effect(() => {
      if (!this.expanded() && this.body().nativeElement.contains(element.ownerDocument.activeElement)) {
        this.handle().nativeElement.focus();
      }
    });
  }

  /** Notify two-way bindings whichever control opens or closes the panel. */
  toggle(): void {
    this.expanded.update(open => !open);
  }

  /** Leave focus on the persistent button after closing from within the panel. */
  close(): void {
    if (!this.expanded()) return;
    this.handle().nativeElement.focus();
    this.expanded.set(false);
  }

  /** Give nested controls first refusal and close only the innermost expanded panel. */
  protected onEscape(event: Event): void {
    if (event.defaultPrevented || !this.expanded()) return;
    event.stopPropagation();
    this.close();
  }
}
