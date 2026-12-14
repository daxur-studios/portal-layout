import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PortalPanelComponent } from './portal-panel.component';
import { PortalReservations, measureReservations } from './portal-reservations';
import { PortalTargetDirective } from './portal-target.directive';
import { StandardShellLayoutComponent } from './standard-shell-layout.component';

@Component({
  imports: [PortalPanelComponent],
  template: `
    <ng-template #custom let-open="expanded" let-side="edge" let-title="label">
      <strong>{{ title }} {{ side }} {{ open ? '−' : '+' }}</strong>
    </ng-template>
    <aside portalPanel="files" region="editor.files" handleLabel="Files" edge="left"
      handleStyle="pill" [handleTemplate]="custom" [(expanded)]="open"
      style="--portal-handle-radius: 18px; --portal-panel-width: 250px">
      <section portalPanel="actions" edge="top" handleLabel="Actions" handleStyle="icon">
        <input />
      </section>
    </aside>
  `,
})
class Editor {
  readonly open = signal(true);
}

@Component({
  imports: [StandardShellLayoutComponent, PortalTargetDirective],
  template: `
    <standardShellLayout [panels]="{
      rightSidebar: { handleLabel: 'Inspector', handleStyle: 'icon' },
      bottomToolbar: { handleLabel: 'Output' }, topToolbar: { handleLabel: 'Unused' }
    }">
      <ng-template portalTarget="leftSidebar"><span>Always visible</span></ng-template>
      @if (active()) {
        <ng-template portalTarget="rightSidebar"><input /></ng-template>
        <ng-template portalTarget="bottomToolbar"><output>Done</output></ng-template>
      }
    </standardShellLayout>
  `,
})
class Shell {
  readonly active = signal(true);
}

describe('Portal panels', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('shares a themed button and keeps nested controls alive through collapse and external reopen', () => {
    const fixture = TestBed.createComponent(Editor);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const registry = TestBed.inject(PortalReservations);
    const input = root.querySelector('input')!;
    const handle = root.querySelector('button')!;
    input.value = 'draft';
    expect(handle.getAttribute('aria-controls')).toBe('files');
    expect(handle.textContent!.trim()).toBe('Files left −');
    expect(getComputedStyle(handle).borderRadius).toBe('18px');
    expect(root.querySelector('aside')!.offsetWidth).toBe(250);
    handle.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBeFalse();
    expect(handle.textContent!.trim()).toBe('Files left +');
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#files')!.getClientRects().length).toBe(0);
    const visible = measureReservations(registry.entries());
    expect(visible.map(entry => entry.name)).toEqual(['editor.files']);
    expect(visible[0].placement).toBe('collapsed');
    expect(visible[0].rect.width).toBeLessThan(250);
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    expect(root.querySelector('input')).toBe(input);
    expect(input.value).toBe('draft');
    fixture.destroy();
    expect(registry.entries()).toEqual([]);
  });

  it('returns focus and folds one level at a time on Escape', () => {
    const fixture = TestBed.createComponent(Editor);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input')!;
    const inner = root.querySelector('section button')!;
    const escape = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    input.focus();
    input.dispatchEvent(escape());
    fixture.detectChanges();
    expect(document.activeElement).toBe(inner);
    expect(inner.getAttribute('aria-expanded')).toBe('false');
    expect(inner.getAttribute('aria-label')).toBe('Actions');
    expect(fixture.componentInstance.open()).toBeTrue();
    inner.dispatchEvent(escape());
    fixture.detectChanges();
    expect(document.activeElement).toBe(root.querySelector('button'));
    expect(fixture.componentInstance.open()).toBeFalse();
  });

  it('only offers handles for populated, opted-in shell areas and releases collapsed outlets', async () => {
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('button').length).toBe(2);
    expect(root.querySelector('.shell-sidebar--left span')!.textContent).toBe('Always visible');
    const button = root.querySelector<HTMLButtonElement>('.shell-sidebar--right button')!;
    const input = root.querySelector('input')!;
    expect(button.dataset['style']).toBe('icon');
    button.click();
    fixture.detectChanges();
    expect(input.getClientRects().length).toBe(0);
    button.click();
    fixture.detectChanges();
    expect(root.querySelector('input')).toBe(input);
    expect(input.offsetWidth).toBeGreaterThan(0);
    root.querySelector('footer button')!.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(root.querySelector('output')!.getClientRects().length).toBe(0);
    fixture.componentInstance.active.set(false);
    await fixture.whenStable();
    expect(root.querySelector('button')).toBeNull();
    expect(TestBed.inject(PortalReservations).entries().map(r => r.name)).toEqual(['leftSidebar.default']);
  });
});
