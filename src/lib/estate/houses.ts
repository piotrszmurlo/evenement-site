import type { Investment } from '../content';

export type HouseKind = 'corner' | 'middle';
export type Floor = 'ground' | 'upper';
export type Side = 'street' | 'garden';

export interface House {
  unitNumber: string;
  kind: HouseKind;
  /** Metres along the row, from the outer wall of SP1. */
  x: number;
  mirrored: boolean;
  /** Ground floor height in metres, relative to SP1. */
  level: number;
}

const ESTATE_SLUG = 'sloneczna-polana-iv';

export const HOUSES: readonly House[] = [
  { unitNumber: 'SP1', kind: 'corner', x: 0, mirrored: false, level: 0 },
  { unitNumber: 'SP2', kind: 'middle', x: 14.595, mirrored: true, level: 0 },
  { unitNumber: 'SP3', kind: 'middle', x: 14.595, mirrored: false, level: 0.15 },
  { unitNumber: 'SP4', kind: 'middle', x: 28.955, mirrored: true, level: 0.15 },
  { unitNumber: 'SP5', kind: 'middle', x: 28.955, mirrored: false, level: 0.3 },
  { unitNumber: 'SP6', kind: 'corner', x: 43.55, mirrored: true, level: 0.3 },
];

export function findHouse(unitNumber: string): House | undefined {
  return HOUSES.find((house) => house.unitNumber === unitNumber);
}

/** The 3D page needs a modelled house for every unit in the CMS, and the other way round. */
export function hasEstateModel({ slug, units }: Investment): boolean {
  return (
    slug === ESTATE_SLUG &&
    units.length === HOUSES.length &&
    units.every(({ unitNumber }) => findHouse(unitNumber))
  );
}

export function floorOfRoom(roomId: string): Floor {
  return roomId.startsWith('0') ? 'ground' : 'upper';
}

export function housePageHref(investmentSlug: string, unitNumber: string): string {
  return `/inwestycje/${investmentSlug}/${unitNumber.toLowerCase()}/`;
}
