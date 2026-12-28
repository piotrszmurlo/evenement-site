import { findHouse } from '../../lib/estate/houses';
import { initEstateStage } from './stage';

const LIVING_ROOM_ID = '0.4';

export function initHouseWalk(signal: AbortSignal) {
  const walk = document.querySelector<HTMLElement>('[data-house-walk]');
  if (!walk) return;

  initEstateStage(walk, signal, {
    initial: { house: findHouse(walk.dataset.houseWalk!), view: 'ground', roomId: LIVING_ROOM_ID },
    keepsFloorPlan: true,
    onHouse: ({ unitNumber }) =>
      document.querySelector<HTMLAnchorElement>(`[data-house-link="${unitNumber}"]`)?.click(),
  });
}
