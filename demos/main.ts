import { Component, DestroyRef, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  PortalNavigationComponent, PortalPanelComponent, PortalOutletComponent, PortalTargetDirective,
  PortalWidgetDirective, PortalWidgetSlotDirective, PortalFlowWidgetDirective,
} from 'portal-layout';

/** The notes page owns the action, even though it appears in the app header. */
@Component({
  selector: 'drift-notes',
  imports: [PortalTargetDirective],
  templateUrl: './notes.html',
})
class Notes {
  readonly saved = signal(false);
}

/** A silent player model so the demo can be recorded without media files or a backend. */
@Component({
  selector: 'drift-player',
  imports: [PortalNavigationComponent, PortalPanelComponent, PortalOutletComponent, Notes,
    PortalWidgetDirective, PortalWidgetSlotDirective, PortalFlowWidgetDirective],
  templateUrl: './player.html',
})
class Player {
  readonly notes = signal(false);
  readonly queue = signal(true);
  readonly compact = signal(false);
  readonly playing = signal(true);
  readonly tracks = ['Sunwash', 'Blue hour', 'Lagoon', 'Sundial'];
  readonly artists = ['Alba North', 'June & Sol', 'Low Isles', 'Sora Vale'];
  readonly track = signal(0);
  readonly seconds = signal(42);
  readonly duration = 210;
  readonly wave = Array.from({ length: 96 }, (_, i) =>
    Math.round(12 + 78 * Math.abs(Math.sin(i * .23) * Math.cos(i * .054) * Math.sin(i * 4.32))));

  constructor() {
    const timer = setInterval(() => {
      if (this.playing()) this.seconds.update(value => (value + 1) % this.duration);
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  time(value: number): string {
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }

  select(index: number) {
    this.track.set(index);
    this.seconds.set(0);
    this.playing.set(true);
  }
}

bootstrapApplication(Player, { providers: [provideZonelessChangeDetection()] }).catch(console.error);
