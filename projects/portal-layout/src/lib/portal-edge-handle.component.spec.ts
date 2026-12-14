import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PortalEdgeHandleComponent } from './portal-edge-handle.component';
import { PortalPanelEdge } from './portal-handle.component';
import { observePortalLayout, PortalReservations } from './portal-reservations';

@Component({
  imports: [PortalEdgeHandleComponent],
  template: `
    <div style="position:relative; width:400px; height:200px; margin:30px">
      <ng-template #arrow let-side="edge" let-open="expanded">{{ side }} {{ open ? '−' : '+' }}</ng-template>
      <portal-edge-handle controls="tools" region="tools.tab" handleLabel="Tools"
        [edge]="edge()" [expanded]="open()" (toggled)="open.set(!open())"
        [offset]="offset()" (offsetChange)="save($event)" [handleStyle]="style()"
        [handleTemplate]="custom() ? arrow : undefined"
        style="--portal-handle-icon-size:20px; --portal-handle-zoom:1">
        <i portalGrip>grip</i>
      </portal-edge-handle>
      <div id="tools" [hidden]="!open()"></div>
    </div>
  `,
})
class Workspace {
  readonly edge = signal<PortalPanelEdge>('top');
  readonly style = signal<'notch' | 'pill'>('notch');
  readonly custom = signal(false);
  readonly open = signal(true);
  readonly offset = signal(50);
  readonly saved: number[] = [];
  save(value: number) {
    this.offset.set(value);
    this.saved.push(value);
  }
}

describe('Portal edge handle', () => {
  function mount() {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(Workspace);
    fixture.detectChanges();
    const tab = fixture.nativeElement.querySelector('portal-edge-handle') as HTMLElement;
    const grip = tab.querySelector<HTMLElement>('[role=slider]')!;
    const button = tab.querySelector('button')!;
    return { fixture, app: fixture.componentInstance, tab, grip, button };
  }

  it('shares templates, focusable controls and registration across shapes and edges', () => {
    const { fixture, app, tab, grip, button } = mount();
    const registry = TestBed.inject(PortalReservations);
    expect(registry.entries().map(r => r.name)).toEqual(['tools.tab']);
    expect(tab.querySelectorAll('.curve').length).toBe(2);
    expect(grip.textContent!.trim()).toBe('grip');
    expect(button.querySelector('svg')!.getBoundingClientRect().width).toBe(20);
    expect(button.getAttribute('aria-controls')).toBe('tools');
    app.custom.set(true);
    app.style.set('pill');
    app.edge.set('right');
    fixture.detectChanges();
    expect(tab.querySelector('.curve')).toBeNull();
    expect(grip.getAttribute('aria-orientation')).toBe('vertical');
    expect(button.textContent!.trim()).toBe('right −');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.textContent!.trim()).toBe('right +');
    expect(registry.entries()[0].placement?.()).toBe('collapsed');
    fixture.destroy();
    expect(registry.entries()).toEqual([]);
  });

  it('tracks only the captured pointer and saves one clamped position per gesture', () => {
    const { fixture, app, tab, grip } = mount();
    const capture = spyOn(grip, 'setPointerCapture');
    const rect = tab.parentElement!.getBoundingClientRect();
    const pointer = (type: string, id: number, x: number, y: number) => {
      grip.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: rect.left + x, clientY: rect.top + y }));
      fixture.detectChanges();
    };
    pointer('pointerdown', 3, 200, 0);
    expect(capture).toHaveBeenCalledWith(3);
    pointer('pointermove', 4, 60, 0);
    expect(tab.style.left).toBe('50%');
    pointer('pointermove', 3, 300, 0);
    expect(tab.style.left).toBe('75%');
    expect(app.saved).toEqual([]);
    pointer('pointermove', 3, 440, 0);
    pointer('pointerup', 3, 440, 0);
    pointer('lostpointercapture', 3, 440, 0);
    expect(app.saved).toEqual([90]);
    app.edge.set('left');
    fixture.detectChanges();
    pointer('pointerdown', 1, 400, 180);
    pointer('pointermove', 1, 400, 50);
    expect(tab.style.top).toBe('25%');
    pointer('pointermove', 1, 400, -70);
    pointer('pointercancel', 1, 400, -70);
    expect(app.saved).toEqual([90, 10]);
    expect(app.open()).toBeTrue();
    expect(tab.classList.contains('is-dragging')).toBeFalse();
  });

  it('moves with the keyboard and remeasures even when only the offset changes', async () => {
    const { fixture, app, tab, grip } = mount();
    const key = (key: string) => grip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    const sync = jasmine.createSpy('sync');
    const release = observePortalLayout([tab], sync);
    try {
      sync.calls.reset();
      key('ArrowUp');
      key('ArrowLeft');
      fixture.detectChanges();
      await Promise.resolve();
      expect(sync).toHaveBeenCalled();
      expect(app.saved).toEqual([45]);
      app.edge.set('bottom');
      fixture.detectChanges();
      key('End');
      key('Home');
      expect(app.saved).toEqual([45, 90, 10]);
      app.offset.set(68);
      fixture.detectChanges();
      expect(grip.getAttribute('aria-valuenow')).toBe('68');
      expect(tab.style.left).toBe('68%');
    } finally {
      release();
    }
  });
});
