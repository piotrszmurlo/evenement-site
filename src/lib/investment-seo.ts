import { brand } from '../config/brand';
import type { Investment } from './content';
import { cmsImage, SOCIAL_IMAGE_FORMAT } from './cms-image';

const MENTIONS_BIALYSTOK = /bia[łl](y|ego|ym)stok/i;
const MENTIONS_KRUPNIKI = /krupnik/i;

export function investmentSeoTitle(investment: Investment): string {
  const locationCue = locationSeoCue(investment);
  return locationCue
    ? `${investment.name} – ${locationCue} | ${brand.name}`
    : `${investment.name} | ${brand.name}`;
}

export function investmentSeoDescription(investment: Investment): string {
  const summary = investment.summary.trim();
  const location = MENTIONS_BIALYSTOK.test(summary) ? undefined : locationSentence(investment);
  return location ? `${ensureSentence(summary)} ${location}` : summary;
}

export function investmentImageAlt(investment: Investment, detail?: string): string {
  const cue = locationSeoCue(investment);
  const base = cue ? `${investment.name} – ${lowercaseFirst(cue)}` : investment.name;
  return detail ? `${base}, ${detail}` : base;
}

export function buildInvestmentJsonLd(
  investment: Investment,
  pageUrl: string,
  siteUrl: URL,
): Record<string, unknown>[] {
  const description = investmentSeoDescription(investment);
  const images = investment.gallery.map((url) => cmsImage(url, 1600, SOCIAL_IMAGE_FORMAT));

  const inKrupniki = MENTIONS_KRUPNIKI.test(investment.locationAddress);
  const address: Record<string, unknown> = {
    '@type': 'PostalAddress',
    streetAddress: investment.locationAddress,
    addressCountry: 'PL',
  };
  if (inKrupniki) {
    address.addressLocality = 'Krupniki';
    address.addressRegion = 'podlaskie';
  }

  const residence: Record<string, unknown> = {
    '@type': 'ApartmentComplex',
    '@id': `${pageUrl}#residence`,
    name: investment.name,
    description,
    url: pageUrl,
    address,
  };

  if (inKrupniki || MENTIONS_BIALYSTOK.test(investment.locationAddress + investment.summary)) {
    residence.areaServed = [
      ...(inKrupniki ? [{ '@type': 'Place', name: 'Krupniki' }] : []),
      { '@type': 'City', name: 'Białystok' },
    ];
  }

  if (images.length > 0) {
    residence.image = images;
  }

  const breadcrumb: Record<string, unknown> = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Strona główna',
        item: siteUrl.href,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Inwestycje',
        item: new URL('/inwestycje/', siteUrl).href,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: investment.name,
        item: pageUrl,
      },
    ],
  };

  return [residence, breadcrumb];
}

export function investmentLocationIntro(investment: Investment): string {
  if (MENTIONS_KRUPNIKI.test(investment.locationAddress)) {
    return `${investment.name} w Krupnikach koło Białegostoku – tereny zielone i spokojne sąsiedztwo.`;
  }
  return 'Okolica inwestycji – tereny zielone i spokojne sąsiedztwo.';
}

function locationSeoCue(investment: Investment): string | null {
  if (MENTIONS_KRUPNIKI.test(investment.locationAddress)) {
    return 'Domy w Krupnikach koło Białegostoku';
  }
  if (MENTIONS_BIALYSTOK.test(investment.locationAddress)) {
    return 'Domy w okolicy Białegostoku';
  }
  return null;
}

function locationSentence({ locationAddress }: Investment): string | undefined {
  if (MENTIONS_BIALYSTOK.test(locationAddress)) return `Lokalizacja: ${locationAddress.trim()}.`;
  if (MENTIONS_KRUPNIKI.test(locationAddress)) return 'Inwestycja w Krupnikach koło Białegostoku.';
  return undefined;
}

function ensureSentence(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

function lowercaseFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
