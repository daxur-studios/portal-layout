import { computed, DestroyRef, signal } from '@angular/core';

interface PlacementRequest<Id, Placement> {
  readonly id: Id;
  readonly placement: Placement;
}

/**
 * Keep placement ownership independent of widget lifetime. The newest available
 * request wins per widget. Reading signals in available() makes closed panels
 * yield to earlier requests and restores them automatically on reopen.
 */
export class PortalWidgetPlacements<Id extends string, Placement> {
  private readonly requests = signal<readonly PlacementRequest<Id, Placement>[]>([]);

  constructor(
    private readonly defaults: Readonly<Record<Id, Placement>>,
    private readonly available: (placement: Placement) => boolean = () => true,
  ) {}

  readonly placements = computed<Readonly<Record<Id, Placement>>>(() => {
    const current: Record<Id, Placement> = { ...this.defaults };
    for (const { id, placement } of this.requests()) {
      if (this.available(placement)) current[id] = placement;
    }
    return current;
  });

  /** Release on owner destruction, or earlier if its temporary placement is no longer needed. */
  requestPlacement(id: Id, placement: Placement, owner: DestroyRef): { release(): void } {
    const entry = { id, placement };
    this.requests.update(items => [...items, entry]);
    const remove = () => this.requests.update(items => items.filter(item => item !== entry));
    const unsubscribe = owner.onDestroy(remove);
    return {
      release: () => {
        if (!this.requests().includes(entry)) return;
        unsubscribe();
        remove();
      },
    };
  }
}
