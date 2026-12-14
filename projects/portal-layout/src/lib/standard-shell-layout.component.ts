import { Component, ChangeDetectionStrategy, TemplateRef, computed, inject, input } from '@angular/core';
import { PortalPanelComponent } from './portal-panel.component';
import { PortalHandleContext, PortalHandleStyle } from './portal-handle.component';
import { PortalRegistryService } from './portal-registry.service';
import { CommonModule } from '@angular/common';
import { PortalOutletComponent } from './portal-outlet.component';

/** Opt individual areas into disclosure handles while leaving all other outlets untouched. */
export interface ShellPanelOptions {
  handleLabel: string;
  handleStyle?: PortalHandleStyle;
  handleTemplate?: TemplateRef<PortalHandleContext>;
}

/** Stable area names from the standard shell. */
export type ShellArea = 'topToolbar' | 'bottomToolbar' | 'leftSidebar' | 'rightSidebar';

/**
 * Standard pre-made layout shell.
 * Provides default slots for `topToolbar`, `leftSidebar`, `rightSidebar`, `bottomToolbar`, and maps them to flex layout areas.
 */
@Component({
  selector: 'standardShellLayout',
  standalone: true,
  imports: [CommonModule, PortalOutletComponent, PortalPanelComponent],
  templateUrl: './standard-shell-layout.component.html',
  styleUrl: './standard-shell-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardShellLayoutComponent {
  readonly panels = input<Partial<Record<ShellArea, ShellPanelOptions>>>({});
  private readonly registry = inject(PortalRegistryService);
  protected readonly occupied = computed(() => new Set(this.registry.entries().map(entry => entry.area)));

  protected panelOptions(area: ShellArea): ShellPanelOptions | undefined {
    return this.panels()[area];
  }

  readonly hasTopToolbar = true;
  readonly hasBottomToolbar = true;
  readonly hasLeftSidebar = true;
  readonly hasRightSidebar = true;
}
