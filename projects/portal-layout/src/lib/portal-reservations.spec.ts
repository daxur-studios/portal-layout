import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { findFloatingSlot, inspectPortalLayout, PortalLayoutDebugWindow, PortalReservations } from './portal-reservations';

describe('Portal reservations', () => {
  const view: PortalLayoutDebugWindow = window;
  const boxes: HTMLElement[] = [];

  function box(parent: HTMLElement = document.body) {
    const element = document.createElement('div');
    element.style.cssText = 'position:fixed;top:10px;left:10px;width:20px;height:20px';
    element.textContent = 'private page content';
    parent.append(element);
    boxes.push(element);
    return element;
  }

  afterEach(() => boxes.splice(0).forEach(element => element.remove()));

  it('measures independent siblings, skips hidden boxes and recognises a detached dock', () => {
    const toolbar = box();
    const dock = box(toolbar);
    const hidden = box();
    hidden.style.visibility = 'hidden';
    const entries = [
      { name: 'toolbar', element: toolbar }, { name: 'hidden', element: hidden },
      { name: 'face', element: box(), dock: () => dock }, { name: 'tools', element: box() },
    ];
    const snapshot = inspectPortalLayout(entries);
    expect(snapshot.overlaps).toEqual([['toolbar', 'tools'], ['face', 'tools']]);
    expect(snapshot.regions.length).toBe(3);
    expect(JSON.stringify(snapshot)).not.toContain('private page content');
  });

  it('releases just the departing owner and removes the dev hook at app teardown', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const registry = TestBed.inject(PortalReservations);
    const release = registry.reserve({ name: 'tools', element: box() });
    registry.reserve({ name: 'tools', element: box() });
    expect(view.inspectShellLayout!().overlaps).toEqual([['tools', 'tools#2']]);
    release();
    expect(view.inspectShellLayout!().regions.length).toBe(1);
    TestBed.resetTestingModule();
    expect(view.inspectShellLayout).toBeUndefined();
  });

  it('offers the first free rectangular slot or explicitly yields when blocked', () => {
    const minimap = new DOMRectReadOnly(150, 130, 150, 70);
    const slot = findFloatingSlot(300, 200, { width: 100, height: 40 }, [minimap]);
    expect([slot?.x, slot?.y]).toEqual([184, 82]);
    expect(findFloatingSlot(300, 200, 48, [new DOMRectReadOnly(0, 0, 300, 200)])).toBeNull();
  });
});
