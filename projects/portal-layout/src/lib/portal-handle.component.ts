import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, input } from '@angular/core';

/** Presets share the same theme tokens and native disclosure behaviour. */
export type PortalHandleStyle = 'button' | 'pill' | 'icon';

/** The physical edge determines the direction of the collapse arrow. */
export type PortalPanelEdge = 'top' | 'right' | 'bottom' | 'left';

/** Data available to a non-interactive template inside the native toggle button. */
export interface PortalHandleContext {
  expanded: boolean;
  compact: boolean;
  label: string;
  edge?: PortalPanelEdge;
}

/** Share one accessible control and theme across navigation, toolbars and sidebars. */
@Component({
  selector: 'button[portalHandle]',
  imports: [NgTemplateOutlet],
  templateUrl: './portal-handle.component.html',
  styleUrl: './portal-handle.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    type: 'button',
    '[attr.data-style]': 'handleStyle()',
    '[attr.aria-controls]': 'controls()',
    '[attr.aria-expanded]': 'expanded()',
    '[attr.aria-label]': 'handleLabel()',
    '[attr.title]': 'handleStyle() === "icon" ? handleLabel() : null',
  },
})
export class PortalHandleComponent {
  readonly controls = input.required<string>();
  readonly expanded = input.required<boolean>();
  readonly handleLabel = input.required<string>();
  readonly handleStyle = input<PortalHandleStyle>('button');
  readonly handleTemplate = input<TemplateRef<PortalHandleContext>>();
  readonly compact = input(false);
  readonly edge = input<PortalPanelEdge>();
}
