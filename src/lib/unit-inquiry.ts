export const UNIT_INQUIRY_PARAM = 'dom';

export function inquiryHref(unitNumber?: string): string {
  if (!unitNumber) return '/kontakt/';
  return `/kontakt/?${new URLSearchParams({ [UNIT_INQUIRY_PARAM]: unitNumber })}`;
}

export function unitInquiryMailto(email: string, unitNumber: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(`Zapytanie o dom ${unitNumber}`)}`;
}
