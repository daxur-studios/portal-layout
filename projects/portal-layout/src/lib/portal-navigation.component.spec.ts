import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PortalNavigationComponent } from './portal-navigation.component';
import { PortalReservations } from './portal-reservations';

@Component({
  imports: [PortalNavigationComponent],
  template: `
    <ng-template #custom let-open="expanded" let-small="compact" let-title="label">
      <strong>{{ title }} {{ open ? '−' : '+' }} {{ small ? 'S' : 'L' }}</strong>
    </ng-template>
    <header portalNavigation="docs" region="docs.header" section="Help"
      [compactQuery]="query()" handleLabel="Pages" navigationLabel="Documentation"
      [handleStyle]="style()" [handleTemplate]="useCustom() ? custom : undefined"
      style="--portal-handle-radius: 17px; --portal-handle-active-color: rgb(1, 2, 3);
        --portal-nav-max-height: 123px">
      <span portalBrand>Docs</span>
      <a href="#help" (click)="$event.preventDefault()"><span>Help</span></a>
      <button type="button">Account</button>
    </header>
  `,
})
class DocumentationShell {
  readonly query = signal('all');
  readonly style = signal<'button' | 'icon' | 'pill'>('button');
  readonly useCustom = signal(false);
}

describe('Portal navigation', () => {
  function mount() {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(DocumentationShell);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const handle = root.querySelector('button')!;
    const nav = root.querySelector('nav')!;
    const link = nav.querySelector('a')!;
    return { fixture, app: fixture.componentInstance, handle, nav, link };
  }

  it('keeps the brand and links mounted and releases the measured header on destroy', () => {
    const { fixture, handle, nav, link } = mount();
    const registry = TestBed.inject(PortalReservations);
    const [header] = registry.entries();
    expect(header.name).toBe('docs.header');
    expect(header.placement?.()).toBe('collapsed');
    expect(nav.hidden).toBeTrue();
    expect(header.element.querySelector('[portalBrand]')!.closest('nav')).toBeNull();
    expect(handle.getAttribute('aria-controls')).toBe(nav.id);
    expect(nav.getAttribute('aria-label')).toBe('Documentation');
    handle.click();
    fixture.detectChanges();
    expect(header.placement?.()).toBe('expanded');
    expect(nav.hidden).toBeFalse();
    expect(nav.querySelector('a')).toBe(link);
    link.focus();
    link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(handle);
    fixture.destroy();
    expect(registry.entries()).toEqual([]);
  });

  it('only folds on ordinary link selection in compact mode', () => {
    const { fixture, app, handle, nav, link } = mount();
    handle.click();
    fixture.detectChanges();
    nav.querySelector('button')!.click();
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    fixture.detectChanges();
    expect(nav.hidden).toBeFalse();
    link.querySelector('span')!.click();
    fixture.detectChanges();
    expect(nav.hidden).toBeTrue();
    app.query.set('not all');
    fixture.detectChanges();
    link.click();
    fixture.detectChanges();
    expect(nav.hidden).toBeFalse();
  });

  it('themes the native button and allows an application-defined state-aware template', () => {
    const { fixture, app, handle, nav } = mount();
    expect(handle.textContent!.trim()).toBe('Pages');
    app.style.set('icon');
    fixture.detectChanges();
    expect(handle.textContent!.trim()).toBe('');
    expect(handle.getAttribute('aria-label')).toBe('Pages');
    app.style.set('pill');
    app.useCustom.set(true);
    fixture.detectChanges();
    expect(handle.dataset['style']).toBe('pill');
    expect(handle.querySelector('strong')!.textContent).toBe('Pages + S');
    handle.click();
    fixture.detectChanges();
    expect(handle.querySelector('strong')!.textContent).toBe('Pages − S');
    expect(getComputedStyle(handle).borderRadius).toBe('17px');
    expect(getComputedStyle(handle).color).toBe('rgb(1, 2, 3)');
    expect(getComputedStyle(nav).maxHeight).toBe('123px');
  });
});
