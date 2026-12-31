export const INQUIRY_ENDPOINT = '/api/kontakt';

export const INQUIRY_LIMITS = { name: 100, contact: 200, message: 3000 } as const;

export const HONEYPOT_FIELD = 'dodatkowe_pole';

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
const PHONE = /^\+?[\d\s().-]+$/;
const MIN_PHONE_DIGITS = 9;
const UNIT_NUMBER = /^[\p{L}\d][\p{L}\d ./-]{0,19}$/u;

export interface Inquiry {
  name: string;
  contact: string;
  message: string;
  unitNumber?: string;
}

export interface InquiryEmail {
  subject: string;
  text: string;
  replyTo?: string;
}

export function isEmail(contact: string): boolean {
  return EMAIL.test(contact);
}

export function isPhone(contact: string): boolean {
  return PHONE.test(contact) && contact.replace(/\D/g, '').length >= MIN_PHONE_DIGITS;
}

export function parseInquiry(form: FormData): Inquiry | undefined {
  if (field(form, HONEYPOT_FIELD)) return undefined;

  const name = field(form, 'name');
  const contact = field(form, 'contact');
  const message = field(form, 'message');
  const unitNumber = field(form, 'unit');

  if (!name || name.length > INQUIRY_LIMITS.name) return undefined;
  if (contact.length > INQUIRY_LIMITS.contact) return undefined;
  if (!isEmail(contact) && !isPhone(contact)) return undefined;
  if (!message || message.length > INQUIRY_LIMITS.message) return undefined;

  return {
    name,
    contact,
    message,
    unitNumber: UNIT_NUMBER.test(unitNumber) ? unitNumber : undefined,
  };
}

export function composeInquiryEmail({ name, contact, message, unitNumber }: Inquiry): InquiryEmail {
  const details = [
    `Imię i nazwisko: ${name}`,
    `Kontakt: ${contact}`,
    ...(unitNumber ? [`Dom: ${unitNumber}`] : []),
  ];

  return {
    subject: unitNumber ? `Zapytanie ze strony o dom ${unitNumber}` : 'Zapytanie ze strony',
    text: `${details.join('\n')}\n\n${message}\n`,
    replyTo: isEmail(contact) ? contact : undefined,
  };
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}
