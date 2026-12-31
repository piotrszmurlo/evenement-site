import type { Investment } from '../content';
import { formatPln } from '../format';

export const HANDOVER = 'III kwartał 2027';

export interface EstateOffer {
  fromPrice: number;
  areaM2: number;
  rooms: number;
  availableHouses: number;
  allHouses: number;
}

/** Undefined once no house is available. */
export function estateOffer({ units }: Investment): EstateOffer | undefined {
  const available = units.filter(({ status }) => status === 'available');
  if (available.length === 0) return undefined;

  const cheapest = available.reduce((best, unit) =>
    unit.currentPrice.totalPrice < best.currentPrice.totalPrice ? unit : best,
  );
  return {
    fromPrice: cheapest.currentPrice.totalPrice,
    areaM2: Math.round(cheapest.usableAreaM2),
    rooms: cheapest.rooms,
    availableHouses: available.length,
    allHouses: units.length,
  };
}

export function estateContactBar({ fromPrice, areaM2 }: EstateOffer) {
  return { title: `od ${formatPln(fromPrice)}`, note: `Domy ${areaM2} m² z garażem` };
}
