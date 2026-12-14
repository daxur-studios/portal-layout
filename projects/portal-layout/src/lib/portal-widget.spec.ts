import { Component, DestroyRef, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { inspectPortalLayout, PortalReservationDirective, PortalReservations } from './portal-reservations';
import { PortalFlowWidgetDirective, PortalWidgetDirective, PortalWidgetSlotDirective } from './portal-widget';
import { PortalWidgetPlacements } from './portal-widget-placements';

@Component({
  imports: [PortalWidgetDirective, PortalWidgetSlotDirective, PortalReservationDirective],
  template: `
    <div portalReserve="bar">
      @if (bar()) {
        <div portalWidgetSlot="player" style="width: 40px; height: 40px"></div>
      }
    </div>
    @if (panel()) {
      <div portalWidgetSlot="player" [widgetPriority]="10"
        style="position: fixed; top: 80px; left: 50px; width: 129px; height: 60px"></div>
    }
    @if (block()) {
      <div portalReserve="map" style="position: fixed; inset: 0"></div>
    }
    <section portalWidget="player" [widgetAnimate]="animate()" [widgetExpanded]="expanded()"
      [widgetFloatingSize]="{width: 56, height: 32}" style="--portal-widget-duration: 10s">
      <input />
    </section>
  `,
})
class PlayerShell {
  readonly bar = signal(true);
  readonly panel = signal(false);
  readonly block = signal(false);
  readonly expanded = signal(false);
  readonly animate = signal(false);
}

@Component({
  imports: [PortalWidgetSlotDirective, PortalFlowWidgetDirective],
  template: `
    <header portalWidgetSlot="top" style="width:180px"></header>
    <div style="height:100px"></div>
    <footer portalWidgetSlot="bottom" style="width:320px"></footer>
    @if (show()) {
      <section portalFlowWidget="player" [widgetDestination]="target()" [widgetAnimate]="animate()">
        <input style="width:100%; box-sizing:border-box">
      </section>
    }
  `,
})
class FlowShell {
  readonly target = signal('bottom');
  readonly animate = signal(true);
  readonly show = signal(true);
}

describe('Persistent portal widgets', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  it('sizes a row in flow, keeps focus across moves and leaves no orphan after teardown', async () => {
    const fixture = TestBed.createComponent(FlowShell);
    const page = fixture.componentInstance;
    const registry = TestBed.inject(PortalReservations);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const footer = root.querySelector('footer')!;
    const row = root.querySelector('section')!;
    const input = row.querySelector('input')!;
    expect(footer.firstElementChild).toBe(row);
    expect(footer.offsetHeight).toBe(input.offsetHeight);
    expect(row.getAnimations().length).toBe(0);
    input.focus();
    page.target.set('top');
    await fixture.whenStable();
    expect(root.querySelector('header')!.firstElementChild).toBe(row);
    expect(document.activeElement).toBe(input);
    expect(footer.offsetHeight).toBe(0);
    expect(row.offsetWidth).toBe(180);
    expect(row.getAnimations().length).toBe(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1);
    window.dispatchEvent(new Event('resize'));
    expect(row.getAnimations().length).toBe(0);
    page.target.set('missing');
    await fixture.whenStable();
    expect(row.parentElement).toBe(root);
    page.animate.set(false);
    page.target.set('bottom');
    await fixture.whenStable();
    expect(footer.firstElementChild).toBe(row);
    expect(row.getAnimations().length).toBe(0);
    page.show.set(false);
    await fixture.whenStable();
    expect(footer.children.length).toBe(0);
    expect(registry.entries().length).toBe(0);
    fixture.destroy();
  });

  it('restores the last available request and releases only its owner on teardown', () => {
    const open = signal(true);
    const placements = new PortalWidgetPlacements({ player: 'bar', search: 'header' },
      area => area !== 'panel' || open());
    const owner = TestBed.createComponent(PlayerShell);
    const ref = owner.componentRef.injector.get(DestroyRef);
    const temporary = placements.requestPlacement('player', 'overlay', ref);
    placements.requestPlacement('player', 'panel', ref);
    expect(placements.placements()).toEqual({ player: 'panel', search: 'header' });
    open.set(false);
    expect(placements.placements().player).toBe('overlay');
    temporary.release();
    temporary.release();
    expect(placements.placements().player).toBe('bar');
    open.set(true);
    expect(placements.placements().player).toBe('panel');
    owner.destroy();
    expect(placements.placements().player).toBe('bar');
  });

  it('follows the highest priority slot, retains state, hides when blocked and unregisters', async () => {
    const fixture = TestBed.createComponent(PlayerShell);
    const page = fixture.componentInstance;
    const registry = TestBed.inject(PortalReservations);
    await fixture.whenStable();
    const widget: HTMLElement = fixture.nativeElement.querySelector('section');
    const input = widget.querySelector('input')!;
    input.value = 'in progress';
    expect(widget.offsetWidth).toBe(40);
    expect(inspectPortalLayout(registry.entries()).overlaps).toEqual([]);
    page.panel.set(true);
    await fixture.whenStable();
    expect(widget.offsetWidth).toBe(129);
    page.bar.set(false);
    await fixture.whenStable();
    page.bar.set(true);
    await fixture.whenStable();
    expect(widget.offsetWidth).toBe(129);
    page.expanded.set(true);
    await fixture.whenStable();
    expect(widget.dataset['placement']).toBe('expanded');
    expect(widget.offsetWidth).toBe(window.innerWidth);
    page.expanded.set(false);
    page.panel.set(false);
    await fixture.whenStable();
    expect(widget.offsetWidth).toBe(40);
    page.bar.set(false);
    page.block.set(true);
    await fixture.whenStable();
    expect(widget.dataset['placement']).toBe('unavailable');
    expect(getComputedStyle(widget).visibility).toBe('hidden');
    page.block.set(false);
    await fixture.whenStable();
    expect(widget.dataset['placement']).toBe('floating');
    expect(getComputedStyle(widget).visibility).toBe('visible');
    expect([widget.offsetWidth, widget.offsetHeight]).toEqual([56, 32]);
    expect(widget.querySelector('input')).toBe(input);
    expect(input.value).toBe('in progress');
    fixture.destroy();
    expect(registry.entries()).toEqual([]);
  });

  it('starts real CSS transitions, retargets, and cancels travel for reduced or instant motion', async () => {
    const motion = Object.assign(new EventTarget(), { matches: false });
    spyOn(window, 'matchMedia').and.returnValue(motion as unknown as MediaQueryList);
    const fixture = TestBed.createComponent(PlayerShell);
    const page = fixture.componentInstance;
    page.animate.set(true);
    await fixture.whenStable();
    const widget: HTMLElement = fixture.nativeElement.querySelector('section');
    expect(widget.offsetWidth).toBe(40);
    page.panel.set(true);
    await fixture.whenStable();
    expect(widget.getAnimations().some(a => a instanceof CSSTransition && a.transitionProperty === 'width')).toBeTrue();
    page.expanded.set(true);
    await fixture.whenStable();
    expect(widget.style.getPropertyValue('--portal-widget-width')).toBe(window.innerWidth + 'px');
    motion.matches = true;
    motion.dispatchEvent(new Event('change'));
    expect(widget.getAnimations().length).toBe(0);
    expect(widget.offsetWidth).toBe(window.innerWidth);
    motion.matches = false;
    motion.dispatchEvent(new Event('change'));
    page.animate.set(false);
    page.expanded.set(false);
    await fixture.whenStable();
    expect(widget.offsetWidth).toBe(129);
    expect(widget.getAnimations().length).toBe(0);
  });

  it('snaps a dock to its resized position and still animates a later panel change', async () => {
    const motion = Object.assign(new EventTarget(), { matches: false });
    spyOn(window, 'matchMedia').and.returnValue(motion as unknown as MediaQueryList);
    const fixture = TestBed.createComponent(PlayerShell);
    fixture.componentInstance.animate.set(true);
    await fixture.whenStable();
    const widget: HTMLElement = fixture.nativeElement.querySelector('section');
    const slot: HTMLElement = fixture.nativeElement.querySelector('[portalWidgetSlot]');
    slot.style.cssText = 'position:fixed;right:0;top:0;width:40px;height:40px';
    window.dispatchEvent(new Event('resize'));
    expect(widget.getBoundingClientRect().right).toBe(slot.getBoundingClientRect().right);
    slot.style.right = '50%';
    window.dispatchEvent(new Event('resize'));
    expect(widget.getBoundingClientRect().left).toBe(slot.getBoundingClientRect().left);
    expect(widget.getAnimations().length).toBe(0);
    fixture.componentInstance.panel.set(true);
    await fixture.whenStable();
    expect(widget.getAnimations().length).toBeGreaterThan(0);
    fixture.destroy();
  });

  it('tracks size changes, scrolling outside the viewport, and an offscreen slot returning', async () => {
    const fixture = TestBed.createComponent(PlayerShell);
    await fixture.whenStable();
    const widget: HTMLElement = fixture.nativeElement.querySelector('section');
    const slot: HTMLElement = fixture.nativeElement.querySelector('[portalWidgetSlot]');
    slot.style.width = '71px';
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(widget.offsetWidth).toBe(71);
    slot.style.transform = 'translateY(-100vh)';
    slot.dispatchEvent(new Event('scroll'));
    expect(widget.dataset['placement']).toBe('floating');
    slot.style.removeProperty('transform');
    window.dispatchEvent(new Event('resize'));
    expect(widget.dataset['placement']).toBe('docked');
    expect(widget.offsetWidth).toBe(71);
  });
});
