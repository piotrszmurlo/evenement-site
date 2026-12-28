import type { UnitStatus } from './content';

export const UNIT_STATUS_BADGES: Record<UnitStatus, { label: string; class: string }> = {
  available: { label: 'Dostępny', class: 'text-accent' },
  reserved: { label: 'Rezerwacja', class: 'text-secondary' },
  sold: { label: 'Sprzedany', class: 'text-text-muted' },
};
