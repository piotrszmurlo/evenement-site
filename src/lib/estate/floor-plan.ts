import plans from '../../data/estate-floor-plans.json';
import type { Floor, House } from './houses';

export interface Room {
  id: string;
  name: string;
  areaM2: number;
  outline: string;
  labelX: number;
  labelY: number;
}

export const FLOOR_LABELS: Record<Floor, string> = { ground: 'Parter', upper: 'Piętro' };

const PLAN_HEIGHT = 1131;
const MARGIN = { side: 14, top: 46, bottom: 45 };
const GARAGE_ID = '0.5';
const SMALL_ROOMS = new Set(['0.1', '0.2', '0.3', '1.1']);

export function roomsOf(house: House, floor: Floor): Room[] {
  return plans[house.kind][floor].rooms;
}

export function garageAreaM2(house: House): number {
  return roomsOf(house, 'ground').find(({ id }) => id === GARAGE_ID)!.areaM2;
}

export function formatRoomArea(areaM2: number, fractionDigits = 2): string {
  const area = areaM2.toLocaleString('pl-PL', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${area} m²`;
}

/** The lines are mirrored for mirrored houses; the labels are placed separately so the text stays readable. */
export function floorPlanSvg(house: House, floor: Floor): string {
  const { width, [floor]: plan } = plans[house.kind];
  const mirror = house.mirrored ? `transform="translate(${width} 0) scale(-1 1)"` : '';
  const viewBox = [
    -MARGIN.side,
    -MARGIN.top,
    width + 2 * MARGIN.side,
    PLAN_HEIGHT + MARGIN.top + MARGIN.bottom,
  ].join(' ');

  const rooms = plan.rooms.map(
    ({ id, name, areaM2, outline }) =>
      `<path class="plan-room" data-room="${id}" role="button" tabindex="0" aria-label="${name}, ${formatRoomArea(areaM2, 1)}" aria-pressed="false" d="${outline}"/>`,
  );
  const labels = plan.rooms.map(({ id, name, areaM2, labelX, labelY }) => {
    const size = SMALL_ROOMS.has(id) ? 20 : 26;
    const x = house.mirrored ? width - labelX : labelX;
    return `<g transform="translate(${x} ${labelY})" font-size="${size}"><text>${name}</text><text class="plan-area" y="${size * 1.15}">${formatRoomArea(areaM2, 1)}</text></g>`;
  });

  return `<svg class="plan" viewBox="${viewBox}" role="group" aria-label="${FLOOR_LABELS[floor]} domu ${house.unitNumber}, rzut">
    <g ${mirror}>
      ${rooms.join('')}
      <path class="plan-line" d="${plan.stairs}"/>
      <path class="plan-furniture" d="${plan.furniture}"/>
      <path class="plan-line" d="${plan.doors}"/>
      <path class="plan-walls" fill-rule="evenodd" d="${plan.walls}"/>
      <path class="plan-windows" fill-rule="evenodd" d="${plan.windows}"/>
    </g>
    <g class="plan-labels" aria-hidden="true">
      ${labels.join('')}
      <text class="plan-side" x="${width / 2}" y="-18">ogród</text>
      <text class="plan-side" x="${width / 2}" y="${PLAN_HEIGHT + 34}">wejście i podjazd</text>
    </g>
  </svg>`;
}
