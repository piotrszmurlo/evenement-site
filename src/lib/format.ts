const POLISH_PHONE_NUMBER = /^(?:\+?48)?(\d{3})(\d{3})(\d{3})$/;

const PRICE_DATE_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatAreaM2(value: number): string {
  return value.toLocaleString('pl-PL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPln(value: number): string {
  return `${value.toLocaleString('pl-PL')} zł`;
}

export function formatPriceDate(isoDate: string): string {
  return PRICE_DATE_FORMAT.format(new Date(isoDate));
}

export function formatRooms(rooms: number): string {
  if (rooms === 1) return '1 pokój';
  if (rooms >= 2 && rooms <= 4) return `${rooms} pokoje`;
  return `${rooms} pokoi`;
}

export function formatPhone(phone: string): string {
  const match = stripPhoneSeparators(phone).match(POLISH_PHONE_NUMBER);
  return match ? `+48 ${match.slice(1).join(' ')}` : phone.trim();
}

export function phoneHref(phone: string): string {
  const compact = stripPhoneSeparators(phone);
  return `tel:${compact.startsWith('+') ? compact : `+48${compact}`}`;
}

export function formatNip(nip: string): string {
  return nip.replace(/\D/g, '').replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
}

function stripPhoneSeparators(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}
